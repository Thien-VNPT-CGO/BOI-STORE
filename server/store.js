import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { PAYROLL_RULES } from './payroll.js';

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

// DB khoi tao sach: chi co tai khoan Admin, khong co du lieu mau/demo.
function createInitialDb() {
  const initialAdminPassword = generateAdminPassword();
  const now = new Date();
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

// Xoa sach du lieu demo cua cac phien ban cu (neu DB cu con sot lai):
// - Nhan vien mau: emp-001 (Nguyen Minh Anh), emp-002 (Tran Quoc Bao)
// - Ca lam mau: id bat dau bang "sh-seed-"
// - Phieu tang ca mau: id bat dau bang "ot-seed-"
// - Phieu luong / phien dang nhap cua nhan vien mau
function stripLegacyDemoData(db) {
  let changed = false;

  const demoEmployeeIds = new Set(['emp-001', 'emp-002']);

  const normalizeArray = (key) => {
    if (!Array.isArray(db[key])) {
      db[key] = [];
      changed = true;
    }
  };
  normalizeArray('employees');
  normalizeArray('shifts');
  normalizeArray('overtimeRequests');
  normalizeArray('payslips');
  if (!db.sessions || typeof db.sessions !== 'object' || Array.isArray(db.sessions)) {
    db.sessions = {};
    changed = true;
  }

  const beforeEmployees = db.employees.length;
  db.employees = db.employees.filter((e) => !demoEmployeeIds.has(e?.id));
  if (db.employees.length !== beforeEmployees) changed = true;

  const filterRecords = (key, idPrefixes = []) => {
    const before = db[key].length;
    db[key] = db[key].filter((record) => {
      const id = String(record?.id || '');
      if (idPrefixes.some((prefix) => id.startsWith(prefix))) return false;
      if (demoEmployeeIds.has(record?.employeeId)) return false;
      return true;
    });
    if (db[key].length !== before) changed = true;
  };

  filterRecords('shifts', ['sh-seed-']);
  filterRecords('overtimeRequests', ['ot-seed-']);
  filterRecords('payslips');

  for (const [token, session] of Object.entries(db.sessions)) {
    if (demoEmployeeIds.has(session?.userId)) {
      delete db.sessions[token];
      changed = true;
    }
  }

  return changed;
}

let cachedDb = null;

export function loadDb() {
  if (cachedDb) return cachedDb;
  if (!fs.existsSync(DB_DIR)) {
    fs.mkdirSync(DB_DIR, { recursive: true });
  }
  if (!fs.existsSync(DB_PATH)) {
    cachedDb = createInitialDb();
    saveDb(cachedDb);
    return cachedDb;
  }
  try {
    const raw = fs.readFileSync(DB_PATH, 'utf-8');
    cachedDb = JSON.parse(raw);
    if (!cachedDb.sessions || typeof cachedDb.sessions !== 'object' || Array.isArray(cachedDb.sessions)) {
      cachedDb.sessions = {};
    }
    if (stripLegacyDemoData(cachedDb)) {
      saveDb(cachedDb);
    }
    return cachedDb;
  } catch {
    cachedDb = createInitialDb();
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
