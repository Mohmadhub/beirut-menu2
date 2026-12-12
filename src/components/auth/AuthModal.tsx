import { useEffect, useState, type FormEvent } from 'react';
import {
  Eye,
  EyeOff,
  LayoutDashboard,
  Lock,
  LogIn,
  LogOut,
  ShieldCheck,
  User,
  UserPlus,
  X,
} from 'lucide-react';
import type { AuthUserDTO } from '../../hooks/useAuth';
import { validateLoginInput, validateSignUpInput } from '../../utils/authValidation';
import { resolveOptimizedImage } from '../../utils/imageOptimization';

type AuthMode = 'login' | 'register';

interface AuthModalProps {
  open: boolean;
  user: AuthUserDTO | null;
  submitting: boolean;
  serverError: string | null;
  hintMessage?: string | null;
  onClose: () => void;
  onLogin: (identifier: string, password: string) => Promise<AuthUserDTO>;
  onRegister: (username: string, password: string) => Promise<AuthUserDTO>;
  onLogout: () => Promise<void>;
  onOpenAdmin: () => void;
  onClearError: () => void;
}

export function AuthModal({
  open,
  user,
  submitting,
  serverError,
  hintMessage,
  onClose,
  onLogin,
  onRegister,
  onLogout,
  onOpenAdmin,
  onClearError,
}: AuthModalProps) {
  const [mode, setMode] = useState<AuthMode>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setLocalError(null);
    onClearError();
  }, [open, onClearError]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    setLocalError(null);
    onClearError();
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    onClearError();

    if (mode === 'login') {
      const check = validateLoginInput(username, password);
      if (!check.valid) {
        setLocalError(check.error || 'يرجى التحقق من البيانات المدخلة');
        return;
      }
      try {
        const loggedUser = await onLogin(username, password);
        setUsername('');
        setPassword('');
        onClose();
        if (loggedUser.role === 'ADMIN') {
          onOpenAdmin();
        }
      } catch {
        // Error surfaced via serverError
      }
      return;
    }

    const check = validateSignUpInput(username, password);
    if (!check.valid) {
      setLocalError(check.error || 'يرجى التحقق من البيانات المدخلة');
      return;
    }

    try {
      await onRegister(username, password);
      setUsername('');
      setPassword('');
      onClose();
    } catch {
      // Error surfaced via serverError
    }
  };

  const displayError = localError || serverError;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      data-testid="auth-modal"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full sm:max-w-md rounded-t-[24px] sm:rounded-[24px] border border-[#F1F1F1] bg-white p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#F1F1F1] pb-4">
          <div className="flex items-center gap-3">
            {(() => {
              const logo = resolveOptimizedImage('/assets/aistudio/image_96bd9560.png', 'logo');
              return (
                <img
                  src={logo.src}
                  srcSet={logo.srcSet}
                  sizes={logo.sizes}
                  alt="مطعم بيروت"
                  width={40}
                  height={40}
                  decoding="async"
                  referrerPolicy="no-referrer"
                  className="h-10 w-10 rounded-xl object-cover shadow-2xs"
                />
              );
            })()}
            <div>
              <h2 id="auth-modal-title" className="text-base font-extrabold text-[#111827]">
                {user ? 'حسابي' : mode === 'login' ? 'تسجيل الدخول' : 'إنشاء حساب جديد'}
              </h2>
              <p className="text-[11px] text-[#6B7280]">
                {user ? 'إدارة جلستك الحالية في مطعم بيروت' : 'الدخول اختياري — يمكنك الطلب كضيف دائماً'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-[#F9FAFB] text-[#4B5563] hover:bg-gray-200 transition-colors"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {user ? (
          <div className="mt-5 space-y-4">
            <div className="flex items-center justify-between rounded-[16px] border border-[#F1F1F1] bg-[#F9FAFB] p-4">
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#111827] text-white">
                  {user.role === 'ADMIN' ? (
                    <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                  ) : (
                    <User className="h-5 w-5" aria-hidden="true" />
                  )}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-extrabold text-[#111827]">
                    {user.displayName || user.username}
                  </p>
                  <p dir="ltr" className="truncate text-xs text-[#6B7280] text-right">
                    @{user.username}
                  </p>
                </div>
              </div>

              <span
                className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-extrabold ${
                  user.role === 'ADMIN'
                    ? 'bg-[#C9182B]/10 text-[#C9182B]'
                    : 'bg-[#111827]/10 text-[#111827]'
                }`}
              >
                {user.role === 'ADMIN' ? 'مدير النظام' : 'عميل'}
              </span>
            </div>

            {user.role === 'ADMIN' && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenAdmin();
                }}
                data-testid="modal-open-admin-button"
                className="flex h-12 w-full items-center justify-center gap-2 rounded-[14px] bg-[#C9182B] text-sm font-extrabold text-white shadow-[0_6px_18px_rgba(201,24,43,0.26)] hover:bg-[#A91020] transition-colors"
              >
                <LayoutDashboard className="h-4 w-4" aria-hidden="true" />
                <span>لوحة التحكم</span>
              </button>
            )}

            <button
              type="button"
              onClick={async () => {
                await onLogout();
                onClose();
              }}
              data-testid="modal-logout-button"
              className="flex h-11 w-full items-center justify-center gap-2 rounded-[14px] border border-[#E5E7EB] bg-white text-xs font-extrabold text-[#111827] hover:border-red-200 hover:bg-red-50 hover:text-[#C9182B] transition-colors"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span>تسجيل الخروج</span>
            </button>
          </div>
        ) : (
          <>
            {hintMessage && (
              <div
                role="status"
                className="mt-4 rounded-[12px] border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-xs font-bold text-[#991B1B]"
              >
                {hintMessage}
              </div>
            )}

            {/* Mode Switcher */}
            <div className="mt-4 grid grid-cols-2 gap-1.5 rounded-[14px] bg-[#F9FAFB] p-1 border border-[#F1F1F1]">
              <button
                type="button"
                onClick={() => switchMode('login')}
                data-testid="auth-tab-login"
                className={`flex h-10 items-center justify-center gap-1.5 rounded-[10px] text-xs font-extrabold transition-colors ${
                  mode === 'login'
                    ? 'bg-[#111827] text-white shadow-2xs'
                    : 'text-[#6B7280] hover:text-[#111827]'
                }`}
              >
                <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
                <span>تسجيل الدخول</span>
              </button>
              <button
                type="button"
                onClick={() => switchMode('register')}
                data-testid="auth-tab-register"
                className={`flex h-10 items-center justify-center gap-1.5 rounded-[10px] text-xs font-extrabold transition-colors ${
                  mode === 'register'
                    ? 'bg-[#111827] text-white shadow-2xs'
                    : 'text-[#6B7280] hover:text-[#111827]'
                }`}
              >
                <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>إنشاء حساب جديد</span>
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-4 space-y-3.5" noValidate>
              <div>
                <label
                  htmlFor="auth-username"
                  className="mb-1.5 block text-xs font-bold text-[#111827]"
                >
                  اسم المستخدم
                </label>
                <div className="relative">
                  <User
                    className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9CA3AF]"
                    aria-hidden="true"
                  />
                  <input
                    id="auth-username"
                    type="text"
                    autoComplete="username"
                    dir="auto"
                    value={username}
                    onChange={(e) => {
                      setUsername(e.target.value);
                      if (localError) setLocalError(null);
                    }}
                    placeholder={
                      mode === 'login'
                        ? 'أدخل اسم المستخدم'
                        : 'اختر اسم مستخدم (3 أحرف على الأقل)'
                    }
                    data-testid="auth-username-input"
                    className="h-11 w-full rounded-[12px] border border-[#E5E7EB] bg-[#F9FAFB] pr-10 pl-3.5 text-sm text-[#111827] placeholder:text-[#9CA3AF] focus:border-[#C9182B] focus:bg-white focus:outline-none transition-colors"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="auth-password"
                  className="mb-1.5 block text-xs font-bold text-[#111827]"
                >
                  كلمة المرور
                </label>
                <div className="relative">
                  <Lock
                    className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9CA3AF]"
                    aria-hidden="true"
                  />
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                    dir="auto"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (localError) setLocalError(null);
                    }}
                    placeholder={mode === 'login' ? 'أدخل كلمة المرور' : '6 أحرف على الأقل'}
                    data-testid="auth-password-input"
                    className="h-11 w-full rounded-[12px] border border-[#E5E7EB] bg-[#F9FAFB] pr-10 pl-10 text-sm text-[#111827] placeholder:text-[#9CA3AF] focus:border-[#C9182B] focus:bg-white focus:outline-none transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                    className="absolute left-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-[#6B7280] hover:text-[#111827]"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              {displayError && (
                <div
                  role="alert"
                  data-testid="auth-error-message"
                  className="rounded-[12px] border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-bold text-[#B91C1C]"
                >
                  {displayError}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                data-testid="auth-submit-button"
                className="flex h-12 w-full items-center justify-center gap-2 rounded-[14px] bg-[#C9182B] text-sm font-extrabold text-white shadow-[0_6px_18px_rgba(201,24,43,0.26)] hover:bg-[#A91020] disabled:opacity-60 transition-colors"
              >
                {submitting ? (
                  <span>جاري المعالجة...</span>
                ) : mode === 'login' ? (
                  <>
                    <LogIn className="h-4 w-4" aria-hidden="true" />
                    <span>تسجيل الدخول</span>
                  </>
                ) : (
                  <>
                    <UserPlus className="h-4 w-4" aria-hidden="true" />
                    <span>إنشاء حساب جديد</span>
                  </>
                )}
              </button>
            </form>

            <p className="mt-4 text-center text-[11px] text-[#6B7280]">
              التصفح وإرسال الطلبات عبر واتساب متاحان دائماً للضيوف دون تسجيل.
            </p>
          </>
        )}
      </div>
    </div>
  );
}
