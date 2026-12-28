import React, { useState, useEffect } from 'react';
import { Lock, Delete, X, ShieldCheck } from 'lucide-react';

interface PinPadModalProps {
  open: boolean;
  title?: string;
  subtitle?: string;
  error?: string | null;
  loading?: boolean;
  onClose: () => void;
  onSubmit: (pin: string) => void;
}

export const PinPadModal: React.FC<PinPadModalProps> = ({
  open,
  title = 'Nhập mã PIN bảo mật',
  subtitle = 'Nhập mã PIN 4 số của bạn để mở khóa phiếu lương',
  error,
  loading = false,
  onClose,
  onSubmit,
}) => {
  const [pin, setPin] = useState('');
  const [shake, setShake] = useState(false);

  useEffect(() => {
    if (!open) {
      setPin('');
    }
  }, [open]);

  useEffect(() => {
    if (error) {
      setShake(true);
      setPin('');
      const t = setTimeout(() => setShake(false), 400);
      return () => clearTimeout(t);
    }
  }, [error]);

  if (!open) return null;

  const handleDigit = (d: string) => {
    if (loading || pin.length >= 4) return;
    const next = pin + d;
    setPin(next);
    if (next.length === 4) {
      setTimeout(() => onSubmit(next), 120);
    }
  };

  const handleBackspace = () => {
    if (loading) return;
    setPin((prev) => prev.slice(0, -1));
  };

  const digits = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm p-0 sm:p-4">
      <div className="w-full max-w-sm rounded-t-3xl sm:rounded-3xl bg-white shadow-2xl overflow-hidden pb-safe">
        <div className="flex items-center justify-between px-5 pt-5 pb-2">
          <div className="flex items-center gap-2 text-[#C4161C]">
            <ShieldCheck className="w-5 h-5" />
            <span className="text-xs font-bold uppercase tracking-wider">Bảo mật 2 lớp</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-zinc-100 flex items-center justify-center text-zinc-500 active:scale-95"
            aria-label="Đóng"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-6 pt-2 pb-4 text-center">
          <div className="w-12 h-12 mx-auto mb-3 rounded-2xl bg-red-50 text-[#C4161C] flex items-center justify-center">
            <Lock className="w-6 h-6" />
          </div>
          <h3 className="text-lg font-bold text-zinc-900">{title}</h3>
          <p className="text-xs text-zinc-500 mt-1">{subtitle}</p>

          <div className={`flex justify-center gap-4 my-6 ${shake ? 'animate-shake' : ''}`}>
            {[0, 1, 2, 3].map((idx) => (
              <div
                key={idx}
                className={`w-4 h-4 rounded-full transition-all duration-150 ${
                  idx < pin.length
                    ? 'bg-[#C4161C] scale-110 shadow-sm shadow-red-300'
                    : 'bg-zinc-200'
                }`}
              />
            ))}
          </div>

          {error && (
            <p className="text-xs font-medium text-red-600 bg-red-50 rounded-xl py-2 px-3 mb-3">
              {error}
            </p>
          )}
          {loading && (
            <p className="text-xs font-medium text-zinc-500 mb-3">Đang xác thực mã PIN...</p>
          )}
        </div>

        <div className="grid grid-cols-3 gap-3 px-8 pb-6">
          {digits.map((d) => (
            <button
              key={d}
              type="button"
              disabled={loading}
              onClick={() => handleDigit(d)}
              className="h-14 rounded-2xl bg-zinc-50 hover:bg-zinc-100 active:bg-red-50 active:text-[#C4161C] active:scale-95 text-xl font-bold text-zinc-900 transition-all border border-zinc-100"
            >
              {d}
            </button>
          ))}
          <button
            type="button"
            disabled={loading}
            onClick={() => setPin('')}
            className="h-14 rounded-2xl text-xs font-semibold text-zinc-500 active:scale-95"
          >
            Xóa hết
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={() => handleDigit('0')}
            className="h-14 rounded-2xl bg-zinc-50 hover:bg-zinc-100 active:bg-red-50 active:text-[#C4161C] active:scale-95 text-xl font-bold text-zinc-900 transition-all border border-zinc-100"
          >
            0
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={handleBackspace}
            className="h-14 rounded-2xl flex items-center justify-center text-zinc-600 hover:bg-zinc-100 active:scale-95"
            aria-label="Xóa số"
          >
            <Delete className="w-6 h-6" />
          </button>
        </div>
      </div>
    </div>
  );
};
