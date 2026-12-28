export const COMPANY_INFO = {
  name: 'CÔNG TY TNHH MOTLAB VIETNAM',
  brandName: 'Bối Store',
  address: '10 Đặng Thai Mai, Phường Cầu Kiệu, TP Hồ Chí Minh, Việt Nam',
  representative: 'NGUYỄN THẾ HÙNG',
  title: 'Giám Đốc',
  phone: '0903934946',
  email: 'motlabvn@gmail.com',
  logoUrl: '/logo.jpg',
};

export const PAYROLL_RULES = {
  REGULAR_RATE: 30000,       // 30,000 VNĐ/giờ
  SHIFT_HOURS: 6,            // 1 ca = 6 tiếng = 180,000 VNĐ
  SHIFT_PAY: 180000,
  OVERTIME_RATE: 35000,      // 35,000 VNĐ/giờ tăng ca
  BONUS_TIER_1_HOURS: 180,   // Đủ 180h/tháng -> thưởng 1,000,000 VNĐ
  BONUS_TIER_1_AMOUNT: 1000000,
  BONUS_TIER_2_HOURS: 220,   // Từ 220h/tháng -> thưởng 2,000,000 VNĐ
  BONUS_TIER_2_AMOUNT: 2000000,
  OT_AUTO_APPROVE_SECONDS: 60,
  SHIFT_DURATION_MS: 6 * 60 * 60 * 1000,
};

export function getVNDateParts(date = new Date()) {
  const vn = new Date(date.getTime() + 7 * 60 * 60 * 1000);
  const year = vn.getUTCFullYear();
  const month = String(vn.getUTCMonth() + 1).padStart(2, '0');
  const day = String(vn.getUTCDate()).padStart(2, '0');
  return {
    dateStr: `${year}-${month}-${day}`,
    monthStr: `${year}-${month}`,
  };
}

export function calculateEmployeePayroll({
  employee,
  month,
  shifts,
  overtimeRequests,
  existingPayslip = null,
}) {
  const monthShifts = shifts.filter(
    (s) => s.employeeId === employee.id && s.month === month
  );
  const completedShifts = monthShifts.filter((s) => s.status === 'COMPLETED');
  const activeShifts = monthShifts.filter((s) => s.status === 'ACTIVE');

  const regularHours = completedShifts.reduce((sum, s) => sum + (Number(s.hours) || 0), 0);
  const regularShifts = completedShifts.length;
  const regularPay = regularHours * PAYROLL_RULES.REGULAR_RATE;

  const monthOts = overtimeRequests.filter(
    (o) => o.employeeId === employee.id && o.month === month
  );
  const approvedOts = monthOts.filter((o) => o.status === 'APPROVED');
  const pendingOts = monthOts.filter((o) => o.status === 'PENDING');

  const overtimeHours = approvedOts.reduce((sum, o) => sum + (Number(o.hours) || 0), 0);
  const pendingOvertimeHours = pendingOts.reduce((sum, o) => sum + (Number(o.hours) || 0), 0);
  const overtimePay = overtimeHours * PAYROLL_RULES.OVERTIME_RATE;

  const totalHours = regularHours + overtimeHours;

  let bonusAmount = 0;
  let bonusLabel = 'Chưa đạt mốc thưởng (cần đủ 180 giờ)';
  if (totalHours >= PAYROLL_RULES.BONUS_TIER_2_HOURS) {
    bonusAmount = PAYROLL_RULES.BONUS_TIER_2_AMOUNT;
    bonusLabel = 'Thưởng chuyên cần mốc 220 giờ/tháng (+2.000.000đ)';
  } else if (totalHours >= PAYROLL_RULES.BONUS_TIER_1_HOURS) {
    bonusAmount = PAYROLL_RULES.BONUS_TIER_1_AMOUNT;
    bonusLabel = 'Thưởng chuyên cần mốc 180 giờ/tháng (+1.000.000đ)';
  }

  const adjustmentAmount = Number(existingPayslip?.adjustmentAmount || 0);
  const adjustmentNote = existingPayslip?.adjustmentNote || '';
  const totalSalary = regularPay + overtimePay + bonusAmount + adjustmentAmount;

  return {
    id: `${employee.id}_${month}`,
    employeeId: employee.id,
    employeeCode: employee.code,
    employeeName: employee.fullName,
    employeePhone: employee.phone,
    employeePosition: employee.position,
    month,
    regularShifts,
    activeShiftsCount: activeShifts.length,
    regularHours,
    regularRate: PAYROLL_RULES.REGULAR_RATE,
    regularPay,
    overtimeHours,
    pendingOvertimeHours,
    overtimeRate: PAYROLL_RULES.OVERTIME_RATE,
    overtimePay,
    totalHours,
    bonusAmount,
    bonusLabel,
    adjustmentAmount,
    adjustmentNote,
    totalSalary,
    hoursToTier1: Math.max(0, PAYROLL_RULES.BONUS_TIER_1_HOURS - totalHours),
    hoursToTier2: Math.max(0, PAYROLL_RULES.BONUS_TIER_2_HOURS - totalHours),
    published: Boolean(existingPayslip?.published),
    publishedAt: existingPayslip?.publishedAt || null,
    confirmedByEmployee: Boolean(existingPayslip?.confirmedByEmployee),
    confirmedAt: existingPayslip?.confirmedAt || null,
    employeeSignature: existingPayslip?.employeeSignature || null,
  };
}
