import express from 'express';
import cors from 'cors';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  COMPANY_INFO,
  PAYROLL_RULES,
  calculateEmployeePayroll,
  getVNDateParts,
} from './payroll.js';
import {
  createSession,
  generateRandomPin,
  hashSecret,
  loadDb,
  normalizePhone,
  reconcileAutomatedTasks,
  sanitizeEmployee,
  saveDb,
  verifySecret,
} from './store.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT || 3001);
// Production co the dat HOST=127.0.0.1 de chi Nginx noi bo truy cap duoc.
const HOST = process.env.HOST || '0.0.0.0';

app.use(cors());
app.use(express.json({ limit: '4mb' }));

// Ensure DB initialized and print initial admin password if still default
const initialDb = loadDb();
reconcileAutomatedTasks(initialDb);

// Run background reconciliation every 2 seconds
setInterval(() => {
  try {
    reconcileAutomatedTasks(loadDb());
  } catch (err) {
    console.error('Reconcile error:', err);
  }
}, 2000);

// Health check (dung cho monitoring / deploy script)
app.get('/api/health', (req, res) => {
  res.json({
    ok: true,
    service: 'boi-store-hr',
    time: new Date().toISOString(),
    uptimeSeconds: Math.round(process.uptime()),
  });
});

// Middleware: run reconcile on every API call
app.use('/api', (req, res, next) => {
  reconcileAutomatedTasks(loadDb());
  next();
});

function requireAuth(role = null) {
  return (req, res, next) => {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    const db = loadDb();
    const session = token ? db.sessions[token] : null;
    if (!session) {
      return res.status(401).json({ error: 'Phiên đăng nhập hết hạn. Vui lòng đăng nhập lại.' });
    }
    if (role && session.role !== role) {
      return res.status(403).json({ error: 'Bạn không có quyền thực hiện chức năng này.' });
    }
    req.session = session;
    req.token = token;
    next();
  };
}

// ─── PUBLIC / BOOTSTRAP ───────────────────────────────────────────────────────
app.get('/api/bootstrap', (req, res) => {
  res.json({
    company: COMPANY_INFO,
    rules: PAYROLL_RULES,
    adminBootstrap: {
      username: '',
      initialPassword: null,
      mustChangePassword: false,
    },
    serverTime: new Date().toISOString(),
  });
});

// ─── AUTHENTICATION ───────────────────────────────────────────────────────────
app.post('/api/auth/admin/login', (req, res) => {
  const { username, password } = req.body || {};
  const db = loadDb();
  if (
    String(username || '').trim().toLowerCase() !== db.admin.username.toLowerCase() ||
    !verifySecret(password || '', db.admin.passwordHash)
  ) {
    return res.status(401).json({ error: 'Tên đăng nhập hoặc mật khẩu Admin không đúng.' });
  }
  const token = createSession(db, { role: 'ADMIN', userId: 'admin' });
  res.json({
    token,
    role: 'ADMIN',
    user: {
      username: db.admin.username,
      fullName: db.admin.fullName,
      title: db.admin.title,
      mustChangePassword: db.admin.mustChangePassword,
    },
  });
});

app.post('/api/auth/admin/change-password', requireAuth('ADMIN'), (req, res) => {
  const { currentPassword, newPassword } = req.body || {};
  const db = loadDb();
  if (!verifySecret(currentPassword || '', db.admin.passwordHash)) {
    return res.status(400).json({ error: 'Mật khẩu hiện tại không chính xác.' });
  }
  if (!newPassword || String(newPassword).length < 6) {
    return res.status(400).json({ error: 'Mật khẩu mới phải có ít nhất 6 ký tự.' });
  }
  db.admin.passwordHash = hashSecret(newPassword);
  db.admin.mustChangePassword = false;
  db.admin.initialGeneratedPassword = null;
  db.admin.updatedAt = new Date().toISOString();
  saveDb(db);
  res.json({ ok: true, message: 'Đổi mật khẩu Admin thành công!' });
});

