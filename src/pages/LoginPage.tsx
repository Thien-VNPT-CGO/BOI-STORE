import React, { useState } from 'react';
import {
  Phone,
  Lock,
  UserCog,
  Users,
  RefreshCw,
  X,
  Sparkles,
} from 'lucide-react';
import { apiRequest, setToken } from '../lib/api';
import { AdminUser, BootstrapData, EmployeeUser } from '../types';

interface LoginPageProps {
  bootstrap: BootstrapData;
  onLoginSuccess: (payload: {
    role: 'ADMIN' | 'EMPLOYEE';
    user: AdminUser | EmployeeUser;
  }) => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({ bootstrap, onLoginSuccess }) => {
  const [tab, setTab] = useState<'EMPLOYEE' | 'ADMIN'>('EMPLOYEE');

  // Employee login state
  const [phone, setPhone] = useState('');
  const [pin, setPin] = useState('');

  // Admin login state
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');

  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Reset PIN modal
  const [showResetModal, setShowResetModal] = useState(false);
  const [resetPhone, setResetPhone] = useState('');
  const [resetMessage, setResetMessage] = useState<string | null>(null);
  const [resetError, setResetError] = useState<string | null>(null);
  const [resetLoading, setResetLoading] = useState(false);

  const handleEmployeeLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await apiRequest<{
        token: string;
        role: 'EMPLOYEE';
        user: EmployeeUser;
      }>('/api/auth/employee/login', {
        method: 'POST',
        body: JSON.stringify({ phone, pin }),
      });
      setToken(res.token);
      onLoginSuccess({ role: 'EMPLOYEE', user: res.user });
    } catch (err: any) {
      setError(err.message || 'Đăng nhập thất bại.');
    } finally {
      setLoading(false);
    }
  };

  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await apiRequest<{
        token: string;
        role: 'ADMIN';
        user: AdminUser;
      }>('/api/auth/admin/login', {
        method: 'POST',
        body: JSON.stringify({ username, password }),
      });
      setToken(res.token);
      onLoginSuccess({ role: 'ADMIN', user: res.user });
    } catch (err: any) {
      setError(err.message || 'Đăng nhập Admin thất bại.');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPin = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetError(null);
    setResetMessage(null);
    setResetLoading(true);
    try {
      const res = await apiRequest<{ ok: boolean; message: string }>(
        '/api/auth/employee/reset-pin',
        {
          method: 'POST',
          body: JSON.stringify({ phone: resetPhone }),
        }
      );
      setResetMessage(res.message);
    } catch (err: any) {
      setResetError(err.message || 'Không thể reset mã PIN.');
    } finally {
      setResetLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#FFFDF5] via-[#FAF6EE] to-[#F4EFE6] flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md space-y-5">
        {/* Brand Header */}
        <div className="text-center space-y-2.5">
          <div className="relative inline-block">
            <img
              src={bootstrap.company.logoUrl}
              alt={bootstrap.company.brandName}
              className="w-24 h-24 rounded-full object-cover mx-auto border-4 border-white shadow-xl ring-2 ring-[#C4161C]/20"
            />
            <span className="absolute -bottom-1 -right-1 w-8 h-8 rounded-full bg-[#C4161C] text-white flex items-center justify-center shadow-md">
              <Sparkles className="w-4 h-4" />
            </span>
          </div>
          <div>
            <h1 className="text-2xl font-extrabold text-zinc-900 tracking-tight">
              {bootstrap.company.brandName} HR
            </h1>
            <p className="text-xs font-semibold text-[#C4161C] uppercase tracking-wider mt-0.5">
              {bootstrap.company.name}
            </p>
            <p className="text-xs text-zinc-500 mt-0.5">
              Chấm công làm ca • Tăng ca tự duyệt • Tính lương minh bạch
            </p>
          </div>
        </div>

        {/* Main Card */}
        <div className="bg-white rounded-3xl shadow-xl shadow-red-950/5 border border-red-100/70 overflow-hidden">
          {/* Role Switcher Tabs */}
          <div className="grid grid-cols-2 p-1.5 bg-zinc-100/80 m-4 rounded-2xl">
            <button
              type="button"
              onClick={() => {
                setTab('EMPLOYEE');
                setError(null);
              }}
              className={`py-2.5 rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-all ${
                tab === 'EMPLOYEE'
                  ? 'bg-white text-[#C4161C] shadow-sm'
                  : 'text-zinc-500 hover:text-zinc-800'
              }`}
            >
              <Users className="w-4 h-4" />
              Nhân viên
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('ADMIN');
                setError(null);
              }}
              className={`py-2.5 rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-all ${
                tab === 'ADMIN'
                  ? 'bg-white text-[#C4161C] shadow-sm'
                  : 'text-zinc-500 hover:text-zinc-800'
              }`}
            >
              <UserCog className="w-4 h-4" />
              Quản trị (Admin)
            </button>
          </div>

          <div className="px-6 pb-6 pt-1">
            {tab === 'EMPLOYEE' ? (
              <form onSubmit={handleEmployeeLogin} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-zinc-700 mb-1.5">
                    Số điện thoại
                  </label>
                  <div className="relative">
                    <Phone className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="tel"
                      inputMode="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="VD: 0901234567"
                      className="w-full pl-10 pr-4 py-3.5 rounded-2xl border border-zinc-200 focus:border-[#C4161C] focus:ring-2 focus:ring-red-100 outline-none text-sm font-semibold"
                      required
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-bold text-zinc-700">Mã PIN (4 chữ số)</label>
                    <span className="text-[11px] text-zinc-400">Lần đầu mặc định: 0000</span>
                  </div>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="password"
                      inputMode="numeric"
                      maxLength={4}
                      value={pin}
                      onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                      placeholder="••••"
                      className="w-full pl-10 pr-4 py-3.5 rounded-2xl border border-zinc-200 focus:border-[#C4161C] focus:ring-2 focus:ring-red-100 outline-none text-lg tracking-[0.5em] font-bold"
                      required
                    />
                  </div>
                </div>

                {error && (
                  <p className="text-xs font-semibold text-red-600 bg-red-50 rounded-xl px-3.5 py-2.5">
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3.5 rounded-2xl bg-[#C4161C] hover:bg-[#a61217] active:scale-[0.99] text-white font-bold text-sm shadow-lg shadow-red-200 transition-all disabled:opacity-50"
                >
                  {loading ? 'Đang đăng nhập...' : 'Đăng nhập Nhân viên'}
                </button>

                <div className="flex items-center justify-between pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setResetPhone(phone);
                      setResetMessage(null);
                      setResetError(null);
                      setShowResetModal(true);
                    }}
                    className="text-xs font-bold text-[#C4161C] hover:underline flex items-center gap-1"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Quên / Reset mã PIN?
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPhone('0901234567');
                      setPin('0000');
                    }}
                    className="text-[11px] font-semibold text-zinc-400 hover:text-zinc-700"
                  >
                    Điền thử NV mẫu
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleAdminLogin} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-zinc-700 mb-1.5">
                    Tài khoản Quản trị
                  </label>
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Nhập tài khoản Admin"
                    autoComplete="username"
                    className="w-full px-4 py-3.5 rounded-2xl border border-zinc-200 focus:border-[#C4161C] focus:ring-2 focus:ring-red-100 outline-none text-sm font-semibold"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-zinc-700 mb-1.5">Mật khẩu</label>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Nhập mật khẩu Admin"
                    className="w-full px-4 py-3.5 rounded-2xl border border-zinc-200 focus:border-[#C4161C] focus:ring-2 focus:ring-red-100 outline-none text-sm font-semibold"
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
                  className="w-full py-3.5 rounded-2xl bg-zinc-900 hover:bg-zinc-800 active:scale-[0.99] text-white font-bold text-sm shadow-lg transition-all disabled:opacity-50"
                >
                  {loading ? 'Đang xác thực...' : 'Đăng nhập Quản trị viên'}
                </button>
              </form>
            )}
          </div>
        </div>

        <p className="text-center text-[11px] text-zinc-400">
          © {new Date().getFullYear()} {bootstrap.company.name} • Hotline:{' '}
          {bootstrap.company.phone}
        </p>
      </div>

      {/* Reset PIN Modal */}
      {showResetModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full max-w-sm bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl p-6 pb-safe space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-extrabold text-zinc-900">Reset mã PIN nhân viên</h3>
              <button
                type="button"
                onClick={() => setShowResetModal(false)}
                className="w-8 h-8 rounded-full bg-zinc-100 flex items-center justify-center text-zinc-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-zinc-600 leading-relaxed">
              Hệ thống sẽ đặt lại mã PIN của bạn thành một <strong>mã 4 số ngẫu nhiên</strong>. Sau
              khi reset, vui lòng <strong>liên hệ trực tiếp Admin</strong> để nhận mã PIN mới.
            </p>
            <form onSubmit={handleResetPin} className="space-y-3">
              <input
                type="tel"
                inputMode="tel"
                value={resetPhone}
                onChange={(e) => setResetPhone(e.target.value)}
                placeholder="Nhập số điện thoại của bạn"
                className="w-full px-4 py-3 rounded-2xl border border-zinc-200 focus:border-[#C4161C] outline-none text-sm font-semibold"
                required
              />
              {resetError && (
                <p className="text-xs font-semibold text-red-600 bg-red-50 rounded-xl p-3">
                  {resetError}
                </p>
              )}
              {resetMessage && (
                <p className="text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl p-3 leading-relaxed">
                  {resetMessage}
                </p>
              )}
              <button
                type="submit"
                disabled={resetLoading}
                className="w-full py-3.5 rounded-2xl bg-[#C4161C] text-white font-bold text-sm shadow-md active:scale-95 disabled:opacity-50"
              >
                {resetLoading ? 'Đang xử lý...' : 'Xác nhận Reset mã PIN ngẫu nhiên'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
