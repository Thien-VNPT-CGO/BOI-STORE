import React, { useEffect, useState, useCallback } from 'react';
import { AdminUser, BootstrapData, EmployeeUser } from './types';
import { apiRequest, getToken, setToken } from './lib/api';
import { LoginPage } from './pages/LoginPage';
import { EmployeeApp } from './pages/EmployeeApp';
import { AdminApp } from './pages/AdminApp';

export const App: React.FC = () => {
  const [bootstrap, setBootstrap] = useState<BootstrapData | null>(null);
  const [session, setSession] = useState<{
    role: 'ADMIN' | 'EMPLOYEE';
    user: AdminUser | EmployeeUser;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadApp = useCallback(async () => {
    try {
      const boot = await apiRequest<BootstrapData>('/api/bootstrap');
      setBootstrap(boot);

      if (getToken()) {
        try {
          const me = await apiRequest<{
            role: 'ADMIN' | 'EMPLOYEE';
            user: AdminUser | EmployeeUser;
          }>('/api/auth/me');
          setSession(me);
        } catch {
          setToken(null);
          setSession(null);
        }
      }
    } catch (err: any) {
      setError(err.message || 'Không thể kết nối máy chủ.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadApp();
  }, [loadApp]);

  const handleLogout = async () => {
    try {
      await apiRequest('/api/auth/logout', { method: 'POST' });
    } catch {
      // ignore
    }
    setToken(null);
    setSession(null);
    loadApp();
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FFFDF5] flex flex-col items-center justify-center gap-3 p-4">
        <img
          src="/logo.jpg"
          alt="Bối Store"
          className="w-20 h-20 rounded-full object-cover border-4 border-[#C4161C] animate-pulse shadow-lg"
        />
        <p className="text-xs font-bold text-zinc-500">Đang khởi động Bối Store HR...</p>
      </div>
    );
  }

  if (error || !bootstrap) {
    return (
      <div className="min-h-screen bg-[#FFFDF5] flex items-center justify-center p-4">
        <div className="max-w-sm w-full bg-white rounded-3xl p-6 text-center shadow-lg border border-red-100 space-y-3">
          <p className="text-sm font-extrabold text-[#C4161C]">Không kết nối được máy chủ</p>
          <p className="text-xs text-zinc-500">{error}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="px-4 py-2.5 rounded-xl bg-[#C4161C] text-white text-xs font-bold"
          >
            Thử lại
          </button>
        </div>
      </div>
    );
  }

  if (!session) {
    return <LoginPage bootstrap={bootstrap} onLoginSuccess={(s) => setSession(s)} />;
  }

  if (session.role === 'ADMIN') {
    return (
      <AdminApp
        initialAdmin={session.user as AdminUser}
        company={bootstrap.company}
        onLogout={handleLogout}
        onAdminPasswordChanged={loadApp}
      />
    );
  }

  return (
    <EmployeeApp
      initialUser={session.user as EmployeeUser}
      company={bootstrap.company}
      onLogout={handleLogout}
    />
  );
};

export default App;