app.post('/api/auth/employee/login', (req, res) => {
  const phone = normalizePhone(req.body?.phone);
  const pin = String(req.body?.pin || '').trim();
  if (!phone || !/^\d{4}$/.test(pin)) {
    return res.status(400).json({ error: 'Vui lòng nhập SĐT và mã PIN gồm 4 chữ số.' });
  }
  const db = loadDb();
  const emp = db.employees.find((e) => normalizePhone(e.phone) === phone);
  if (!emp) {
    return res.status(401).json({ error: 'Số điện thoại chưa được Admin cấp tài khoản.' });
  }
  if (!emp.isActive) {
    return res.status(403).json({ error: 'Tài khoản của bạn đang bị khóa. Vui lòng liên hệ Admin.' });
  }
  if (!verifySecret(pin, emp.pinHash)) {
    return res.status(401).json({ error: 'Mã PIN không chính xác. Nếu quên, hãy dùng chức năng Reset mã PIN.' });
  }

  const token = createSession(db, { role: 'EMPLOYEE', userId: emp.id });
  res.json({
    token,
    role: 'EMPLOYEE',
    user: sanitizeEmployee(emp, false),
  });
});

// Employee requests PIN reset -> generates random 4-digit PIN visible ONLY to Admin
app.post('/api/auth/employee/reset-pin', (req, res) => {
  const phone = normalizePhone(req.body?.phone);
  if (!phone) {
    return res.status(400).json({ error: 'Vui lòng nhập số điện thoại cần reset mã PIN.' });
  }
  const db = loadDb();
  const emp = db.employees.find((e) => normalizePhone(e.phone) === phone);
  if (!emp) {
    return res.status(404).json({ error: 'Không tìm thấy tài khoản nhân viên với số điện thoại này.' });
  }
  const newRandomPin = generateRandomPin();
  emp.pinHash = hashSecret(newRandomPin);
  emp.resetPinPlain = newRandomPin;
  emp.resetPinAt = new Date().toISOString();
  emp.mustChangePin = true;
  saveDb(db);

  // Never return the PIN to the employee!
  res.json({
    ok: true,
    message:
      'Mã PIN của bạn đã được đặt lại thành một mã ngẫu nhiên mới. Vui lòng liên hệ Admin (SĐT: 0903934946) để nhận mã PIN mới!',
  });
});

app.post('/api/auth/logout', requireAuth(), (req, res) => {
  const db = loadDb();
  delete db.sessions[req.token];
  saveDb(db);
  res.json({ ok: true });
});

app.get('/api/auth/me', requireAuth(), (req, res) => {
  const db = loadDb();
  if (req.session.role === 'ADMIN') {
    return res.json({
      role: 'ADMIN',
      user: {
        username: db.admin.username,
        fullName: db.admin.fullName,
        title: db.admin.title,
        mustChangePassword: db.admin.mustChangePassword,
      },
    });
  }
  const emp = db.employees.find((e) => e.id === req.session.userId);
  if (!emp) {
    return res.status(401).json({ error: 'Tài khoản không tồn tại.' });
  }
  res.json({
    role: 'EMPLOYEE',
    user: sanitizeEmployee(emp, false),
  });
});

// ─── EMPLOYEE ENDPOINTS ───────────────────────────────────────────────────────
app.post('/api/employee/change-pin', requireAuth('EMPLOYEE'), (req, res) => {
  const { currentPin, newPin } = req.body || {};
  if (!/^\d{4}$/.test(String(newPin || ''))) {
    return res.status(400).json({ error: 'Mã PIN mới phải gồm đúng 4 chữ số.' });
  }
  if (String(newPin) === '0000') {
    return res.status(400).json({ error: 'Không được sử dụng lại mã PIN mặc định 0000.' });
  }
  const db = loadDb();
  const emp = db.employees.find((e) => e.id === req.session.userId);
  if (!emp) return res.status(404).json({ error: 'Không tìm thấy nhân viên.' });

  if (!verifySecret(String(currentPin || ''), emp.pinHash)) {
    return res.status(400).json({ error: 'Mã PIN hiện tại không đúng.' });
  }
  emp.pinHash = hashSecret(newPin);
  emp.mustChangePin = false;
  emp.resetPinPlain = null;
  emp.resetPinAt = null;
  saveDb(db);
  res.json({ ok: true, user: sanitizeEmployee(emp, false) });
});

app.post('/api/employee/complete-onboarding', requireAuth('EMPLOYEE'), (req, res) => {
  const db = loadDb();
  const emp = db.employees.find((e) => e.id === req.session.userId);
  if (!emp) return res.status(404).json({ error: 'Không tìm thấy nhân viên.' });
  emp.hasCompletedOnboarding = true;
  saveDb(db);
  res.json({ ok: true, user: sanitizeEmployee(emp, false) });
});

