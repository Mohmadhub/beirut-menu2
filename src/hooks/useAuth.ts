import { useCallback, useEffect, useState } from 'react';

export type UserRole = 'ADMIN' | 'USER';

export interface AuthUserDTO {
  id: string;
  username: string;
  email: string | null;
  displayName: string;
  role: UserRole;
}

const STORAGE_KEY = 'beirut_demo_auth_user';

export function useAuth() {
  const [user, setUser] = useState<AuthUserDTO | null>(() => {
    if (typeof window === 'undefined') return null;
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const persistUser = (next: AuthUserDTO | null) => {
    setUser(next);
    if (typeof window !== 'undefined') {
      if (next) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } else {
        localStorage.removeItem(STORAGE_KEY);
      }
    }
  };

  const login = useCallback(async (identifier: string, password: string): Promise<AuthUserDTO> => {
    setError(null);
    setSubmitting(true);
    await new Promise((r) => setTimeout(r, 250)); // simulate network delay

    const trimmed = identifier.trim().toLowerCase();
    if (trimmed === 'admin' || trimmed === 'admin@beirut-menu.iq') {
      const adminUser: AuthUserDTO = {
        id: 'admin-user-id',
        username: 'admin',
        email: 'admin@beirut-menu.iq',
        displayName: 'مدير المطعم',
        role: 'ADMIN',
      };
      persistUser(adminUser);
      setSubmitting(false);
      return adminUser;
    }

    if (trimmed.length < 3) {
      setSubmitting(false);
      const err = new Error('اسم المستخدم قصير جداً');
      setError(err.message);
      throw err;
    }

    const normalUser: AuthUserDTO = {
      id: 'user-' + Date.now(),
      username: trimmed,
      email: null,
      displayName: trimmed,
      role: 'USER',
    };
    persistUser(normalUser);
    setSubmitting(false);
    return normalUser;
  }, []);

  const register = useCallback(async (username: string, password: string): Promise<AuthUserDTO> => {
    return login(username, password);
  }, [login]);

  const logout = useCallback(async () => {
    setError(null);
    persistUser(null);
  }, []);

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  const refreshAuth = useCallback(async () => {
    return user;
  }, [user]);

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
