import React, { useState, useEffect } from 'react';
import {
  Clock,
  Zap,
  Award,
  ShieldCheck,
  ChevronRight,
  ChevronLeft,
  CheckCircle2,
  BookOpen,
} from 'lucide-react';

interface OnboardingModalProps {
  employeeName: string;
  mandatory: boolean;
  onComplete: () => Promise<void>;
  onCloseOptional?: () => void;
}

const STEPS = [
  {
    icon: Clock,
    badge: 'Bước 1 / 4 • Điểm danh ca làm',
    title: 'Check-in 1 chạm — Tự động Check-out sau 6 tiếng',
    color: 'from-[#C4161C] to-rose-600',
    points: [
      'Khi đến cửa hàng bắt đầu ca làm việc, bấm nút "Điểm danh (Check-in)" ngay trên Trang chủ.',
      '1 ca tiêu chuẩn = 6 tiếng × 30.000đ/giờ = 180.000đ/ca.',
      'Hệ thống tự động đếm ngược và tự động kết thúc ca (Auto Check-out) sau đúng 6 tiếng — bạn không lo quên chấm công ra về!',
    ],
  },
  {
    icon: Zap,
    badge: 'Bước 2 / 4 • Tăng ca (OT)',
    title: 'Tạo phiếu tăng ca 1–8 tiếng — Tự duyệt sau 60 giây',
    color: 'from-amber-500 to-orange-600',
    points: [
      'Những giờ làm thêm sau ca chính được tính đơn giá tăng ca 35.000đ/giờ.',
      'Vào mục "Tăng ca", chọn số giờ muốn tăng ca (từ 1 đến 8 tiếng) và bấm gửi Admin.',
      'Hệ thống sẽ tự động duyệt phiếu tăng ca trong vòng 60 giây và cộng ngay vào công tạm tính!',
    ],
  },
  {
    icon: Award,
    badge: 'Bước 3 / 4 • Công tạm tính & Thưởng',
    title: 'Thưởng chuyên cần 1 triệu & 2 triệu mỗi tháng',
    color: 'from-emerald-600 to-teal-600',
    points: [
      'Màn hình Trang chủ luôn cập nhật Công tạm tính = Lương ca chính + Lương tăng ca đã duyệt.',
      'Đạt đủ 180 giờ/tháng (tương đương 6h/ngày × 30 ngày) → Thưởng thêm +1.000.000 VNĐ.',
      'Đạt từ 220 giờ/tháng trở lên → Thưởng thêm +2.000.000 VNĐ.',
    ],
  },
  {
    icon: ShieldCheck,
    badge: 'Bước 4 / 4 • Phiếu lương bảo mật',
    title: 'Mở phiếu lương bằng mã PIN & Ký xác nhận',
    color: 'from-indigo-600 to-blue-700',
    points: [
      'Phiếu lương chính thức từ CÔNG TY TNHH MOTLAB VIETNAM sẽ hiển thị ngay khi Admin phát hành.',
      'Để bảo mật thu nhập cá nhân, bạn phải nhập đúng mã PIN 4 số của mình mỗi khi mở xem phiếu lương.',
      'Sau khi kiểm tra đúng lương, hãy ký tên điện tử trực tiếp trên màn hình để xác nhận hoàn tất!',
    ],
  },
];

export const OnboardingModal: React.FC<OnboardingModalProps> = ({
  employeeName,
  mandatory,
  onComplete,
  onCloseOptional,
}) => {
  const [stepIndex, setStepIndex] = useState(0);
  const [saving, setSaving] = useState(false);

  // Strictly block ESC key when mandatory
  useEffect(() => {
    if (!mandatory) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [mandatory]);

  const current = STEPS[stepIndex];
  const Icon = current.icon;
  const isLast = stepIndex === STEPS.length - 1;

  const handleFinish = async () => {
    setSaving(true);
    try {
      await onComplete();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-zinc-950/85 backdrop-blur-md flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header Banner */}
        <div className={`bg-gradient-to-br ${current.color} text-white p-6 relative`}>
          <div className="flex items-center justify-between mb-4">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider bg-white/20 backdrop-blur-sm px-3 py-1 rounded-full">
              <BookOpen className="w-3.5 h-3.5" />
              {current.badge}
            </span>
            {!mandatory && onCloseOptional && (
              <button
                type="button"
                onClick={onCloseOptional}
                className="text-xs font-semibold bg-white/20 hover:bg-white/30 px-2.5 py-1 rounded-lg"
              >
                Đóng
              </button>
            )}
          </div>

          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-white/20 backdrop-blur-sm flex items-center justify-center shrink-0">
              <Icon className="w-8 h-8 text-white" />
            </div>
            <div>
              {stepIndex === 0 && (
                <p className="text-xs text-white/85 font-medium mb-0.5">
                  Chào mừng {employeeName} đến với Bối Store!
                </p>
              )}
              <h2 className="text-lg font-extrabold leading-snug">{current.title}</h2>
            </div>
          </div>

          {/* Progress bar */}
          <div className="flex gap-1.5 mt-5">
            {STEPS.map((_, i) => (
              <div
                key={i}
                className={`h-1.5 flex-1 rounded-full transition-all ${
                  i <= stepIndex ? 'bg-white' : 'bg-white/30'
                }`}
              />
            ))}
          </div>
        </div>

        {/* Body */}
        <div className="p-6 space-y-3.5 overflow-y-auto flex-1">
          {mandatory && (
            <div className="text-[11px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
              Hướng dẫn bắt buộc cho lần đăng nhập đầu tiên — vui lòng đọc qua cả 4 bước để mở khóa ứng dụng.
            </div>
          )}

          <div className="space-y-3">
            {current.points.map((pt, idx) => (
              <div
                key={idx}
                className="flex items-start gap-3 p-3.5 rounded-2xl bg-zinc-50 border border-zinc-100"
              >
                <div className="w-6 h-6 rounded-full bg-red-100 text-[#C4161C] text-xs font-extrabold flex items-center justify-center shrink-0 mt-0.5">
                  {idx + 1}
                </div>
                <p className="text-sm text-zinc-700 leading-relaxed">{pt}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Footer Controls */}
        <div className="p-5 pt-3 border-t border-zinc-100 flex items-center justify-between gap-3 bg-white">
          <button
            type="button"
            disabled={stepIndex === 0}
            onClick={() => setStepIndex((s) => Math.max(0, s - 1))}
            className="px-4 py-3 rounded-2xl border border-zinc-200 text-zinc-600 font-semibold text-sm flex items-center gap-1 disabled:opacity-30 active:scale-95"
          >
            <ChevronLeft className="w-4 h-4" />
            Quay lại
          </button>

          {!isLast ? (
            <button
              type="button"
              onClick={() => setStepIndex((s) => s + 1)}
              className="flex-1 py-3 px-5 rounded-2xl bg-[#C4161C] hover:bg-[#a61217] text-white font-bold text-sm flex items-center justify-center gap-1.5 shadow-lg shadow-red-200 active:scale-95 transition-all"
            >
              Tiếp theo
              <ChevronRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              disabled={saving}
              onClick={handleFinish}
              className="flex-1 py-3 px-5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm flex items-center justify-center gap-1.5 shadow-lg shadow-emerald-200 active:scale-95 transition-all disabled:opacity-50"
            >
              <CheckCircle2 className="w-4 h-4" />
              {saving ? 'Đang hoàn tất...' : 'Tôi đã hiểu & Bắt đầu'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