app.get('/api/employee/dashboard', requireAuth('EMPLOYEE'), (req, res) => {
  const db = loadDb();
  const emp = db.employees.find((e) => e.id === req.session.userId);
  if (!emp) return res.status(404).json({ error: 'Không tìm thấy nhân viên.' });

  const month = String(req.query.month || getVNDateParts().monthStr);
  const activeShift =
    db.shifts.find((s) => s.employeeId === emp.id && s.status === 'ACTIVE') || null;
  const recentShifts = db.shifts
    .filter((s) => s.employeeId === emp.id && s.month === month)
    .sort((a, b) => new Date(b.checkInAt) - new Date(a.checkInAt));
  const overtimeRequests = db.overtimeRequests
    .filter((o) => o.employeeId === emp.id && o.month === month)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

  const existingPayslip = db.payslips.find(
    (p) => p.employeeId === emp.id && p.month === month
  );
  const summary = calculateEmployeePayroll({
    employee: emp,
    month,
    shifts: db.shifts,
    overtimeRequests: db.overtimeRequests,
    existingPayslip,
  });

  res.json({
    serverTime: new Date().toISOString(),
    month,
    employee: sanitizeEmployee(emp, false),
    activeShift,
    recentShifts,
    overtimeRequests,
    summary,
  });
});

app.post('/api/employee/check-in', requireAuth('EMPLOYEE'), (req, res) => {
  const db = loadDb();
  const emp = db.employees.find((e) => e.id === req.session.userId);
  if (!emp) return res.status(404).json({ error: 'Không tìm thấy nhân viên.' });

  const existingActive = db.shifts.find(
    (s) => s.employeeId === emp.id && s.status === 'ACTIVE'
  );
  if (existingActive) {
    return res.status(400).json({ error: 'Bạn đang trong ca làm việc! Hệ thống sẽ tự động check-out sau 6 tiếng.' });
  }

  const now = new Date();
  const { dateStr, monthStr } = getVNDateParts(now);
  const expectedEnd = new Date(now.getTime() + PAYROLL_RULES.SHIFT_DURATION_MS);

  const shift = {
    id: `sh-${crypto.randomUUID().slice(0, 8)}`,
    employeeId: emp.id,
    date: dateStr,
    month: monthStr,
    checkInAt: now.toISOString(),
    expectedCheckOutAt: expectedEnd.toISOString(),
    checkOutAt: null,
    hours: 0,
    status: 'ACTIVE',
    autoCheckedOut: false,
  };
  db.shifts.push(shift);
  saveDb(db);
  res.json({ ok: true, shift, serverTime: now.toISOString() });
});

app.post('/api/employee/overtime', requireAuth('EMPLOYEE'), (req, res) => {
  const hours = Number(req.body?.hours);
  const note = String(req.body?.note || '').trim();
  if (!Number.isInteger(hours) || hours < 1 || hours > 8) {
    return res.status(400).json({ error: 'Số giờ tăng ca phải từ 1 đến 8 tiếng.' });
  }

  const db = loadDb();
  const emp = db.employees.find((e) => e.id === req.session.userId);
  if (!emp) return res.status(404).json({ error: 'Không tìm thấy nhân viên.' });

  const now = new Date();
  const { dateStr, monthStr } = getVNDateParts(now);
  const autoApproveAt = new Date(now.getTime() + PAYROLL_RULES.OT_AUTO_APPROVE_SECONDS * 1000);

  const ot = {
    id: `ot-${crypto.randomUUID().slice(0, 8)}`,
    employeeId: emp.id,
    date: dateStr,
    month: monthStr,
    hours,
    note,
    status: 'PENDING',
    createdAt: now.toISOString(),
    autoApproveAt: autoApproveAt.toISOString(),
    approvedAt: null,
    approvedBy: null,
  };
  db.overtimeRequests.push(ot);
  saveDb(db);
  res.json({ ok: true, overtime: ot, serverTime: now.toISOString() });
});

