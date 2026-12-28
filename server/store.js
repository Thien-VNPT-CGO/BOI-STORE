import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { getVNDateParts, PAYROLL_RULES } from './payroll.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
// Production co the tro DATA_DIR (hoac DB_PATH) ra ngoai thu muc source,
// vi du: DATA_DIR=/var/lib/boi-store de du lieu that khong bi ghi de khi deploy.
const DATA_DIR = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : path.join(__dirname, 'data');
const DB_PATH = process.env.DB_PATH
  ? path.resolve(process.env.DB_PATH)
  : path.join(DATA_DIR, 'db.json');
const DB_DIR = path.dirname(DB_PATH);
// Production dat SEED_DEMO=false de khoi tao DB that voi chi tai khoan Admin,
// khong kem nhan vien / ca lam / tang ca mau.
const SEED_DEMO = process.env.SEED_DEMO !== 'false';

export function hashSecret(secret) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(String(secret), salt, 32).toString('hex');
  return `${salt}:${derived}`;
}

export function verifySecret(secret, storedHash) {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, key] = storedHash.split(':');
  const derived = crypto.scryptSync(String(secret), salt, 32).toString('hex');
  return crypto.timingSafeEqual(Buffer.from(key, 'hex'), Buffer.from(derived, 'hex'));
}

export function generateAdminPassword() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 6; i++) {
    suffix += chars[crypto.randomInt(0, chars.length)];
  }
  return `ML-${suffix}`;
}

export function generateRandomPin() {
  let pin = '0000';
  while (pin === '0000') {
    pin = String(crypto.randomInt(1000, 10000));
  }
  return pin;
}

export function normalizePhone(phone) {
  return String(phone || '').replace(/\D/g, '');
}

