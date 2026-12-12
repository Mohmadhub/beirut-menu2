import { useCallback, useEffect, useState } from 'react';
import { apiFetch, safeReadJson } from '../lib/apiClient';

export type UserRole = 'ADMIN' | 'USER';

export interface AuthUserDTO {
  id: string;
  username: string;
  email: string | null;
  displayName: string;
  role: UserRole;
}

export function useAuth() {
  const [user, setUser] = useState<AuthUserDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refreshAuth = useCallback(async () => {
    try {
      const res = await apiFetch('/api/auth/me');
      if (!res.ok) {
        setUser(null);
        return null;
      }
      const data = await safeReadJson<{ user?: AuthUserDTO | null }>(res);
      const nextUser = data?.user ?? null;
      setUser(nextUser);
      return nextUser;
    } catch {
      setUser(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshAuth();
  }, [refreshAuth]);

  const login = useCallback(async (identifier: string, password: string): Promise<AuthUserDTO> => {
    setError(null);
    setSubmitting(true);
    try {
      const res = await apiFetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier, password }),
      });
      const data = await safeReadJson<{ user?: AuthUserDTO; error?: string }>(res);
      if (!res.ok || !data?.user) {
        throw new Error(data?.error || 'اسم المستخدم أو كلمة المرور غير صحيحة');
      }
      const loggedUser = data.user;
      setUser(loggedUser);
      return loggedUser;
    } catch (err: any) {
      const msg = err?.message || 'تعذر تسجيل الدخول، يرجى المحاولة مجدداً';
      setError(msg);
      throw err;
    } finally {
      setSubmitting(false);
    }
  }, []);

  const register = useCallback(async (username: string, password: string): Promise<AuthUserDTO> => {
    setError(null);
    setSubmitting(true);
    try {
      const res = await apiFetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });
      const data = await safeReadJson<{ user?: AuthUserDTO; error?: string }>(res);
      if (!res.ok || !data?.user) {
        throw new Error(data?.error || 'تعذر إنشاء الحساب، يرجى المحاولة مجدداً');
      }
      const createdUser = data.user;
      setUser(createdUser);
      return createdUser;
    } catch (err: any) {
      const msg = err?.message || 'تعذر إنشاء الحساب، يرجى المحاولة مجدداً';
      setError(msg);
      throw err;
    } finally {
      setSubmitting(false);
    }
  }, []);

  const logout = useCallback(async () => {
    setError(null);
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    } finally {
      setUser(null);
    }
  }, []);

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  return {
    user,
    loading,
    submitting,
    error,
    login,
    register,
    logout,
    refreshAuth,
    clearError,
  };
}