// List only published payslips (metadata only — requires PIN to view details!)
app.get('/api/employee/payslips', requireAuth('EMPLOYEE'), (req, res) => {
  const db = loadDb();
  const published = db.payslips
    .filter((p) => p.employeeId === req.session.userId && p.published)
    .sort((a, b) => b.month.localeCompare(a.month))
    .map((p) => ({
      id: p.id,
      month: p.month,
      publishedAt: p.publishedAt,
      confirmedByEmployee: Boolean(p.confirmedByEmployee),
      confirmedAt: p.confirmedAt || null,
    }));
  res.json({ payslips: published });
});

// Unlock a specific published payslip with employee's 4-digit PIN
app.post('/api/employee/payslips/:month/unlock', requireAuth('EMPLOYEE'), (req, res) => {
  const { pin } = req.body || {};
  const month = req.params.month;
  const db = loadDb();
  const emp = db.employees.find((e) => e.id === req.session.userId);
  if (!emp) return res.status(404).json({ error: 'Không tìm thấy nhân viên.' });

  if (!verifySecret(String(pin || ''), emp.pinHash)) {
    return res.status(401).json({ error: 'Mã PIN không đúng! Không thể mở phiếu lương.' });
  }

  const payslip = db.payslips.find(
    (p) => p.employeeId === emp.id && p.month === month && p.published
  );
  if (!payslip) {
    return res.status(404).json({ error: 'Phiếu lương tháng này chưa được Admin phát hành.' });
  }

  res.json({ ok: true, payslip, company: COMPANY_INFO });
});

// Employee confirms payslip accuracy & saves digital signature
app.post('/api/employee/payslips/:month/confirm', requireAuth('EMPLOYEE'), (req, res) => {
  const { pin, signature } = req.body || {};
  const month = req.params.month;
  const db = loadDb();
  const emp = db.employees.find((e) => e.id === req.session.userId);
  if (!emp) return res.status(404).json({ error: 'Không tìm thấy nhân viên.' });

  if (!verifySecret(String(pin || ''), emp.pinHash)) {
    return res.status(401).json({ error: 'Mã PIN xác thực không đúng.' });
  }
  if (!signature || typeof signature !== 'string' || !signature.startsWith('data:image/')) {
    return res.status(400).json({ error: 'Vui lòng ký tên xác nhận trước khi gửi.' });
  }

  const payslip = db.payslips.find(
    (p) => p.employeeId === emp.id && p.month === month && p.published
  );
  if (!payslip) {
    return res.status(404).json({ error: 'Phiếu lương chưa được phát hành.' });
  }

  payslip.confirmedByEmployee = true;
  payslip.confirmedAt = new Date().toISOString();
  payslip.employeeSignature = signature;
  saveDb(db);

  res.json({ ok: true, payslip });
});

// ─── ADMIN ENDPOINTS ──────────────────────────────────────────────────────────
app.get('/api/admin/overview', requireAuth('ADMIN'), (req, res) => {
  const db = loadDb();
  const month = String(req.query.month || getVNDateParts().monthStr);

  const payrollList = db.employees.map((emp) => {
    const existing = db.payslips.find(
      (p) => p.employeeId === emp.id && p.month === month
    );
    return calculateEmployeePayroll({
      employee: emp,
      month,
      shifts: db.shifts,
      overtimeRequests: db.overtimeRequests,
      existingPayslip: existing,
    });
  });

  const activeShifts = db.shifts
    .filter((s) => s.status === 'ACTIVE')
    .map((s) => {
      const emp = db.employees.find((e) => e.id === s.employeeId);
      return { ...s, employeeName: emp?.fullName || 'N/A', employeeCode: emp?.code || '' };
    });

  const recentShifts = db.shifts
    .filter((s) => s.month === month)
    .sort((a, b) => new Date(b.checkInAt) - new Date(a.checkInAt))
    .slice(0, 60)
    .map((s) => {
      const emp = db.employees.find((e) => e.id === s.employeeId);
      return { ...s, employeeName: emp?.fullName || 'N/A', employeeCode: emp?.code || '' };
    });

  const overtimeRequests = db.overtimeRequests
    .filter((o) => o.month === month)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .map((o) => {
      const emp = db.employees.find((e) => e.id === o.employeeId);
      return {
        ...o,
        employeeName: emp?.fullName || 'N/A',
        employeeCode: emp?.code || '',
        employeePhone: emp?.phone || '',
      };
    });

  const totalPayroll = payrollList.reduce((sum, p) => sum + p.totalSalary, 0);
  const totalHours = payrollList.reduce((sum, p) => sum + p.totalHours, 0);
  const pendingOtCount = overtimeRequests.filter((o) => o.status === 'PENDING').length;
  const resetPinCount = db.employees.filter((e) => Boolean(e.resetPinPlain)).length;

  res.json({
    serverTime: new Date().toISOString(),
    month,
    company: COMPANY_INFO,
    stats: {
      totalEmployees: db.employees.length,
      activeEmployees: db.employees.filter((e) => e.isActive).length,
      currentlyWorking: activeShifts.length,
      pendingOtCount,
      resetPinCount,
      totalPayroll,
      totalHours,
      publishedPayslips: payrollList.filter((p) => p.published).length,
      confirmedPayslips: payrollList.filter((p) => p.confirmedByEmployee).length,
    },
    employees: db.employees.map((e) => sanitizeEmployee(e, true)),
    activeShifts,
    recentShifts,
    overtimeRequests,
    payrollList,
  });
});