function createSeedDb() {
  const initialAdminPassword = generateAdminPassword();
  const now = new Date();
  const { monthStr } = getVNDateParts(now);

  if (!SEED_DEMO) {
    return {
      admin: {
        username: 'admin',
        fullName: 'NGUYỄN THẾ HÙNG',
        title: 'Giám Đốc',
        passwordHash: hashSecret(initialAdminPassword),
        initialGeneratedPassword: initialAdminPassword,
        mustChangePassword: true,
        updatedAt: now.toISOString(),
      },
      employees: [],
      shifts: [],
      overtimeRequests: [],
      payslips: [],
      sessions: {},
    };
  }

  const emp1Id = 'emp-001';
  const emp2Id = 'emp-002';

  const employees = [
    {
      id: emp1Id,
      code: 'NV001',
      fullName: 'Nguyễn Minh Anh',
      phone: '0901234567',
      position: 'Nhân viên Sale',
      pinHash: hashSecret('0000'),
      mustChangePin: true,
      hasCompletedOnboarding: false,
      resetPinPlain: null,
      resetPinAt: null,
      isActive: true,
      createdAt: now.toISOString(),
    },
    {
      id: emp2Id,
      code: 'NV002',
      fullName: 'Trần Quốc Bảo',
      phone: '0907654321',
      position: 'Nhân viên Sale',
      pinHash: hashSecret('1234'),
      mustChangePin: false,
      hasCompletedOnboarding: true,
      resetPinPlain: null,
      resetPinAt: null,
      isActive: true,
      createdAt: now.toISOString(),
    },
  ];

  // Seed realistic shifts for current month so payroll & progress bars are immediately meaningful
  const shifts = [];
  const [yearNum, monthNum] = monthStr.split('-').map(Number);

  // Employee 1: 12 completed shifts (72h)
  for (let day = 1; day <= 12; day++) {
    const dStr = `${yearNum}-${String(monthNum).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    const checkIn = new Date(`${dStr}T08:00:00+07:00`);
    const checkOut = new Date(checkIn.getTime() + PAYROLL_RULES.SHIFT_DURATION_MS);
    shifts.push({
      id: `sh-seed-1-${day}`,
      employeeId: emp1Id,
      date: dStr,
      month: monthStr,
      checkInAt: checkIn.toISOString(),
      expectedCheckOutAt: checkOut.toISOString(),
      checkOutAt: checkOut.toISOString(),
      hours: PAYROLL_RULES.SHIFT_HOURS,
      status: 'COMPLETED',
      autoCheckedOut: true,
    });
  }

  // Employee 2: 29 completed shifts (174h) + 12h OT = 186h (hits 180h +1tr bonus!)
  for (let day = 1; day <= 29; day++) {
    const dStr = `${yearNum}-${String(monthNum).padStart(2, '0')}-${String(Math.min(day, 28)).padStart(2, '0')}`;
    const startHour = day === 29 ? '14:00:00' : '08:00:00';
    const checkIn = new Date(`${dStr}T${startHour}+07:00`);
    const checkOut = new Date(checkIn.getTime() + PAYROLL_RULES.SHIFT_DURATION_MS);
    shifts.push({
      id: `sh-seed-2-${day}`,
      employeeId: emp2Id,
      date: dStr,
      month: monthStr,
      checkInAt: checkIn.toISOString(),
      expectedCheckOutAt: checkOut.toISOString(),
      checkOutAt: checkOut.toISOString(),
      hours: PAYROLL_RULES.SHIFT_HOURS,
      status: 'COMPLETED',
      autoCheckedOut: true,
    });
  }

  const overtimeRequests = [
    {
      id: 'ot-seed-1',
      employeeId: emp1Id,
      date: `${monthStr}-10`,
      month: monthStr,
      hours: 3,
      note: 'Hỗ trợ kiểm kho cuối tuần',
      status: 'APPROVED',
      createdAt: new Date(`${monthStr}-10T14:05:00+07:00`).toISOString(),
      autoApproveAt: new Date(`${monthStr}-10T14:06:00+07:00`).toISOString(),
      approvedAt: new Date(`${monthStr}-10T14:06:00+07:00`).toISOString(),
      approvedBy: 'AUTO_60S',
    },
    {
      id: 'ot-seed-2',
      employeeId: emp2Id,
      date: `${monthStr}-15`,
      month: monthStr,
      hours: 6,
      note: 'Tăng ca ngày sale lớn',
      status: 'APPROVED',
      createdAt: new Date(`${monthStr}-15T14:10:00+07:00`).toISOString(),
      autoApproveAt: new Date(`${monthStr}-15T14:11:00+07:00`).toISOString(),
      approvedAt: new Date(`${monthStr}-15T14:11:00+07:00`).toISOString(),
      approvedBy: 'AUTO_60S',
    },
    {
      id: 'ot-seed-3',
      employeeId: emp2Id,
      date: `${monthStr}-20`,
      month: monthStr,
      hours: 6,
      note: 'Hỗ trợ nhập hàng mới',
      status: 'APPROVED',
      createdAt: new Date(`${monthStr}-20T14:10:00+07:00`).toISOString(),
      autoApproveAt: new Date(`${monthStr}-20T14:11:00+07:00`).toISOString(),
      approvedAt: new Date(`${monthStr}-20T14:11:00+07:00`).toISOString(),
      approvedBy: 'AUTO_60S',
    },
  ];

  return {
    admin: {
      username: 'admin',
      fullName: 'NGUYỄN THẾ HÙNG',
      title: 'Giám Đốc',
      passwordHash: hashSecret(initialAdminPassword),
      initialGeneratedPassword: initialAdminPassword,
      mustChangePassword: true,
      updatedAt: now.toISOString(),
    },
    employees,
    shifts,
    overtimeRequests,
    payslips: [],
    sessions: {},
  };
}

let cachedDb = null;

export function loadDb() {
  if (cachedDb) return cachedDb;
  if (!fs.existsSync(DB_DIR)) {
    fs.mkdirSync(DB_DIR, { recursive: true });
  }
  if (!fs.existsSync(DB_PATH)) {
    cachedDb = createSeedDb();
    saveDb(cachedDb);
    return cachedDb;
  }
  try {
    const raw = fs.readFileSync(DB_PATH, 'utf-8');
    cachedDb = JSON.parse(raw);
    if (!cachedDb.sessions) cachedDb.sessions = {};
    return cachedDb;
  } catch {
    cachedDb = createSeedDb();
    saveDb(cachedDb);
    return cachedDb;
  }
}

export function saveDb(db = cachedDb) {
  if (!db) return;
  if (!fs.existsSync(DB_DIR)) {
    fs.mkdirSync(DB_DIR, { recursive: true });
  }
  const tmpPath = `${DB_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(db, null, 2), 'utf-8');
  fs.renameSync(tmpPath, DB_PATH);
  // db.json chua hash PIN/mat khau, token phien va PIN reset: chi owner doc/ghi
  try {
    fs.chmodSync(DB_PATH, 0o600);
  } catch {
    // Bo qua tren he thong file khong ho tro permission (Windows)
  }
}

export function reconcileAutomatedTasks(db = loadDb()) {
  const nowMs = Date.now();
  let changed = false;

  // 1. Auto check-out after 6 hours
  for (const shift of db.shifts) {
    if (shift.status === 'ACTIVE') {
      const endMs = new Date(shift.expectedCheckOutAt).getTime();
      if (nowMs >= endMs) {
        shift.status = 'COMPLETED';
        shift.checkOutAt = shift.expectedCheckOutAt;
        shift.hours = PAYROLL_RULES.SHIFT_HOURS;
        shift.autoCheckedOut = true;
        changed = true;
      }
    }
  }

  // 2. Auto-approve overtime requests after 60 seconds
  for (const ot of db.overtimeRequests) {
    if (ot.status === 'PENDING') {
      const approveMs = new Date(ot.autoApproveAt).getTime();
      if (nowMs >= approveMs) {
        ot.status = 'APPROVED';
        ot.approvedAt = ot.autoApproveAt;
        ot.approvedBy = 'AUTO_60S';
        changed = true;
      }
    }
  }

  if (changed) {
    saveDb(db);
  }
  return changed;
}

export function createSession(db, payload) {
  const token = crypto.randomBytes(24).toString('hex');
  db.sessions[token] = {
    ...payload,
    createdAt: new Date().toISOString(),
  };
  saveDb(db);
  return token;
}

export function sanitizeEmployee(emp, includeAdminSecrets = false) {
  const base = {
    id: emp.id,
    code: emp.code,
    fullName: emp.fullName,
    phone: emp.phone,
    position: emp.position,
    mustChangePin: Boolean(emp.mustChangePin),
    hasCompletedOnboarding: Boolean(emp.hasCompletedOnboarding),
    isActive: Boolean(emp.isActive),
    createdAt: emp.createdAt,
  };
  if (includeAdminSecrets) {
    base.resetPinPlain = emp.resetPinPlain || null;
    base.resetPinAt = emp.resetPinAt || null;
  }
  return base;
}
