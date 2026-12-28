import React, { useState } from 'react';
import {
  CheckCircle2,
  Printer,
  X,
  Phone,
  Mail,
  MapPin,
  Award,
  Clock,
  Sparkles,
} from 'lucide-react';
import { CompanyInfo, PayrollSummary } from '../types';
import { formatDateVN, formatMonthLabel, formatVND } from '../lib/api';
import { SignaturePad } from './SignaturePad';

interface PayslipViewProps {
  payslip: PayrollSummary;
  company: CompanyInfo;
  mode: 'employee' | 'admin';
  onClose: () => void;
  onConfirmSignature?: (signatureDataUrl: string) => Promise<void>;
}

export const PayslipView: React.FC<PayslipViewProps> = ({
  payslip,
  company,
  mode,
  onClose,
  onConfirmSignature,
}) => {
  const [signatureData, setSignatureData] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleConfirm = async () => {
    if (!onConfirmSignature) return;
    if (!signatureData) {
      setError('Vui lòng ký tên vào khung trước khi xác nhận.');
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      await onConfirmSignature(signatureData);
    } catch (err: any) {
      setError(err.message || 'Không thể lưu chữ ký.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm overflow-y-auto p-2 sm:p-6 flex items-start justify-center">
      <div className="w-full max-w-2xl bg-white rounded-3xl shadow-2xl overflow-hidden my-2 sm:my-4 print-only-card">
        {/* Top Action Bar */}
        <div className="no-print flex items-center justify-between px-4 sm:px-6 py-3.5 bg-zinc-900 text-white">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-red-400">
              Phiếu lương điện tử
            </span>
            <span className="text-xs text-zinc-400">• {formatMonthLabel(payslip.month)}</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold flex items-center gap-1.5"
            >
              <Printer className="w-3.5 h-3.5" />
              In / PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center"
              aria-label="Đóng"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Official Company Header */}
        <div className="p-5 sm:p-7 bg-gradient-to-b from-[#FFFDF5] to-white border-b border-red-100">
          <div className="flex items-start gap-4">
            <img
              src={company.logoUrl}
              alt={company.brandName}
              className="w-16 h-16 sm:w-20 sm:h-20 rounded-full object-cover border-2 border-[#C4161C] shadow-md shrink-0 bg-white"
            />
            <div className="min-w-0 flex-1">
              <h2 className="text-base sm:text-lg font-extrabold text-[#C4161C] tracking-tight leading-snug">
                {company.name}
              </h2>
              <div className="mt-1.5 space-y-1 text-xs text-zinc-600">
                <p className="flex items-start gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-[#C4161C] shrink-0 mt-0.5" />
                  <span>{company.address}</span>
                </p>
                <div className="flex flex-wrap gap-x-4 gap-y-1">
                  <span className="flex items-center gap-1">
                    <Phone className="w-3.5 h-3.5 text-[#C4161C]" />
                    {company.phone}
                  </span>
                  <span className="flex items-center gap-1">
                    <Mail className="w-3.5 h-3.5 text-[#C4161C]" />
                    {company.email}
                  </span>
                </div>
                <p className="text-[11px] text-zinc-500">
                  Đại diện: <strong className="text-zinc-800">{company.representative}</strong> —{' '}
                  {company.title}
                </p>
              </div>
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-dashed border-red-200 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-lg sm:text-xl font-extrabold text-zinc-900">
                PHIẾU LƯƠNG NHÂN VIÊN
              </h3>
              <p className="text-xs text-zinc-500">
                Kỳ lương: <strong className="text-zinc-800">{formatMonthLabel(payslip.month)}</strong>
                {payslip.publishedAt && ` • Phát hành ngày ${formatDateVN(payslip.publishedAt)}`}
              </p>
            </div>
            {payslip.confirmedByEmployee ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-bold">
                <CheckCircle2 className="w-4 h-4" />
                Đã ký xác nhận đúng lương
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-amber-50 border border-amber-200 text-amber-700 text-xs font-bold">
                Chờ nhân viên xác nhận
              </span>
            )}
          </div>
        </div>

        {/* Employee Info & Salary Breakdown */}
        <div className="p-5 sm:p-7 space-y-5">
          {/* Employee Box */}
          <div className="grid grid-cols-2 gap-3 p-4 rounded-2xl bg-zinc-50 border border-zinc-100 text-xs">
            <div>
              <p className="text-zinc-400">Họ và tên</p>
              <p className="font-bold text-zinc-900 text-sm mt-0.5">{payslip.employeeName}</p>
            </div>
            <div>
              <p className="text-zinc-400">Mã nhân viên</p>
              <p className="font-bold text-zinc-900 text-sm mt-0.5">{payslip.employeeCode}</p>
            </div>
            <div>
              <p className="text-zinc-400">Chức vụ</p>
              <p className="font-semibold text-zinc-800 mt-0.5">{payslip.employeePosition}</p>
            </div>
            <div>
              <p className="text-zinc-400">Số điện thoại</p>
              <p className="font-semibold text-zinc-800 mt-0.5">{payslip.employeePhone}</p>
            </div>
          </div>

          {/* Salary Table */}
          <div className="rounded-2xl border border-zinc-200 overflow-hidden">
            <div className="bg-zinc-50 px-4 py-2.5 text-xs font-bold text-zinc-600 uppercase tracking-wider flex justify-between border-b border-zinc-200">
              <span>Khoản mục thu nhập</span>
              <span>Thành tiền</span>
            </div>

            <div className="divide-y divide-zinc-100 text-sm">
              <div className="px-4 py-3.5 flex items-center justify-between gap-3">
                <div>
                  <p className="font-semibold text-zinc-900 flex items-center gap-1.5">
                    <Clock className="w-4 h-4 text-zinc-400" />
                    Lương ca làm việc tiêu chuẩn
                  </p>
                  <p className="text-xs text-zinc-500 mt-0.5">
                    {payslip.regularShifts} ca × 6 tiếng = {payslip.regularHours} giờ ×{' '}
                    {formatVND(payslip.regularRate)}/giờ
                  </p>
                </div>
                <span className="font-bold text-zinc-900 whitespace-nowrap">
                  {formatVND(payslip.regularPay)}
                </span>
              </div>

              <div className="px-4 py-3.5 flex items-center justify-between gap-3">
                <div>
                  <p className="font-semibold text-zinc-900 flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-amber-500" />
                    Lương tăng ca (OT đã duyệt)
                  </p>
                  <p className="text-xs text-zinc-500 mt-0.5">
                    {payslip.overtimeHours} giờ × {formatVND(payslip.overtimeRate)}/giờ
                  </p>
                </div>
                <span className="font-bold text-zinc-900 whitespace-nowrap">
                  {formatVND(payslip.overtimePay)}
                </span>
              </div>

              <div className="px-4 py-3.5 flex items-center justify-between gap-3 bg-amber-50/40">
                <div>
                  <p className="font-semibold text-zinc-900 flex items-center gap-1.5">
                    <Award className="w-4 h-4 text-[#C4161C]" />
                    Thưởng chuyên cần (Tổng {payslip.totalHours} giờ)
                  </p>
                  <p className="text-xs text-zinc-500 mt-0.5">{payslip.bonusLabel}</p>
                </div>
                <span
                  className={`font-bold whitespace-nowrap ${
                    payslip.bonusAmount > 0 ? 'text-emerald-600' : 'text-zinc-400'
                  }`}
                >
                  +{formatVND(payslip.bonusAmount)}
                </span>
              </div>

              {payslip.adjustmentAmount !== 0 && (
                <div className="px-4 py-3.5 flex items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold text-zinc-900">Phụ cấp / Điều chỉnh khác</p>
                    {payslip.adjustmentNote && (
                      <p className="text-xs text-zinc-500 mt-0.5">{payslip.adjustmentNote}</p>
                    )}
                  </div>
                  <span className="font-bold text-zinc-900 whitespace-nowrap">
                    {payslip.adjustmentAmount > 0 ? '+' : ''}
                    {formatVND(payslip.adjustmentAmount)}
                  </span>
                </div>
              )}
            </div>

            <div className="bg-[#C4161C] text-white px-4 py-4 flex items-center justify-between">
              <div>
                <p className="text-xs uppercase tracking-wider text-red-100 font-semibold">
                  Tổng thực lãnh
                </p>
                <p className="text-[11px] text-red-100/80">
                  Tổng giờ công: {payslip.totalHours} giờ
                </p>
              </div>
              <span className="text-xl sm:text-2xl font-extrabold tracking-tight">
                {formatVND(payslip.totalSalary)}
              </span>
            </div>
          </div>

          {/* Signatures Section */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            {/* Director Signature */}
            <div className="rounded-2xl border border-zinc-200 p-4 text-center bg-[#FFFDF9]">
              <p className="text-xs font-bold uppercase text-zinc-500">Đại diện Công ty</p>
              <p className="text-[11px] text-zinc-400">{company.title}</p>
              <div className="my-3 py-2 px-3 inline-block rounded-xl border-2 border-[#C4161C]/70 text-[#C4161C] -rotate-2">
                <p className="text-[10px] font-bold uppercase tracking-widest">
                  {company.name}
                </p>
                <p className="text-xs font-extrabold mt-0.5">ĐÃ DUYỆT CHI LƯƠNG</p>
              </div>
              <p className="text-sm font-extrabold text-zinc-900">{company.representative}</p>
            </div>

            {/* Employee Signature */}
            <div className="rounded-2xl border border-zinc-200 p-4 text-center bg-zinc-50/60 flex flex-col justify-between">
              <div>
                <p className="text-xs font-bold uppercase text-zinc-500">Xác nhận của Nhân viên</p>
                <p className="text-[11px] text-zinc-400">
                  {payslip.confirmedByEmployee
                    ? `Đã ký ngày ${formatDateVN(payslip.confirmedAt)}`
                    : 'Chưa ký xác nhận'}
                </p>
              </div>

              {payslip.confirmedByEmployee && payslip.employeeSignature ? (
                <div className="my-2 flex flex-col items-center">
                  <img
                    src={payslip.employeeSignature}
                    alt="Chữ ký nhân viên"
                    className="h-20 object-contain"
                  />
                  <span className="text-[11px] font-bold text-emerald-600 mt-1">
                    ✓ Xác nhận đúng lương
                  </span>
                </div>
              ) : (
                <div className="my-4 text-xs text-zinc-400 italic">
                  Chữ ký sẽ hiển thị tại đây sau khi xác nhận
                </div>
              )}

              <p className="text-sm font-bold text-zinc-900">{payslip.employeeName}</p>
            </div>
          </div>

          {/* Interactive Signing Box for Employee (if not confirmed yet) */}
          {mode === 'employee' && !payslip.confirmedByEmployee && onConfirmSignature && (
            <div className="no-print rounded-2xl border-2 border-red-100 bg-red-50/40 p-4 space-y-3">
              <div className="text-xs text-zinc-700">
                <strong className="text-[#C4161C]">Xác nhận đúng lương:</strong> Vui lòng kiểm tra
                kỹ số ca, giờ tăng ca và thưởng chuyên cần ở trên. Nếu chính xác, hãy ký tên và bấm
                xác nhận bên dưới.
              </div>
              <SignaturePad onChange={setSignatureData} />
              {error && (
                <p className="text-xs font-semibold text-red-600 bg-red-50 rounded-xl px-3 py-2">
                  {error}
                </p>
              )}
              <button
                type="button"
                disabled={submitting}
                onClick={handleConfirm}
                className="w-full py-3.5 rounded-2xl bg-[#C4161C] hover:bg-[#a61217] active:scale-[0.99] text-white font-bold text-sm shadow-lg shadow-red-200 disabled:opacity-50 transition-all"
              >
                {submitting ? 'Đang lưu chữ ký...' : 'Xác nhận đúng lương & Lưu chữ ký'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