app.post('/api/admin/employees', requireAuth('ADMIN'), (req, res) => {
  const fullName = String(req.body?.fullName || '').trim();
  const phone = normalizePhone(req.body?.phone);
  const position = String(req.body?.position || 'Nhân viên Sale').trim();

  if (!fullName || phone.length < 9) {
    return res.status(400).json({ error: 'Vui lòng nhập đầy đủ họ tên và số điện thoại hợp lệ.' });
  }

  const db = loadDb();
  if (db.employees.some((e) => normalizePhone(e.phone) === phone)) {
    return res.status(400).json({ error: 'Số điện thoại này đã được đăng ký cho nhân viên khác.' });
  }

  const nextNum = db.employees.length + 1;
  const code = `NV${String(nextNum).padStart(3, '0')}`;
  const emp = {
    id: `emp-${crypto.randomUUID().slice(0, 8)}`,
    code,
    fullName,
    phone,
    position,
    pinHash: hashSecret('0000'), // Default PIN: 0000
    mustChangePin: true,
    hasCompletedOnboarding: false,
    resetPinPlain: null,
    resetPinAt: null,
    isActive: true,
    createdAt: new Date().toISOString(),
  };

  db.employees.push(emp);
  saveDb(db);
  res.json({ ok: true, employee: sanitizeEmployee(emp, true) });
});

app.patch('/api/admin/employees/:id', requireAuth('ADMIN'), (req, res) => {
  const db = loadDb();
  const emp = db.employees.find((e) => e.id === req.params.id);
  if (!emp) return res.status(404).json({ error: 'Không tìm thấy nhân viên.' });

  if (req.body?.fullName !== undefined) emp.fullName = String(req.body.fullName).trim();
  if (req.body?.position !== undefined) emp.position = String(req.body.position).trim();
  if (req.body?.isActive !== undefined) emp.isActive = Boolean(req.body.isActive);
  if (req.body?.phone !== undefined) {
    const newPhone = normalizePhone(req.body.phone);
    if (
      newPhone.length >= 9 &&
      !db.employees.some((e) => e.id !== emp.id && normalizePhone(e.phone) === newPhone)
    ) {
      emp.phone = newPhone;
    }
  }
  saveDb(db);
  res.json({ ok: true, employee: sanitizeEmployee(emp, true) });
});

app.post('/api/admin/employees/:id/reset-pin', requireAuth('ADMIN'), (req, res) => {
  const db = loadDb();
  const emp = db.employees.find((e) => e.id === req.params.id);
  if (!emp) return res.status(404).json({ error: 'Không tìm thấy nhân viên.' });

  const newPin = generateRandomPin();
  emp.pinHash = hashSecret(newPin);
  emp.resetPinPlain = newPin;
  emp.resetPinAt = new Date().toISOString();
  emp.mustChangePin = true;
  saveDb(db);
  res.json({ ok: true, employee: sanitizeEmployee(emp, true), newPin });
});

// Admin can approve immediately or reject an OT request
app.post('/api/admin/overtime/:id/:action', requireAuth('ADMIN'), (req, res) => {
  const { id, action } = req.params;
  if (!['approve', 'reject'].includes(action)) {
    return res.status(400).json({ error: 'Hành động không hợp lệ.' });
  }
  const db = loadDb();
  const ot = db.overtimeRequests.find((o) => o.id === id);
  if (!ot) return res.status(404).json({ error: 'Không tìm thấy phiếu tăng ca.' });

  ot.status = action === 'approve' ? 'APPROVED' : 'REJECTED';
  ot.approvedAt = new Date().toISOString();
  ot.approvedBy = 'ADMIN';
  saveDb(db);
  res.json({ ok: true, overtime: ot });
});

