import React, { useState } from 'react';
import { KeyRound, ShieldAlert } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { EmployeeUser } from '../types';

interface ForceChangePinModalProps {
  employeeName: string;
  onSuccess: (updatedUser: EmployeeUser) => void;
}

export const ForceChangePinModal: React.FC<ForceChangePinModalProps> = ({
  employeeName,
  onSuccess,
}) => {
  const [currentPin, setCurrentPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!/^\d{4}$/.test(currentPin)) {
      return setError('Vui lòng nhập mã PIN hiện tại (4 chữ số).');
    }
    if (!/^\d{4}$/.test(newPin)) {
      return setError('Mã PIN mới phải gồm đúng 4 chữ số.');
    }
    if (newPin === '0000') {
      return setError('Không được dùng lại mã PIN mặc định 0000.');
    }
    if (newPin !== confirmPin) {
      return setError('Xác nhận mã PIN mới không khớp.');
    }

    setLoading(true);
    try {
      const res = await apiRequest<{ ok: boolean; user: EmployeeUser }>(
        '/api/employee/change-pin',
        {
          method: 'POST',
          body: JSON.stringify({ currentPin, newPin }),
        }
      );
      onSuccess(res.user);
    } catch (err: any) {
      setError(err.message || 'Không thể đổi mã PIN.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-zinc-950/80 backdrop-blur-md flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl overflow-hidden">
        <div className="bg-gradient-to-r from-[#C4161C] to-rose-600 p-6 text-white">
          <div className="w-12 h-12 rounded-2xl bg-white/20 flex items-center justify-center mb-3">
            <KeyRound className="w-6 h-6" />
          </div>
          <h2 className="text-xl font-extrabold">Đổi mã PIN bảo mật</h2>
          <p className="text-xs text-red-100 mt-1">
            Xin chào <strong>{employeeName}</strong>, bạn cần đổi mã PIN 4 số mới để bảo vệ tài
            khoản và phiếu lương của mình.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="flex items-start gap-2.5 p-3 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-800">
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
            <span>
              Nhập mã PIN bạn vừa dùng để đăng nhập (mặc định <strong>0000</strong> hoặc mã PIN mới
              do Admin cấp), sau đó đặt mã PIN riêng gồm 4 chữ số.
            </span>
          </div>

          <div>
            <label className="block text-xs font-bold text-zinc-700 mb-1.5">
              Mã PIN hiện tại (4 số)
            </label>
            <input
              type="password"
              inputMode="numeric"
              maxLength={4}
              value={currentPin}
              onChange={(e) => setCurrentPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
              placeholder="••••"
              className="w-full px-4 py-3.5 rounded-2xl border border-zinc-200 focus:border-[#C4161C] focus:ring-2 focus:ring-red-100 outline-none text-center text-xl tracking-[0.6em] font-bold"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-zinc-700 mb-1.5">
              Mã PIN mới (4 số, khác 0000)
            </label>
            <input
              type="password"
              inputMode="numeric"
              maxLength={4}
              value={newPin}
              onChange={(e) => setNewPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
              placeholder="••••"
              className="w-full px-4 py-3.5 rounded-2xl border border-zinc-200 focus:border-[#C4161C] focus:ring-2 focus:ring-red-100 outline-none text-center text-xl tracking-[0.6em] font-bold"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-zinc-700 mb-1.5">
              Nhập lại mã PIN mới
            </label>
            <input
              type="password"
              inputMode="numeric"
              maxLength={4}
              value={confirmPin}
              onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
              placeholder="••••"
              className="w-full px-4 py-3.5 rounded-2xl border border-zinc-200 focus:border-[#C4161C] focus:ring-2 focus:ring-red-100 outline-none text-center text-xl tracking-[0.6em] font-bold"
              required
            />
          </div>

          {error && (
            <p className="text-xs font-semibold text-red-600 bg-red-50 rounded-xl px-3.5 py-2.5">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3.5 rounded-2xl bg-[#C4161C] hover:bg-[#a61217] text-white font-bold text-sm shadow-lg shadow-red-200 active:scale-[0.99] transition-all disabled:opacity-50"
          >
            {loading ? 'Đang cập nhật...' : 'Lưu mã PIN mới & Tiếp tục'}
          </button>
        </form>
      </div>
    </div>
  );
};
