import React, { useState, useEffect, useCallback } from 'react';
import {
  LayoutDashboard,
  Users,
  Clock,
  Receipt,
  Settings,
  LogOut,
  Plus,
  KeyRound,
  Copy,
  Check,
  Send,
  CheckCircle2,
  XCircle,
  Timer,
  Eye,
  Lock,
  Unlock,
  AlertTriangle,
  Building2,
} from 'lucide-react';
import { AdminOverviewData, AdminUser, CompanyInfo, PayrollSummary } from '../types';
import {
  apiRequest,
  formatDateVN,
  formatDurationHMS,
  formatMonthLabel,
  formatShortTimeVN,
  formatVND,
  getCurrentMonthVN,
} from '../lib/api';
import { PayslipView } from '../components/PayslipView';

interface AdminAppProps {
  initialAdmin: AdminUser;
  company: CompanyInfo;
  onLogout: () => void;
  onAdminPasswordChanged: () => void;
}

export const AdminApp: React.FC<AdminAppProps> = ({
  initialAdmin,
  company,
  onLogout,
  onAdminPasswordChanged,
}) => {
  const [admin, setAdmin] = useState<AdminUser>(initialAdmin);
  const [tab, setTab] = useState<'OVERVIEW' | 'EMPLOYEES' | 'ATTENDANCE' | 'PAYROLL' | 'SETTINGS'>(
    'OVERVIEW'
  );
  const [month, setMonth] = useState<string>(getCurrentMonthVN());
  const [data, setData] = useState<AdminOverviewData | null>(null);
  const [nowMs, setNowMs] = useState<number>(Date.now());
  const [toast, setToast] = useState<string | null>(null);

  // Add employee form
  const [showAddEmp, setShowAddEmp] = useState(false);
  const [empName, setEmpName] = useState('');
  const [empPhone, setEmpPhone] = useState('');
  const [empPosition, setEmpPosition] = useState('Nhân viên Sale');
  const [addingEmp, setAddingEmp] = useState(false);

  // Payslip preview modal
  const [previewPayslip, setPreviewPayslip] = useState<PayrollSummary | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Admin Change Password
  const [curPass, setCurPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [confirmPass, setConfirmPass] = useState('');
  const [passMsg, setPassMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3200);
  };

  const fetchOverview = useCallback(async () => {
    try {
      const res = await apiRequest<AdminOverviewData>(`/api/admin/overview?month=${month}`);
      setData(res);
    } catch (err) {
      console.error(err);
    }
  }, [month]);

  useEffect(() => {
    fetchOverview();
    const poll = setInterval(fetchOverview, 5000);
    return () => clearInterval(poll);
  }, [fetchOverview]);

  useEffect(() => {
    const t = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  // Re-sync when any pending OT passes 60s
  useEffect(() => {
    if (!data) return;
    const hasExpired = data.overtimeRequests.some(
      (o) => o.status === 'PENDING' && nowMs >= new Date(o.autoApproveAt).getTime() + 500
    );
    if (hasExpired) fetchOverview();
  }, [nowMs, data, fetchOverview]);

  const handleCreateEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddingEmp(true);
    try {
      await apiRequest('/api/admin/employees', {
        method: 'POST',
        body: JSON.stringify({ fullName: empName, phone: empPhone, position: empPosition }),
      });
      setEmpName('');
      setEmpPhone('');
      setShowAddEmp(false);
      await fetchOverview();
      showToast('Đã tạo tài khoản nhân viên mới (Mã PIN mặc định: 0000)');
    } catch (err: any) {
      showToast(err.message || 'Không thể tạo nhân viên.');
    } finally {
      setAddingEmp(false);
    }
  };

  const handleToggleActive = async (id: string, isActive: boolean) => {
    try {
      await apiRequest(`/api/admin/employees/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !isActive }),
      });
      await fetchOverview();
      showToast(!isActive ? 'Đã mở khóa tài khoản nhân viên.' : 'Đã khóa tài khoản nhân viên.');
    } catch (err: any) {
      showToast(err.message);
    }
  };

  const handleChangePosition = async (id: string, position: string) => {
    try {
      await apiRequest(`/api/admin/employees/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ position }),
      });
      await fetchOverview();
      showToast(`Đã cập nhật chức vụ thành "${position}".`);
    } catch (err: any) {
      showToast(err.message);
    }
  };

  const handleAdminResetPin = async (id: string, fullName: string) => {
    try {
      const res = await apiRequest<{ ok: boolean; newPin: string }>(
        `/api/admin/employees/${id}/reset-pin`,
        { method: 'POST' }
      );
      await fetchOverview();
      showToast(`Đã reset PIN ngẫu nhiên cho ${fullName}: ${res.newPin}`);
    } catch (err: any) {
      showToast(err.message);
    }
  };

  const handleOtAction = async (id: string, action: 'approve' | 'reject') => {
    try {
      await apiRequest(`/api/admin/overtime/${id}/${action}`, { method: 'POST' });
      await fetchOverview();
      showToast(action === 'approve' ? 'Đã duyệt phiếu tăng ca.' : 'Đã từ chối phiếu tăng ca.');
    } catch (err: any) {
      showToast(err.message);
    }
  };

  const handleCompleteShift = async (id: string) => {
    try {
      await apiRequest(`/api/admin/shifts/${id}/complete`, { method: 'POST' });
      await fetchOverview();
      showToast('Đã chốt hoàn tất ca làm việc (6 tiếng).');
    } catch (err: any) {
      showToast(err.message);
    }
  };

  const handlePublishPayslip = async (employeeId: string, employeeName: string) => {
    try {
      await apiRequest('/api/admin/payslips/publish', {
        method: 'POST',
        body: JSON.stringify({ employeeId, month }),
      });
      await fetchOverview();
      showToast(`Đã phát phiếu lương ${formatMonthLabel(month)} cho ${employeeName}!`);
    } catch (err: any) {
      showToast(err.message);
    }
  };

  const handlePublishAll = async () => {
    try {
      const res = await apiRequest<{ ok: boolean; count: number }>(
        '/api/admin/payslips/publish-all',
        {
          method: 'POST',
          body: JSON.stringify({ month }),
        }
      );
      await fetchOverview();
      showToast(`Đã phát phiếu lương ${formatMonthLabel(month)} cho ${res.count} nhân viên!`);
    } catch (err: any) {
      showToast(err.message);
    }
  };

  const handleChangeAdminPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPassMsg(null);
    if (newPass !== confirmPass) {
      return setPassMsg({ type: 'err', text: 'Mật khẩu xác nhận không khớp.' });
    }
    try {
      const res = await apiRequest<{ ok: boolean; message: string }>(
        '/api/auth/admin/change-password',
        {
          method: 'POST',
          body: JSON.stringify({ currentPassword: curPass, newPassword: newPass }),
        }
      );
      setAdmin((prev) => ({ ...prev, mustChangePassword: false }));
      onAdminPasswordChanged();
      setCurPass('');
      setNewPass('');
      setConfirmPass('');
      setPassMsg({ type: 'ok', text: res.message });
    } catch (err: any) {
      setPassMsg({ type: 'err', text: err.message || 'Không thể đổi mật khẩu.' });
    }
  };

  const copyPin = (id: string, pin: string) => {
    navigator.clipboard?.writeText(pin);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const resetPinEmployees = (data?.employees || []).filter((e) => Boolean(e.resetPinPlain));

  return (
    <div className="min-h-screen bg-[#F6F4F0] pb-24">
      {/* Header */}
      <header className="sticky top-0 z-30 bg-zinc-950 text-white pt-safe shadow-md">
        <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={company.logoUrl}
              alt={company.brandName}
              className="w-10 h-10 rounded-full object-cover border-2 border-[#C4161C] shrink-0 bg-white"
            />
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-widest text-red-400">
                Admin Portal • {company.brandName}
              </p>
              <h1 className="text-sm font-extrabold truncate">{company.name}</h1>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <input
              type="month"
              value={month}
              onChange={(e) => setMonth(e.target.value)}
              className="text-xs font-bold bg-white/10 text-white rounded-xl px-2.5 py-2 border border-white/15 outline-none"
            />
            <button
              type="button"
              onClick={onLogout}
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-zinc-200"
              title="Đăng xuất"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Toast */}
      {toast && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-40 w-[92%] max-w-md bg-zinc-900 text-white text-xs font-semibold px-4 py-3 rounded-2xl shadow-xl flex items-center gap-2 border border-white/10">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      <main className="max-w-5xl mx-auto px-4 pt-4 space-y-4">
        {/* Alert if Admin still using auto-generated initial password */}
        {admin.mustChangePassword && (
          <div className="rounded-2xl bg-amber-50 border border-amber-300 p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-start gap-2.5 text-xs text-amber-900">
              <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
              <div>
                <p className="font-extrabold">Bạn đang dùng mật khẩu tự sinh lần đầu!</p>
                <p className="text-amber-800 mt-0.5">
                  Vui lòng đổi sang mật khẩu mới để bảo mật hệ thống nhân sự & bảng lương.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setTab('SETTINGS')}
              className="px-3.5 py-2 rounded-xl bg-amber-600 text-white text-xs font-bold shrink-0"
            >
              Đổi mật khẩu ngay
            </button>
          </div>
        )}

        {/* TAB 1: OVERVIEW */}
        {tab === 'OVERVIEW' && (
          <>
            {/* KPI Grid */}
            <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="rounded-3xl bg-white p-4 border border-zinc-100 shadow-sm">
                <p className="text-[11px] font-bold text-zinc-400 uppercase">Tổng nhân sự</p>
                <p className="text-2xl font-extrabold text-zinc-900 mt-1">
                  {data?.stats.totalEmployees || 0}
                </p>
                <p className="text-[11px] text-emerald-600 font-semibold mt-0.5">
                  {data?.stats.currentlyWorking || 0} người đang trong ca
                </p>
              </div>

              <div className="rounded-3xl bg-white p-4 border border-zinc-100 shadow-sm">
                <p className="text-[11px] font-bold text-zinc-400 uppercase">Quỹ lương tháng</p>
                <p className="text-xl sm:text-2xl font-extrabold text-[#C4161C] mt-1">
                  {formatVND(data?.stats.totalPayroll || 0)}
                </p>
                <p className="text-[11px] text-zinc-500 mt-0.5">
                  Tổng {data?.stats.totalHours || 0} giờ công
                </p>
              </div>

              <div className="rounded-3xl bg-white p-4 border border-zinc-100 shadow-sm">
                <p className="text-[11px] font-bold text-zinc-400 uppercase">Tăng ca chờ 60s</p>
                <p className="text-2xl font-extrabold text-amber-600 mt-1">
                  {data?.stats.pendingOtCount || 0}
                </p>
                <p className="text-[11px] text-zinc-500 mt-0.5">Tự động duyệt sau 60s</p>
              </div>

              <div className="rounded-3xl bg-white p-4 border border-zinc-100 shadow-sm">
                <p className="text-[11px] font-bold text-zinc-400 uppercase">Phiếu lương</p>
                <p className="text-2xl font-extrabold text-zinc-900 mt-1">
                  {data?.stats.publishedPayslips || 0}/{data?.stats.totalEmployees || 0}
                </p>
                <p className="text-[11px] text-emerald-600 font-semibold mt-0.5">
                  {data?.stats.confirmedPayslips || 0} NV đã ký xác nhận
                </p>
              </div>
            </section>

            {/* Reset PIN Alerts */}
            {resetPinEmployees.length > 0 && (
              <section className="rounded-3xl bg-red-50 border border-red-200 p-4 space-y-3">
                <div className="flex items-center gap-2 text-[#C4161C]">
                  <KeyRound className="w-5 h-5" />
                  <h2 className="text-sm font-extrabold">
                    Yêu cầu cấp lại mã PIN ngẫu nhiên ({resetPinEmployees.length})
                  </h2>
                </div>
                <div className="grid sm:grid-cols-2 gap-2.5">
                  {resetPinEmployees.map((emp) => (
                    <div
                      key={emp.id}
                      className="bg-white rounded-2xl p-3.5 border border-red-100 flex items-center justify-between gap-2"
                    >
                      <div>
                        <p className="text-sm font-bold text-zinc-900">{emp.fullName}</p>
                        <p className="text-xs text-zinc-500">{emp.phone}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="px-3 py-1.5 rounded-xl bg-red-50 text-[#C4161C] font-extrabold tracking-widest text-sm">
                          {emp.resetPinPlain}
                        </span>
                        <button
                          type="button"
                          onClick={() => copyPin(emp.id, emp.resetPinPlain!)}
                          className="p-2 rounded-xl bg-zinc-100 text-zinc-700"
                          title="Sao chép mã PIN"
                        >
                          {copiedId === emp.id ? (
                            <Check className="w-4 h-4 text-emerald-600" />
                          ) : (
                            <Copy className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* Active Shifts Live */}
            <section className="rounded-3xl bg-white p-5 border border-zinc-100 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-extrabold text-zinc-900">
                  Nhân viên đang trong ca ({data?.activeShifts.length || 0})
                </h2>
                <button
                  type="button"
                  onClick={() => setTab('ATTENDANCE')}
                  className="text-xs font-bold text-[#C4161C]"
                >
                  Xem tất cả →
                </button>
              </div>
              {!data?.activeShifts.length ? (
                <p className="text-xs text-zinc-400 py-4 text-center">
                  Hiện chưa có nhân viên nào đang trong ca làm việc.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {data.activeShifts.map((s) => {
                    const leftMs = Math.max(
                      0,
                      new Date(s.expectedCheckOutAt).getTime() - nowMs
                    );
                    return (
                      <div
                        key={s.id}
                        className="p-3.5 rounded-2xl bg-emerald-50/70 border border-emerald-200 flex flex-wrap items-center justify-between gap-2"
                      >
                        <div>
                          <p className="text-sm font-bold text-zinc-900">
                            {s.employeeName}{' '}
                            <span className="text-xs text-zinc-500">({s.employeeCode})</span>
                          </p>
                          <p className="text-xs text-zinc-600">
                            Vào ca: {formatShortTimeVN(s.checkInAt)} • Auto Out:{' '}
                            {formatShortTimeVN(s.expectedCheckOutAt)}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="px-2.5 py-1 rounded-xl bg-white text-emerald-700 font-extrabold text-xs tabular-nums border border-emerald-200">
                            Còn {formatDurationHMS(leftMs)}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleCompleteShift(s.id)}
                            className="px-3 py-1.5 rounded-xl bg-zinc-900 text-white text-xs font-bold"
                          >
                            Chốt ca 6h
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </>
        )}

        {/* TAB 2: EMPLOYEES */}
        {tab === 'EMPLOYEES' && (
          <section className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-extrabold text-zinc-900">Quản lý tài khoản nhân viên</h2>
                <p className="text-xs text-zinc-500">
                  PIN mặc định khi tạo mới: <strong>0000</strong> (NV bắt buộc đổi khi đăng nhập)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAddEmp((v) => !v)}
                className="px-4 py-2.5 rounded-2xl bg-[#C4161C] text-white font-bold text-xs flex items-center gap-1.5 shadow-md shadow-red-200 shrink-0"
              >
                <Plus className="w-4 h-4" />
                Tạo nhân viên
              </button>
            </div>

            {showAddEmp && (
              <form
                onSubmit={handleCreateEmployee}
                className="rounded-3xl bg-white p-5 border border-red-100 shadow-sm space-y-3"
              >
                <h3 className="text-sm font-extrabold text-zinc-900">Cấp tài khoản nhân viên mới</h3>
                <div className="grid sm:grid-cols-3 gap-3">
                  <input
                    type="text"
                    value={empName}
                    onChange={(e) => setEmpName(e.target.value)}
                    placeholder="Họ và tên nhân viên"
                    className="px-3.5 py-3 rounded-2xl border border-zinc-200 text-sm font-semibold outline-none focus:border-[#C4161C]"
                    required
                  />
                  <input
                    type="tel"
                    value={empPhone}
                    onChange={(e) => setEmpPhone(e.target.value)}
                    placeholder="Số điện thoại đăng nhập"
                    className="px-3.5 py-3 rounded-2xl border border-zinc-200 text-sm font-semibold outline-none focus:border-[#C4161C]"
                    required
                  />
                  <select
                    value={empPosition}
                    onChange={(e) => setEmpPosition(e.target.value)}
                    className="px-3.5 py-3 rounded-2xl border border-zinc-200 text-sm font-semibold outline-none focus:border-[#C4161C] bg-white"
                    required
                  >
                    <option value="Nhân viên Sale">Nhân viên Sale</option>
                    <option value="Nhân viên đóng hàng">Nhân viên đóng hàng</option>
                  </select>
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowAddEmp(false)}
                    className="px-4 py-2.5 rounded-xl bg-zinc-100 text-zinc-600 text-xs font-bold"
                  >
                    Hủy
                  </button>
                  <button
                    type="submit"
                    disabled={addingEmp}
                    className="px-5 py-2.5 rounded-xl bg-[#C4161C] text-white text-xs font-bold disabled:opacity-50"
                  >
                    {addingEmp ? 'Đang tạo...' : 'Tạo tài khoản (PIN: 0000)'}
                  </button>
                </div>
              </form>
            )}

            <div className="grid sm:grid-cols-2 gap-3">
              {(data?.employees || []).map((emp) => (
                <div
                  key={emp.id}
                  className="rounded-3xl bg-white p-4 border border-zinc-100 shadow-sm space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-extrabold text-[#C4161C] bg-red-50 px-2 py-0.5 rounded-lg">
                          {emp.code}
                        </span>
                        <h3 className="text-sm font-extrabold text-zinc-900">{emp.fullName}</h3>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 mt-1.5">
                        <select
                          value={emp.position}
                          onChange={(e) => handleChangePosition(emp.id, e.target.value)}
                          className="text-xs font-semibold text-zinc-700 bg-zinc-100 rounded-lg px-2 py-1 border border-zinc-200 outline-none focus:border-[#C4161C]"
                        >
                          <option value="Nhân viên Sale">Nhân viên Sale</option>
                          <option value="Nhân viên đóng hàng">Nhân viên đóng hàng</option>
                        </select>
                        <span className="text-xs text-zinc-500">
                          SĐT: <strong className="text-zinc-800">{emp.phone}</strong>
                        </span>
                      </div>
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
                        emp.isActive
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-zinc-200 text-zinc-600'
                      }`}
                    >
                      {emp.isActive ? 'Hoạt động' : 'Đã khóa'}
                    </span>
                  </div>

                  {emp.resetPinPlain && (
                    <div className="p-2.5 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-between">
                      <span className="text-xs font-semibold text-amber-900">
                        PIN mới (đã reset):{' '}
                        <strong className="text-[#C4161C] tracking-widest text-sm">
                          {emp.resetPinPlain}
                        </strong>
                      </span>
                      <button
                        type="button"
                        onClick={() => copyPin(emp.id, emp.resetPinPlain!)}
                        className="text-xs font-bold text-amber-800 flex items-center gap-1 bg-white px-2.5 py-1 rounded-lg border border-amber-200"
                      >
                        {copiedId === emp.id ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        Chép
                      </button>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-zinc-100">
                    <button
                      type="button"
                      onClick={() => handleAdminResetPin(emp.id, emp.fullName)}
                      className="flex-1 py-2 px-3 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-zinc-800 text-xs font-bold flex items-center justify-center gap-1.5"
                    >
                      <KeyRound className="w-3.5 h-3.5" />
                      Reset PIN ngẫu nhiên
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleActive(emp.id, emp.isActive)}
                      className="py-2 px-3 rounded-xl border border-zinc-200 text-zinc-700 text-xs font-bold flex items-center gap-1"
                    >
                      {emp.isActive ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                      {emp.isActive ? 'Khóa' : 'Mở'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* TAB 3: ATTENDANCE & OVERTIME */}
        {tab === 'ATTENDANCE' && (
          <div className="space-y-4">
            <section className="rounded-3xl bg-white p-5 border border-zinc-100 shadow-sm space-y-3">
              <h2 className="text-base font-extrabold text-zinc-900">
                Phiếu tăng ca ({formatMonthLabel(month)}) — Tự duyệt sau 60 giây
              </h2>
              {!data?.overtimeRequests.length ? (
                <p className="text-xs text-zinc-400 text-center py-6">
                  Chưa có phiếu tăng ca nào trong tháng này.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {data.overtimeRequests.map((ot) => {
                    const secLeft = Math.max(
                      0,
                      Math.ceil((new Date(ot.autoApproveAt).getTime() - nowMs) / 1000)
                    );
                    return (
                      <div
                        key={ot.id}
                        className="p-3.5 rounded-2xl bg-zinc-50 border border-zinc-100 flex flex-wrap items-center justify-between gap-3"
                      >
                        <div>
                          <p className="text-sm font-extrabold text-zinc-900">
                            {ot.employeeName}{' '}
                            <span className="text-[#C4161C]">+{ot.hours} tiếng</span>{' '}
                            <span className="text-xs font-semibold text-zinc-500">
                              ({formatVND(ot.hours * 35000)})
                            </span>
                          </p>
                          <p className="text-xs text-zinc-500 mt-0.5">
                            {formatDateVN(ot.createdAt)} • {ot.note || 'Không có ghi chú'}
                          </p>
                        </div>

                        <div className="flex items-center gap-2">
                          {ot.status === 'PENDING' ? (
                            <>
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 text-xs font-bold">
                                <Timer className="w-3.5 h-3.5 animate-spin" />
                                Tự duyệt {secLeft}s
                              </span>
                              <button
                                type="button"
                                onClick={() => handleOtAction(ot.id, 'approve')}
                                className="p-2 rounded-xl bg-emerald-600 text-white"
                                title="Duyệt ngay"
                              >
                                <CheckCircle2 className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleOtAction(ot.id, 'reject')}
                                className="p-2 rounded-xl bg-red-600 text-white"
                                title="Từ chối"
                              >
                                <XCircle className="w-4 h-4" />
                              </button>
                            </>
                          ) : ot.status === 'APPROVED' ? (
                            <span className="px-3 py-1 rounded-full bg-emerald-100 text-emerald-700 text-xs font-bold">
                              {ot.approvedBy === 'AUTO_60S' ? 'Đã duyệt tự động (60s)' : 'Admin đã duyệt'}
                            </span>
                          ) : (
                            <span className="px-3 py-1 rounded-full bg-red-100 text-red-700 text-xs font-bold">
                              Đã từ chối
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            <section className="rounded-3xl bg-white p-5 border border-zinc-100 shadow-sm space-y-3">
              <h2 className="text-base font-extrabold text-zinc-900">
                Nhật ký ca làm việc ({formatMonthLabel(month)})
              </h2>
              <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
                {(data?.recentShifts || []).map((s) => (
                  <div
                    key={s.id}
                    className="p-3 rounded-2xl bg-zinc-50 border border-zinc-100 flex items-center justify-between text-xs"
                  >
                    <div>
                      <p className="font-bold text-zinc-900">
                        {s.employeeName} <span className="text-zinc-400">({s.employeeCode})</span>
                      </p>
                      <p className="text-zinc-500">
                        {formatDateVN(s.checkInAt)} • {formatShortTimeVN(s.checkInAt)} →{' '}
                        {formatShortTimeVN(s.checkOutAt || s.expectedCheckOutAt)}
                      </p>
                    </div>
                    <div className="text-right">
                      {s.status === 'ACTIVE' ? (
                        <button
                          type="button"
                          onClick={() => handleCompleteShift(s.id)}
                          className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-bold"
                        >
                          Đang làm • Chốt 6h
                        </button>
                      ) : (
                        <span className="font-bold text-zinc-800">
                          {s.hours}h • {formatVND(s.hours * 30000)}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {/* TAB 4: PAYROLL & PAYSLIPS */}
        {tab === 'PAYROLL' && (
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-extrabold text-zinc-900">
                  Kế toán tính lương tự động — {formatMonthLabel(month)}
                </h2>
                <p className="text-xs text-zinc-500">
                  30k/h ca chính • 35k/h tăng ca • Đủ 180h (+1tr) • Từ 220h (+2tr)
                </p>
              </div>
              <button
                type="button"
                onClick={handlePublishAll}
                className="px-4 py-2.5 rounded-2xl bg-[#C4161C] hover:bg-[#a61217] text-white font-bold text-xs flex items-center gap-1.5 shadow-md shadow-red-200"
              >
                <Send className="w-4 h-4" />
                Phát tất cả phiếu lương
              </button>
            </div>

            <div className="space-y-3">
              {(data?.payrollList || []).map((p) => (
                <div
                  key={p.id}
                  className="rounded-3xl bg-white p-4 sm:p-5 border border-zinc-100 shadow-sm space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-extrabold text-[#C4161C] bg-red-50 px-2 py-0.5 rounded-lg">
                          {p.employeeCode}
                        </span>
                        <h3 className="text-base font-extrabold text-zinc-900">{p.employeeName}</h3>
                      </div>
                      <p className="text-xs text-zinc-500 mt-0.5">
                        {p.employeePosition} • {p.employeePhone}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-xs text-zinc-400">Tổng thực lãnh</p>
                      <p className="text-lg font-extrabold text-[#C4161C]">
                        {formatVND(p.totalSalary)}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-xs">
                    <div className="p-2.5 rounded-2xl bg-zinc-50">
                      <p className="text-zinc-500">Ca chính ({p.regularShifts} ca)</p>
                      <p className="font-bold text-zinc-900 mt-0.5">
                        {p.regularHours}h • {formatVND(p.regularPay)}
                      </p>
                    </div>
                    <div className="p-2.5 rounded-2xl bg-amber-50/70">
                      <p className="text-amber-800">Tăng ca OT</p>
                      <p className="font-bold text-amber-900 mt-0.5">
                        {p.overtimeHours}h • {formatVND(p.overtimePay)}
                      </p>
                    </div>
                    <div className="p-2.5 rounded-2xl bg-emerald-50/70">
                      <p className="text-emerald-800">Thưởng ({p.totalHours}h)</p>
                      <p className="font-bold text-emerald-700 mt-0.5">
                        +{formatVND(p.bonusAmount)}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-zinc-100">
                    <div className="flex items-center gap-2">
                      {p.confirmedByEmployee ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-700 text-xs font-bold">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          NV đã ký xác nhận
                        </span>
                      ) : p.published ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 text-xs font-bold">
                          Đã phát • Chờ NV ký
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-zinc-100 text-zinc-600 text-xs font-bold">
                          Chưa phát cho NV
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setPreviewPayslip(p)}
                        className="px-3 py-2 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-zinc-800 text-xs font-bold flex items-center gap-1.5"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        Xem phiếu lương
                      </button>
                      <button
                        type="button"
                        onClick={() => handlePublishPayslip(p.employeeId, p.employeeName)}
                        className="px-3.5 py-2 rounded-xl bg-[#C4161C] hover:bg-[#a61217] text-white text-xs font-bold flex items-center gap-1.5"
                      >
                        <Send className="w-3.5 h-3.5" />
                        {p.published ? 'Cập nhật & Phát lại' : 'Phát phiếu lương'}
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* TAB 5: SETTINGS */}
        {tab === 'SETTINGS' && (
          <div className="grid md:grid-cols-2 gap-4">
            <section className="rounded-3xl bg-white p-5 border border-zinc-100 shadow-sm space-y-4">
              <h2 className="text-base font-extrabold text-zinc-900 flex items-center gap-2">
                <KeyRound className="w-5 h-5 text-[#C4161C]" />
                Đổi mật khẩu Admin
              </h2>
              <form onSubmit={handleChangeAdminPassword} className="space-y-3">
                <input
                  type="password"
                  value={curPass}
                  onChange={(e) => setCurPass(e.target.value)}
                  placeholder="Mật khẩu hiện tại (hoặc mật khẩu tự sinh)"
                  className="w-full px-4 py-3 rounded-2xl border border-zinc-200 text-sm outline-none focus:border-[#C4161C]"
                  required
                />
                <input
                  type="password"
                  value={newPass}
                  onChange={(e) => setNewPass(e.target.value)}
                  placeholder="Mật khẩu mới (tối thiểu 6 ký tự)"
                  className="w-full px-4 py-3 rounded-2xl border border-zinc-200 text-sm outline-none focus:border-[#C4161C]"
                  required
                />
                <input
                  type="password"
                  value={confirmPass}
                  onChange={(e) => setConfirmPass(e.target.value)}
                  placeholder="Nhập lại mật khẩu mới"
                  className="w-full px-4 py-3 rounded-2xl border border-zinc-200 text-sm outline-none focus:border-[#C4161C]"
                  required
                />
                {passMsg && (
                  <p
                    className={`text-xs font-semibold rounded-xl px-3.5 py-2.5 ${
                      passMsg.type === 'ok'
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'bg-red-50 text-red-600'
                    }`}
                  >
                    {passMsg.text}
                  </p>
                )}
                <button
                  type="submit"
                  className="w-full py-3.5 rounded-2xl bg-zinc-900 hover:bg-zinc-800 text-white font-bold text-sm"
                >
                  Lưu mật khẩu mới
                </button>
              </form>
            </section>

            <section className="rounded-3xl bg-white p-5 border border-zinc-100 shadow-sm space-y-3">
              <h2 className="text-base font-extrabold text-zinc-900 flex items-center gap-2">
                <Building2 className="w-5 h-5 text-[#C4161C]" />
                Thông tin pháp nhân trên Phiếu lương
              </h2>
              <div className="flex items-center gap-3 p-3 rounded-2xl bg-[#FFFDF5] border border-red-100">
                <img
                  src={company.logoUrl}
                  alt={company.brandName}
                  className="w-14 h-14 rounded-full object-cover border-2 border-[#C4161C]"
                />
                <div>
                  <p className="text-sm font-extrabold text-[#C4161C]">{company.name}</p>
                  <p className="text-xs text-zinc-600">{company.brandName}</p>
                </div>
              </div>
              <div className="space-y-1.5 text-xs text-zinc-700">
                <p>
                  <strong>Địa chỉ:</strong> {company.address}
                </p>
                <p>
                  <strong>Đại diện:</strong> {company.representative} ({company.title})
                </p>
                <p>
                  <strong>SĐT:</strong> {company.phone}
                </p>
                <p>
                  <strong>Gmail:</strong> {company.email}
                </p>
              </div>
            </section>
          </div>
        )}
      </main>

      {/* Bottom Navigation (mobile & desktop friendly) */}
      <nav className="fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-md border-t border-zinc-200 pb-safe">
        <div className="max-w-3xl mx-auto grid grid-cols-5 px-1 pt-1.5">
          {[
            { id: 'OVERVIEW', label: 'Tổng quan', icon: LayoutDashboard },
            { id: 'EMPLOYEES', label: 'Nhân viên', icon: Users },
            { id: 'ATTENDANCE', label: 'Ca & OT', icon: Clock },
            { id: 'PAYROLL', label: 'Tính lương', icon: Receipt },
            { id: 'SETTINGS', label: 'Cài đặt', icon: Settings },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id as any)}
                className={`flex flex-col items-center justify-center py-2 rounded-2xl transition-all ${
                  active ? 'text-[#C4161C]' : 'text-zinc-400'
                }`}
              >
                <div className={`p-1.5 rounded-xl ${active ? 'bg-red-50' : ''}`}>
                  <Icon className="w-5 h-5" />
                </div>
                <span className={`text-[10px] mt-0.5 ${active ? 'font-extrabold' : 'font-medium'}`}>
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Payslip Preview Modal */}
      {previewPayslip && (
        <PayslipView
          payslip={previewPayslip}
          company={company}
          mode="admin"
          onClose={() => setPreviewPayslip(null)}
        />
      )}
    </div>
  );
};