// Admin can complete an active shift early (handy for testing/corrections)
app.post('/api/admin/shifts/:id/complete', requireAuth('ADMIN'), (req, res) => {
  const db = loadDb();
  const shift = db.shifts.find((s) => s.id === req.params.id);
  if (!shift) return res.status(404).json({ error: 'Không tìm thấy ca làm việc.' });
  shift.status = 'COMPLETED';
  shift.checkOutAt = new Date().toISOString();
  shift.hours = PAYROLL_RULES.SHIFT_HOURS;
  shift.autoCheckedOut = false;
  saveDb(db);
  res.json({ ok: true, shift });
});

// Admin publishes (issues) payslip for one employee so they can see it
app.post('/api/admin/payslips/publish', requireAuth('ADMIN'), (req, res) => {
  const { employeeId, month, adjustmentAmount = 0, adjustmentNote = '' } = req.body || {};
  if (!employeeId || !month) {
    return res.status(400).json({ error: 'Thiếu thông tin nhân viên hoặc tháng.' });
  }
  const db = loadDb();
  const emp = db.employees.find((e) => e.id === employeeId);
  if (!emp) return res.status(404).json({ error: 'Không tìm thấy nhân viên.' });

  const existingIdx = db.payslips.findIndex(
    (p) => p.employeeId === employeeId && p.month === month
  );
  const existing = existingIdx >= 0 ? db.payslips[existingIdx] : null;

  const computed = calculateEmployeePayroll({
    employee: emp,
    month,
    shifts: db.shifts,
    overtimeRequests: db.overtimeRequests,
    existingPayslip: {
      ...(existing || {}),
      adjustmentAmount: Number(adjustmentAmount || 0),
      adjustmentNote: String(adjustmentNote || ''),
    },
  });

  const record = {
    ...computed,
    published: true,
    publishedAt: new Date().toISOString(),
    confirmedByEmployee: existing?.confirmedByEmployee || false,
    confirmedAt: existing?.confirmedAt || null,
    employeeSignature: existing?.employeeSignature || null,
  };

  if (existingIdx >= 0) {
    db.payslips[existingIdx] = record;
  } else {
    db.payslips.push(record);
  }
  saveDb(db);
  res.json({ ok: true, payslip: record });
});

// Publish payslips for ALL active employees in a month
app.post('/api/admin/payslips/publish-all', requireAuth('ADMIN'), (req, res) => {
  const { month } = req.body || {};
  if (!month) return res.status(400).json({ error: 'Thiếu thông tin tháng.' });
  const db = loadDb();
  const nowIso = new Date().toISOString();
  let count = 0;

  for (const emp of db.employees) {
    const existingIdx = db.payslips.findIndex(
      (p) => p.employeeId === emp.id && p.month === month
    );
    const existing = existingIdx >= 0 ? db.payslips[existingIdx] : null;
    const computed = calculateEmployeePayroll({
      employee: emp,
      month,
      shifts: db.shifts,
      overtimeRequests: db.overtimeRequests,
      existingPayslip: existing,
    });
    const record = {
      ...computed,
      published: true,
      publishedAt: existing?.publishedAt || nowIso,
      confirmedByEmployee: existing?.confirmedByEmployee || false,
      confirmedAt: existing?.confirmedAt || null,
      employeeSignature: existing?.employeeSignature || null,
    };
    if (existingIdx >= 0) {
      db.payslips[existingIdx] = record;
    } else {
      db.payslips.push(record);
    }
    count++;
  }
  saveDb(db);
  res.json({ ok: true, count });
});

// Serve built frontend in production
const distDir = path.join(__dirname, '..', 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('/{*splat}', (req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

app.listen(PORT, HOST, () => {
  console.log(`\n🚀 Bối Store HR & Payroll API running at http://${HOST}:${PORT}`);
  if (initialDb.admin.mustChangePassword && initialDb.admin.initialGeneratedPassword) {
    console.log(
      `🔑 Mật khẩu Admin tự sinh lần đầu: ${initialDb.admin.initialGeneratedPassword} (username: admin)\n`
    );
  }
});
