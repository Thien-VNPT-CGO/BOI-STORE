export interface CompanyInfo {
  name: string;
  brandName: string;
  address: string;
  representative: string;
  title: string;
  phone: string;
  email: string;
  logoUrl: string;
}

export interface PayrollRules {
  REGULAR_RATE: number;
  SHIFT_HOURS: number;
  SHIFT_PAY: number;
  OVERTIME_RATE: number;
  BONUS_TIER_1_HOURS: number;
  BONUS_TIER_1_AMOUNT: number;
  BONUS_TIER_2_HOURS: number;
  BONUS_TIER_2_AMOUNT: number;
  OT_AUTO_APPROVE_SECONDS: number;
  SHIFT_DURATION_MS: number;
}

export interface BootstrapData {
  company: CompanyInfo;
  rules: PayrollRules;
  adminBootstrap: {
    username: string;
    initialPassword: string | null;
    mustChangePassword: boolean;
  };
  serverTime: string;
}

export interface AdminUser {
  username: string;
  fullName: string;
  title: string;
  mustChangePassword: boolean;
}

export interface EmployeeUser {
  id: string;
  code: string;
  fullName: string;
  phone: string;
  position: string;
  mustChangePin: boolean;
  hasCompletedOnboarding: boolean;
  isActive: boolean;
  createdAt: string;
  resetPinPlain?: string | null;
  resetPinAt?: string | null;
}

export interface ShiftRecord {
  id: string;
  employeeId: string;
  employeeName?: string;
  employeeCode?: string;
  date: string;
  month: string;
  checkInAt: string;
  expectedCheckOutAt: string;
  checkOutAt: string | null;
  hours: number;
  status: 'ACTIVE' | 'COMPLETED';
  autoCheckedOut: boolean;
}

export interface OvertimeRecord {
  id: string;
  employeeId: string;
  employeeName?: string;
  employeeCode?: string;
  employeePhone?: string;
  date: string;
  month: string;
  hours: number;
  note: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  createdAt: string;
  autoApproveAt: string;
  approvedAt: string | null;
  approvedBy: 'AUTO_60S' | 'ADMIN' | null;
}

export interface PayrollSummary {
  id: string;
  employeeId: string;
  employeeCode: string;
  employeeName: string;
  employeePhone: string;
  employeePosition: string;
  month: string;
  regularShifts: number;
  activeShiftsCount?: number;
  regularHours: number;
  regularRate: number;
  regularPay: number;
  overtimeHours: number;
  pendingOvertimeHours?: number;
  overtimeRate: number;
  overtimePay: number;
  totalHours: number;
  bonusAmount: number;
  bonusLabel: string;
  adjustmentAmount: number;
  adjustmentNote: string;
  totalSalary: number;
  hoursToTier1?: number;
  hoursToTier2?: number;
  published: boolean;
  publishedAt: string | null;
  confirmedByEmployee: boolean;
  confirmedAt: string | null;
  employeeSignature: string | null;
}

export interface PublishedPayslipMeta {
  id: string;
  month: string;
  publishedAt: string | null;
  confirmedByEmployee: boolean;
  confirmedAt: string | null;
}

export interface EmployeeDashboardData {
  serverTime: string;
  month: string;
  employee: EmployeeUser;
  activeShift: ShiftRecord | null;
  recentShifts: ShiftRecord[];
  overtimeRequests: OvertimeRecord[];
  summary: PayrollSummary;
}

export interface AdminOverviewData {
  serverTime: string;
  month: string;
  company: CompanyInfo;
  stats: {
    totalEmployees: number;
    activeEmployees: number;
    currentlyWorking: number;
    pendingOtCount: number;
    resetPinCount: number;
    totalPayroll: number;
    totalHours: number;
    publishedPayslips: number;
    confirmedPayslips: number;
  };
  employees: EmployeeUser[];
  activeShifts: ShiftRecord[];
  recentShifts: ShiftRecord[];
  overtimeRequests: OvertimeRecord[];
  payrollList: PayrollSummary[];
}
