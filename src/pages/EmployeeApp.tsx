import React, { useState, useEffect, useCallback } from 'react';
import {
  Home,
  Zap,
  FileText,
  User,
  Clock,
  CheckCircle2,
  Award,
  Lock,
  LogOut,
  BookOpen,
  KeyRound,
  Play,
  Timer,
  AlertCircle,
  Sparkles,
  ChevronRight,
} from 'lucide-react';
import {
  CompanyInfo,
  EmployeeDashboardData,
  EmployeeUser,
  PayrollSummary,
  PublishedPayslipMeta,
} from '../types';
import {
  apiRequest,
  formatDateVN,
  formatDurationHMS,
  formatMonthLabel,
  formatShortTimeVN,
  formatVND,
  getCurrentMonthVN,
} from '../lib/api';
import { ForceChangePinModal } from '../components/ForceChangePinModal';
import { OnboardingModal } from '../components/OnboardingModal';
import { PinPadModal } from '../components/PinPadModal';
import { PayslipView } from '../components/PayslipView';

interface EmployeeAppProps {
  initialUser: EmployeeUser;
  company: CompanyInfo;
  onLogout: () => void;
}

export const EmployeeApp: React.FC<EmployeeAppProps> = ({
  initialUser,
  company,
  onLogout,
}) => {
  const [user, setUser] = useState<EmployeeUser>(initialUser);
  const [tab, setTab] = useState<'HOME' | 'OVERTIME' | 'PAYSLIP' | 'PROFILE'>('HOME');
  const [month, setMonth] = useState<string>(getCurrentMonthVN());
  const [dashboard, setDashboard] = useState<EmployeeDashboardData | null>(null);
  const [publishedPayslips, setPublishedPayslips] = useState<PublishedPayslipMeta[]>([]);
  const [nowMs, setNowMs] = useState<number>(Date.now());
  const [toast, setToast] = useState<string | null>(null);

  // Check-in & OT state
  const [checkingIn, setCheckingIn] = useState(false);
  const [selectedOtHours, setSelectedOtHours] = useState<number>(2);
  const [otNote, setOtNote] = useState('');
  const [submittingOt, setSubmittingOt] = useState(false);

  // Payslip PIN unlock & view state
  const [pinTargetMonth, setPinTargetMonth] = useState<string | null>(null);
  const [pinError, setPinError] = useState<string | null>(null);
  const [pinLoading, setPinLoading] = useState(false);
  const [unlockedPin, setUnlockedPin] = useState<string | null>(null);
  const [unlockedPayslip, setUnlockedPayslip] = useState<PayrollSummary | null>(null);

  // Profile change PIN & manual guide replay
  const [showReplayGuide, setShowReplayGuide] = useState(false);
  const [oldPin, setOldPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [pinChangeMsg, setPinChangeMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3200);
  };

  const fetchData = useCallback(async () => {
    try {
      const [dash, slips] = await Promise.all([
        apiRequest<EmployeeDashboardData>(`/api/employee/dashboard?month=${month}`),
        apiRequest<{ payslips: PublishedPayslipMeta[] }>('/api/employee/payslips'),
      ]);
      setDashboard(dash);
      setUser(dash.employee);
      setPublishedPayslips(slips.payslips);
    } catch (err) {
      console.error(err);
    }
  }, [month]);

  useEffect(() => {
    fetchData();
    const poll = setInterval(fetchData, 5000);
    return () => clearInterval(poll);
  }, [fetchData]);

  // 1-second live tick for 6h shift countdown & 60s OT auto-approve countdown
  useEffect(() => {
    const t = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  // Trigger an immediate server sync when a pending OT hits 0s or active shift hits 0s
  useEffect(() => {
    if (!dashboard) return;
    const hasExpiredOt = dashboard.overtimeRequests.some(
      (o) => o.status === 'PENDING' && nowMs >= new Date(o.autoApproveAt).getTime() + 500
    );
    const hasExpiredShift =
      dashboard.activeShift &&
      nowMs >= new Date(dashboard.activeShift.expectedCheckOutAt).getTime() + 500;
    if (hasExpiredOt || hasExpiredShift) {
      fetchData();
    }
  }, [nowMs, dashboard, fetchData]);

  const handleCheckIn = async () => {
    setCheckingIn(true);
    try {
      await apiRequest('/api/employee/check-in', { method: 'POST' });
      await fetchData();
      showToast('Check-in thành công! Hệ thống sẽ tự động Check-out sau 6 tiếng.');
    } catch (err: any) {
      showToast(err.message || 'Không thể điểm danh.');
    } finally {
      setCheckingIn(false);
    }
  };

  const handleCreateOvertime = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingOt(true);
    try {
      await apiRequest('/api/employee/overtime', {
        method: 'POST',
        body: JSON.stringify({ hours: selectedOtHours, note: otNote }),
      });
      setOtNote('');
      await fetchData();
      showToast(`Đã gửi phiếu tăng ca ${selectedOtHours} tiếng — tự động duyệt sau 60 giây!`);
    } catch (err: any) {
      showToast(err.message || 'Không thể gửi phiếu tăng ca.');
    } finally {
      setSubmittingOt(false);
    }
  };

  const handleUnlockPayslip = async (pin: string) => {
    if (!pinTargetMonth) return;
    setPinLoading(true);
    setPinError(null);
    try {
      const res = await apiRequest<{ ok: boolean; payslip: PayrollSummary }>(
        `/api/employee/payslips/${pinTargetMonth}/unlock`,
        {
          method: 'POST',
          body: JSON.stringify({ pin }),
        }
      );
      setUnlockedPin(pin);
      setUnlockedPayslip(res.payslip);
      setPinTargetMonth(null);
    } catch (err: any) {
      setPinError(err.message || 'Mã PIN không đúng.');
    } finally {
      setPinLoading(false);
    }
  };

  const handleConfirmSignature = async (signatureDataUrl: string) => {
    if (!unlockedPayslip || !unlockedPin) return;
    const res = await apiRequest<{ ok: boolean; payslip: PayrollSummary }>(
      `/api/employee/payslips/${unlockedPayslip.month}/confirm`,
      {
        method: 'POST',
        body: JSON.stringify({ pin: unlockedPin, signature: signatureDataUrl }),
      }
    );
    setUnlockedPayslip(res.payslip);
    await fetchData();
    showToast('Đã xác nhận đúng lương và lưu chữ ký điện tử!');
  };

  const handleProfileChangePin = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinChangeMsg(null);
    try {
      const res = await apiRequest<{ ok: boolean; user: EmployeeUser }>(
        '/api/employee/change-pin',
        {
          method: 'POST',
          body: JSON.stringify({ currentPin: oldPin, newPin }),
        }
      );
      setUser(res.user);
      setOldPin('');
      setNewPin('');
      setPinChangeMsg({ type: 'ok', text: 'Đổi mã PIN mới thành công!' });
    } catch (err: any) {
      setPinChangeMsg({ type: 'err', text: err.message || 'Đổi mã PIN thất bại.' });
    }
  };

  const handleCompleteOnboarding = async () => {
    const res = await apiRequest<{ ok: boolean; user: EmployeeUser }>(
      '/api/employee/complete-onboarding',
      { method: 'POST' }
    );
    setUser(res.user);
    setShowReplayGuide(false);
  };

  const summary = dashboard?.summary;
  const activeShift = dashboard?.activeShift;

  // Active shift progress calculations
  let shiftRemainingMs = 0;
  let shiftProgressPct = 0;
  if (activeShift) {
    const startMs = new Date(activeShift.checkInAt).getTime();
    const endMs = new Date(activeShift.expectedCheckOutAt).getTime();
    shiftRemainingMs = Math.max(0, endMs - nowMs);
    shiftProgressPct = Math.min(100, Math.max(0, ((nowMs - startMs) / (endMs - startMs)) * 100));
  }

  const totalHours = summary?.totalHours || 0;
  const bonusProgressPct = Math.min(100, (totalHours / 220) * 100);

  return (
    <div className="min-h-screen bg-[#F8F6F2] pb-24">
      {/* Top Mobile Header */}
      <header className="sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b border-red-100/70 pt-safe">
        <div className="max-w-lg mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={company.logoUrl}
              alt={company.brandName}
              className="w-10 h-10 rounded-full object-cover border-2 border-[#C4161C] shrink-0"
            />
            <div className="min-w-0">
              <p className="text-[11px] font-bold text-[#C4161C] uppercase tracking-wider">
                {company.brandName} • {user.code}
              </p>
              <h1 className="text-sm font-extrabold text-zinc-900 truncate">{user.fullName}</h1>
            </div>
          </div>

          <div className="text-right shrink-0">
            <p className="text-xs font-extrabold text-zinc-900 tabular-nums">
              {new Date(nowMs).toLocaleTimeString('vi-VN', {
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
                hour12: false,
              })}
            </p>
            <p className="text-[10px] text-zinc-500">
              {new Date(nowMs).toLocaleDateString('vi-VN', {
                weekday: 'short',
                day: '2-digit',
                month: '2-digit',
              })}
            </p>
          </div>
        </div>
      </header>

      {/* Toast Notification */}
      {toast && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-40 w-[92%] max-w-md bg-zinc-900 text-white text-xs font-semibold px-4 py-3 rounded-2xl shadow-xl flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {/* Main Content */}
      <main className="max-w-lg mx-auto px-4 pt-4 space-y-4">
        {tab === 'HOME' && (
          <>
            {/* Check-in / Active Shift Hero Card */}
            <section className="rounded-3xl bg-gradient-to-br from-[#C4161C] via-[#B41319] to-[#8F0E13] text-white p-5 shadow-xl shadow-red-900/15 relative overflow-hidden">
              <div className="absolute -right-8 -top-8 w-36 h-36 rounded-full bg-white/10 blur-xl pointer-events-none" />
              <div className="flex items-center justify-between mb-4">
                <div>
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider bg-white/15 px-3 py-1 rounded-full">
                    <Clock className="w-3.5 h-3.5" />
                    Chấm công ca 6 tiếng
                  </span>
                  <p className="text-xs text-red-100 mt-1.5">
                    30.000đ/giờ • 180.000đ/ca • Tự động kết thúc sau 6h
                  </p>
                </div>
              </div>

              {activeShift ? (
                <div className="bg-white/12 backdrop-blur-md rounded-2xl p-4 border border-white/20 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-300">
                      <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                      ĐANG TRONG CA LÀM VIỆC
                    </span>
                    <span className="text-xs text-red-100">
                      Vào ca: <strong>{formatShortTimeVN(activeShift.checkInAt)}</strong>
                    </span>
                  </div>

                  <div className="text-center py-1">
                    <p className="text-[11px] text-red-100 uppercase tracking-wider">
                      Tự động Check-out sau
                    </p>
                    <p className="text-3xl font-extrabold tracking-widest tabular-nums mt-0.5">
                      {formatDurationHMS(shiftRemainingMs)}
                    </p>
                    <p className="text-xs text-red-100/90 mt-1">
                      Dự kiến kết thúc lúc{' '}
                      <strong>{formatShortTimeVN(activeShift.expectedCheckOutAt)}</strong>
                    </p>
                  </div>

                  <div className="h-2 rounded-full bg-black/25 overflow-hidden">
                    <div
                      className="h-full bg-emerald-400 rounded-full transition-all duration-1000"
                      style={{ width: `${shiftProgressPct}%` }}
                    />
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={checkingIn}
                  onClick={handleCheckIn}
                  className="w-full py-4 rounded-2xl bg-white text-[#C4161C] hover:bg-[#FFFDF5] active:scale-[0.98] font-extrabold text-base shadow-lg flex items-center justify-center gap-2.5 transition-all disabled:opacity-60"
                >
                  <div className="w-9 h-9 rounded-full bg-red-100 flex items-center justify-center">
                    <Play className="w-5 h-5 fill-[#C4161C]" />
                  </div>
                  {checkingIn ? 'Đang ghi nhận Check-in...' : 'ĐIỂM DANH (CHECK-IN) NGAY'}
                </button>
              )}
            </section>

            {/* Estimated Earnings Card (Công tạm tính) */}
            <section className="rounded-3xl bg-white p-5 shadow-sm border border-zinc-100 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-bold text-zinc-400 uppercase tracking-wider">
                    Công tạm tính • {formatMonthLabel(month)}
                  </p>
                  <p className="text-2xl font-extrabold text-zinc-900 mt-0.5">
                    {formatVND(summary?.totalSalary || 0)}
                  </p>
                </div>
                <input
                  type="month"
                  value={month}
                  onChange={(e) => setMonth(e.target.value)}
                  className="text-xs font-bold text-zinc-700 bg-zinc-100 rounded-xl px-2.5 py-2 border-0 outline-none"
                />
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div className="rounded-2xl bg-zinc-50 p-3 border border-zinc-100">
                  <p className="text-[11px] text-zinc-500">Ca chính</p>
                  <p className="text-base font-extrabold text-zinc-900 mt-0.5">
                    {summary?.regularShifts || 0} ca
                  </p>
                  <p className="text-[11px] text-zinc-500">{summary?.regularHours || 0}h (30k)</p>
                </div>
                <div className="rounded-2xl bg-amber-50/70 p-3 border border-amber-100">
                  <p className="text-[11px] text-amber-700">Tăng ca OT</p>
                  <p className="text-base font-extrabold text-amber-800 mt-0.5">
                    {summary?.overtimeHours || 0}h
                  </p>
                  <p className="text-[11px] text-amber-700">
                    {formatVND(summary?.overtimePay || 0)}
                  </p>
                </div>
                <div className="rounded-2xl bg-emerald-50/70 p-3 border border-emerald-100">
                  <p className="text-[11px] text-emerald-700">Thưởng</p>
                  <p className="text-base font-extrabold text-emerald-700 mt-0.5">
                    {(summary?.bonusAmount || 0) >= 2000000
                      ? '+2 Tr'
                      : (summary?.bonusAmount || 0) >= 1000000
                        ? '+1 Tr'
                        : '0 đ'}
                  </p>
                  <p className="text-[11px] text-emerald-700">{totalHours}h tổng</p>
                </div>
              </div>

              {/* Bonus Milestones Progress Bar */}
              <div className="rounded-2xl bg-[#FFFDF5] border border-amber-200/70 p-3.5 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-zinc-800 flex items-center gap-1.5">
                    <Award className="w-4 h-4 text-[#C4161C]" />
                    Tiến độ thưởng chuyên cần
                  </span>
                  <span className="font-extrabold text-[#C4161C]">{totalHours} / 220 giờ</span>
                </div>
                <div className="relative h-3 rounded-full bg-zinc-200/80 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-[#C4161C] to-amber-500 rounded-full transition-all duration-500"
                    style={{ width: `${bonusProgressPct}%` }}
                  />
                  {/* Marker at 180/220 = 81.8% */}
                  <div
                    className="absolute top-0 bottom-0 w-0.5 bg-zinc-900/40"
                    style={{ left: '81.8%' }}
                  />
                </div>
                <div className="flex justify-between text-[11px] text-zinc-600">
                  <span>0h</span>
                  <span className={totalHours >= 180 ? 'font-bold text-emerald-600' : ''}>
                    180h (+1.000.000đ) {totalHours >= 180 ? '✓' : ''}
                  </span>
                  <span className={totalHours >= 220 ? 'font-bold text-emerald-600' : ''}>
                    220h (+2.000.000đ) {totalHours >= 220 ? '✓' : ''}
                  </span>
                </div>
              </div>
            </section>

            {/* Quick Action Shortcut */}
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setTab('OVERTIME')}
                className="p-4 rounded-2xl bg-white border border-zinc-100 shadow-sm flex items-center gap-3 active:scale-[0.98] text-left"
              >
                <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                  <Zap className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-sm font-bold text-zinc-900">Tạo tăng ca</p>
                  <p className="text-[11px] text-zinc-500">35k/h • Duyệt 60s</p>
                </div>
              </button>
              <button
                type="button"
                onClick={() => setTab('PAYSLIP')}
                className="p-4 rounded-2xl bg-white border border-zinc-100 shadow-sm flex items-center gap-3 active:scale-[0.98] text-left"
              >
                <div className="w-10 h-10 rounded-xl bg-red-100 text-[#C4161C] flex items-center justify-center shrink-0">
                  <FileText className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-sm font-bold text-zinc-900">Phiếu lương</p>
                  <p className="text-[11px] text-zinc-500">
                    {publishedPayslips.length} phiếu đã phát
                  </p>
                </div>
              </button>
            </div>

            {/* Recent Shifts */}
            <section className="rounded-3xl bg-white p-5 shadow-sm border border-zinc-100 space-y-3">
              <h3 className="text-sm font-extrabold text-zinc-900">
                Lịch sử chấm công ({formatMonthLabel(month)})
              </h3>
              {!dashboard?.recentShifts?.length ? (
                <p className="text-xs text-zinc-400 text-center py-6">
                  Chưa có ca làm việc nào trong tháng này.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {dashboard.recentShifts.slice(0, 10).map((s) => (
                    <div
                      key={s.id}
                      className="flex items-center justify-between p-3 rounded-2xl bg-zinc-50 border border-zinc-100 text-xs"
                    >
                      <div>
                        <p className="font-bold text-zinc-900">{formatDateVN(s.checkInAt)}</p>
                        <p className="text-zinc-500 mt-0.5">
                          {formatShortTimeVN(s.checkInAt)} →{' '}
                          {formatShortTimeVN(s.checkOutAt || s.expectedCheckOutAt)}
                        </p>
                      </div>
                      <div className="text-right">
                        {s.status === 'ACTIVE' ? (
                          <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-700 font-bold">
                            Đang làm
                          </span>
                        ) : (
                          <>
                            <p className="font-extrabold text-zinc-900">+180.000 ₫</p>
                            <p className="text-[11px] text-emerald-600 font-semibold">
                              {s.hours}h {s.autoCheckedOut ? '• Auto Out' : ''}
                            </p>
                          </>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </>
        )}

        {tab === 'OVERTIME' && (
          <>
            <section className="rounded-3xl bg-white p-5 shadow-sm border border-zinc-100 space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-lg font-extrabold text-zinc-900 flex items-center gap-2">
                    <Zap className="w-5 h-5 text-amber-500" />
                    Tạo phiếu tăng ca (OT)
                  </h2>
                  <p className="text-xs text-zinc-500 mt-0.5">
                    Đơn giá <strong>35.000 VNĐ/giờ</strong> • Hệ thống tự động duyệt sau{' '}
                    <strong>60 giây</strong>
                  </p>
                </div>
              </div>

              <form onSubmit={handleCreateOvertime} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-zinc-700 mb-2">
                    Chọn số giờ tăng ca (1 – 8 tiếng)
                  </label>
                  <div className="grid grid-cols-4 gap-2.5">
                    {[1, 2, 3, 4, 5, 6, 7, 8].map((h) => (
                      <button
                        key={h}
                        type="button"
                        onClick={() => setSelectedOtHours(h)}
                        className={`py-3 rounded-2xl text-sm font-extrabold border transition-all active:scale-95 ${
                          selectedOtHours === h
                            ? 'bg-[#C4161C] text-white border-[#C4161C] shadow-md shadow-red-200'
                            : 'bg-zinc-50 text-zinc-800 border-zinc-200 hover:bg-zinc-100'
                        }`}
                      >
                        {h}h
                      </button>
                    ))}
                  </div>
                </div>

                <div className="rounded-2xl bg-amber-50 border border-amber-200 p-3.5 flex items-center justify-between">
                  <span className="text-xs font-semibold text-amber-900">
                    Tiền tăng ca ước tính ({selectedOtHours} tiếng × 35.000đ)
                  </span>
                  <span className="text-base font-extrabold text-[#C4161C]">
                    +{formatVND(selectedOtHours * 35000)}
                  </span>
                </div>

                <div>
                  <label className="block text-xs font-bold text-zinc-700 mb-1.5">
                    Ghi chú công việc (không bắt buộc)
                  </label>
                  <input
                    type="text"
                    value={otNote}
                    onChange={(e) => setOtNote(e.target.value)}
                    placeholder="VD: Hỗ trợ nhập hàng, dọn kho cuối ca..."
                    className="w-full px-4 py-3 rounded-2xl border border-zinc-200 focus:border-[#C4161C] outline-none text-sm"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submittingOt}
                  className="w-full py-3.5 rounded-2xl bg-[#C4161C] hover:bg-[#a61217] text-white font-bold text-sm shadow-lg shadow-red-200 active:scale-[0.98] transition-all disabled:opacity-50"
                >
                  {submittingOt
                    ? 'Đang gửi phiếu...'
                    : `Gửi phiếu tăng ca ${selectedOtHours} tiếng lên Admin`}
                </button>
              </form>
            </section>

            {/* Overtime History */}
            <section className="rounded-3xl bg-white p-5 shadow-sm border border-zinc-100 space-y-3">
              <h3 className="text-sm font-extrabold text-zinc-900">
                Phiếu tăng ca đã tạo ({formatMonthLabel(month)})
              </h3>
              {!dashboard?.overtimeRequests?.length ? (
                <p className="text-xs text-zinc-400 text-center py-6">
                  Bạn chưa có phiếu tăng ca nào trong tháng này.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {dashboard.overtimeRequests.map((ot) => {
                    const secLeft = Math.max(
                      0,
                      Math.ceil((new Date(ot.autoApproveAt).getTime() - nowMs) / 1000)
                    );
                    return (
                      <div
                        key={ot.id}
                        className="p-3.5 rounded-2xl bg-zinc-50 border border-zinc-100 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-extrabold text-zinc-900">
                              +{ot.hours} tiếng
                            </span>
                            <span className="text-xs font-bold text-[#C4161C]">
                              ({formatVND(ot.hours * 35000)})
                            </span>
                          </div>
                          <p className="text-[11px] text-zinc-500 mt-0.5 truncate">
                            {formatDateVN(ot.createdAt)} • {ot.note || 'Tăng ca sau ca chính'}
                          </p>
                        </div>

                        <div className="shrink-0 text-right">
                          {ot.status === 'PENDING' && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 text-[11px] font-bold">
                              <Timer className="w-3.5 h-3.5 animate-spin" />
                              Tự duyệt {secLeft}s
                            </span>
                          )}
                          {ot.status === 'APPROVED' && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-700 text-[11px] font-bold">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              {ot.approvedBy === 'AUTO_60S' ? 'Đã duyệt (60s)' : 'Admin duyệt'}
                            </span>
                          )}
                          {ot.status === 'REJECTED' && (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-red-100 text-red-700 text-[11px] font-bold">
                              Từ chối
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </>
        )}

        {tab === 'PAYSLIP' && (
          <section className="space-y-4">
            <div className="rounded-3xl bg-white p-5 shadow-sm border border-zinc-100">
              <div className="flex items-center gap-3 mb-2">
                <div className="w-10 h-10 rounded-2xl bg-red-50 text-[#C4161C] flex items-center justify-center">
                  <Lock className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base font-extrabold text-zinc-900">
                    Phiếu lương bảo mật PIN
                  </h2>
                  <p className="text-xs text-zinc-500">
                    Chỉ hiển thị phiếu lương đã được Admin phát hành
                  </p>
                </div>
              </div>
              <div className="mt-3 p-3 rounded-2xl bg-[#FFFDF5] border border-amber-200/70 text-xs text-zinc-600 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-[#C4161C] shrink-0 mt-0.5" />
                <span>
                  Bấm vào từng tháng để nhập <strong>mã PIN 4 số</strong> của bạn, xem chi tiết
                  phiếu lương MOTLAB VIETNAM và ký tên xác nhận đúng lương.
                </span>
              </div>
            </div>

            {publishedPayslips.length === 0 ? (
              <div className="rounded-3xl bg-white p-8 text-center border border-zinc-100 space-y-2">
                <FileText className="w-10 h-10 text-zinc-300 mx-auto" />
                <p className="text-sm font-bold text-zinc-700">Chưa có phiếu lương nào được phát</p>
                <p className="text-xs text-zinc-500">
                  Khi Admin hoàn tất tính lương và bấm Phát phiếu lương, phiếu lương của bạn sẽ hiển
                  thị ngay tại đây.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {publishedPayslips.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setPinError(null);
                      setPinTargetMonth(p.month);
                    }}
                    className="w-full p-4 rounded-3xl bg-white border border-zinc-100 shadow-sm hover:border-red-200 active:scale-[0.99] transition-all flex items-center justify-between gap-3 text-left"
                  >
                    <div className="flex items-center gap-3.5">
                      <div className="w-12 h-12 rounded-2xl bg-red-50 text-[#C4161C] flex items-center justify-center shrink-0">
                        <FileText className="w-6 h-6" />
                      </div>
                      <div>
                        <p className="text-sm font-extrabold text-zinc-900">
                          Phiếu lương {formatMonthLabel(p.month)}
                        </p>
                        <p className="text-[11px] text-zinc-500 mt-0.5">
                          Phát hành: {formatDateVN(p.publishedAt)}
                        </p>
                        <div className="mt-1">
                          {p.confirmedByEmployee ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-600">
                              <CheckCircle2 className="w-3.5 h-3.5" /> Đã ký xác nhận
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-600">
                              <Sparkles className="w-3.5 h-3.5" /> Chờ bạn kiểm tra & ký tên
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 text-xs font-bold text-[#C4161C]">
                      <Lock className="w-3.5 h-3.5" />
                      <ChevronRight className="w-4 h-4" />
                    </div>
                  </button>
                ))}
              </div>
            )}
          </section>
        )}

        {tab === 'PROFILE' && (
          <div className="space-y-4">
            <section className="rounded-3xl bg-white p-5 shadow-sm border border-zinc-100 flex items-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-[#C4161C] text-white font-extrabold text-xl flex items-center justify-center shrink-0">
                {user.fullName.charAt(0).toUpperCase()}
              </div>
              <div>
                <h2 className="text-base font-extrabold text-zinc-900">{user.fullName}</h2>
                <p className="text-xs text-zinc-500">
                  {user.position} • Mã: <strong>{user.code}</strong>
                </p>
                <p className="text-xs font-semibold text-zinc-700 mt-0.5">SĐT: {user.phone}</p>
              </div>
            </section>

            {/* Change PIN Card */}
            <section className="rounded-3xl bg-white p-5 shadow-sm border border-zinc-100 space-y-3">
              <h3 className="text-sm font-extrabold text-zinc-900 flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-[#C4161C]" />
                Đổi mã PIN 4 số
              </h3>
              <form onSubmit={handleProfileChangePin} className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={4}
                    value={oldPin}
                    onChange={(e) => setOldPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                    placeholder="PIN hiện tại"
                    className="px-3.5 py-3 rounded-2xl border border-zinc-200 text-center font-bold tracking-widest text-sm outline-none focus:border-[#C4161C]"
                    required
                  />
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={4}
                    value={newPin}
                    onChange={(e) => setNewPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                    placeholder="PIN mới (4 số)"
                    className="px-3.5 py-3 rounded-2xl border border-zinc-200 text-center font-bold tracking-widest text-sm outline-none focus:border-[#C4161C]"
                    required
                  />
                </div>
                {pinChangeMsg && (
                  <p
                    className={`text-xs font-semibold rounded-xl px-3 py-2 ${
                      pinChangeMsg.type === 'ok'
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'bg-red-50 text-red-600'
                    }`}
                  >
                    {pinChangeMsg.text}
                  </p>
                )}
                <button
                  type="submit"
                  className="w-full py-3 rounded-2xl bg-zinc-900 text-white font-bold text-xs active:scale-[0.99]"
                >
                  Cập nhật mã PIN
                </button>
              </form>
            </section>

            <button
              type="button"
              onClick={() => setShowReplayGuide(true)}
              className="w-full p-4 rounded-2xl bg-white border border-zinc-100 shadow-sm flex items-center justify-between text-sm font-bold text-zinc-800 active:scale-[0.99]"
            >
              <span className="flex items-center gap-2.5">
                <BookOpen className="w-5 h-5 text-[#C4161C]" />
                Xem lại hướng dẫn sử dụng app
              </span>
              <ChevronRight className="w-4 h-4 text-zinc-400" />
            </button>

            <div className="rounded-2xl bg-[#FFFDF5] border border-red-100 p-4 text-xs text-zinc-600 space-y-1">
              <p className="font-extrabold text-[#C4161C]">{company.name}</p>
              <p>{company.address}</p>
              <p>
                Giám Đốc: <strong>{company.representative}</strong> • SĐT: {company.phone}
              </p>
              <p>Email: {company.email}</p>
            </div>

            <button
              type="button"
              onClick={onLogout}
              className="w-full py-3.5 rounded-2xl bg-red-50 text-[#C4161C] font-bold text-sm flex items-center justify-center gap-2 active:scale-[0.98]"
            >
              <LogOut className="w-4 h-4" />
              Đăng xuất tài khoản
            </button>
          </div>
        )}
      </main>

      {/* Mobile Bottom Navigation */}
      <nav className="fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-md border-t border-zinc-200/80 pb-safe">
        <div className="max-w-lg mx-auto grid grid-cols-4 px-2 pt-1.5">
          {[
            { id: 'HOME', label: 'Trang chủ', icon: Home },
            { id: 'OVERTIME', label: 'Tăng ca', icon: Zap },
            { id: 'PAYSLIP', label: 'Phiếu lương', icon: FileText },
            { id: 'PROFILE', label: 'Cá nhân', icon: User },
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
                <div
                  className={`p-1.5 rounded-xl transition-all ${
                    active ? 'bg-red-50 scale-105' : ''
                  }`}
                >
                  <Icon className="w-5 h-5" />
                </div>
                <span className={`text-[11px] mt-0.5 ${active ? 'font-extrabold' : 'font-medium'}`}>
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* 1. Mandatory PIN change on first login (default 0000 or reset PIN) */}
      {user.mustChangePin && (
        <ForceChangePinModal
          employeeName={user.fullName}
          onSuccess={(updated) => {
            setUser(updated);
            showToast('Đổi mã PIN thành công!');
          }}
        />
      )}

      {/* 2. Mandatory Onboarding Tutorial (cannot close!) on first login */}
      {!user.mustChangePin && !user.hasCompletedOnboarding && (
        <OnboardingModal
          employeeName={user.fullName}
          mandatory={true}
          onComplete={handleCompleteOnboarding}
        />
      )}

      {/* Optional Replay Guide from Profile */}
      {showReplayGuide && (
        <OnboardingModal
          employeeName={user.fullName}
          mandatory={false}
          onComplete={async () => setShowReplayGuide(false)}
          onCloseOptional={() => setShowReplayGuide(false)}
        />
      )}

      {/* PIN Keypad to unlock Payslip */}
      <PinPadModal
        open={Boolean(pinTargetMonth)}
        title={`Mở Phiếu lương ${pinTargetMonth ? formatMonthLabel(pinTargetMonth) : ''}`}
        subtitle="Nhập đúng mã PIN 4 số cá nhân để xem thông tin lương"
        error={pinError}
        loading={pinLoading}
        onClose={() => setPinTargetMonth(null)}
        onSubmit={handleUnlockPayslip}
      />

      {/* Full Official MOTLAB VIETNAM Payslip Modal */}
      {unlockedPayslip && (
        <PayslipView
          payslip={unlockedPayslip}
          company={company}
          mode="employee"
          onClose={() => {
            setUnlockedPayslip(null);
            setUnlockedPin(null);
          }}
          onConfirmSignature={handleConfirmSignature}
        />
      )}
    </div>
  );
};
