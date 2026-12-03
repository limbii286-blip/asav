import React, { Suspense, lazy, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { AlertCircle, ArrowRight, Eye, EyeOff, Lock, ShieldCheck } from 'lucide-react';
import { ADMIN_EMAIL, ADMIN_UID, auth } from './firebase';

const ProtectedDashboard = lazy(() => import('./ProtectedDashboard'));

// Geçici erişim kilidi: Yönetici açılmasını söyleyene kadar tüm girişler kapalıdır.
const PORTAL_ACCESS_LOCKED = true;

type Lang = 'tr' | 'en';

const copy = {
  tr: {
    badge: 'YETKİLİ ERİŞİM',
    title: 'İç Yönetim Portalı',
    subtitle: 'Devam etmek için erişim şifrenizi girin.',
    passwordLabel: 'Erişim Şifresi',
    passwordPlaceholder: 'Şifrenizi girin',
    submit: 'Giriş Yap',
    submitting: 'Doğrulanıyor...',
    invalidError: 'Şifre geçersiz. Erişim reddedildi.',
    rateLimitError: 'Çok fazla başarısız deneme. Lütfen daha sonra tekrar deneyin.',
    footer: 'Bu sistem yalnızca yetkili iç personel kullanımına açıktır.',
    verifyingSession: 'Oturum doğrulanıyor...',
  },
  en: {
    badge: 'AUTHORIZED ACCESS',
    title: 'Internal Management Portal',
    subtitle: 'Enter your access password to continue.',
    passwordLabel: 'Access Password',
    passwordPlaceholder: 'Enter password',
    submit: 'Sign In',
    submitting: 'Verifying...',
    invalidError: 'Invalid password. Access denied.',
    rateLimitError: 'Too many failed attempts. Please try again later.',
    footer: 'This system is restricted to authorized internal personnel only.',
    verifyingSession: 'Verifying session...',
  },
};

export function App() {
  const [authReady, setAuthReady] = useState(false);
  const [authorized, setAuthorized] = useState(false);

  const lang: Lang = 'tr';
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const t = copy[lang];

  useEffect(() => {
    if (PORTAL_ACCESS_LOCKED) {
      signOut(auth).catch(() => {});
      setAuthorized(false);
      setAuthReady(true);
      document.title = 'Yönetim Portalı · Erişime Kapalı';
      if (window.location.pathname !== '/') {
        window.history.replaceState(null, '', '/');
      }
      return;
    }

    const fallbackTimer = setTimeout(() => setAuthReady(true), 4000);
    const unsub = onAuthStateChanged(auth, (user) => {
      clearTimeout(fallbackTimer);
      const ok = Boolean(user && user.uid === ADMIN_UID);
      if (user && !ok) {
        signOut(auth).catch(() => {});
      }
      setAuthorized(ok);
      setAuthReady(true);

      if (!ok) {
        document.title = 'Yönetim Portalı · Giriş';
        if (window.location.pathname !== '/') {
          window.history.replaceState(null, '', '/');
        }
      }
    });
    return () => {
      clearTimeout(fallbackTimer);
      unsub();
    };
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (PORTAL_ACCESS_LOCKED) {
      setError('Sistem erişime geçici olarak kapatılmıştır. Yönetici onayı olmadan giriş yapılamaz.');
      return;
    }
    if (!password) {
      setError(t.invalidError);
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const cred = await signInWithEmailAndPassword(auth, ADMIN_EMAIL, password);
      if (cred.user.uid !== ADMIN_UID) {
        await signOut(auth);
        setError(t.invalidError);
      } else {
        setPassword('');
      }
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/too-many-requests') {
        setError(t.rateLimitError);
      } else {
        setError(t.invalidError);
      }
      setPassword('');
    } finally {
      setSubmitting(false);
    }
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#071633] flex flex-col items-center justify-center text-white p-4">
        <div className="w-12 h-12 rounded-2xl bg-white/10 border border-white/15 flex items-center justify-center mb-3 animate-pulse">
          <Lock className="w-5 h-5 text-slate-200" />
        </div>
        <p className="text-xs font-medium text-slate-300">{t.verifyingSession}</p>
      </div>
    );
  }

  if (PORTAL_ACCESS_LOCKED) {
    return (
      <div className="min-h-[100dvh] bg-gradient-to-br from-[#061228] via-[#0B2147] to-[#071633] flex flex-col items-center justify-center p-4">
        <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200/20 overflow-hidden">
          <div className="h-1.5 bg-gradient-to-r from-[#0B2147] via-[#A81B33] to-[#0B2147]" />
          <div className="p-7 sm:p-8">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-red-50 border border-red-200 text-[#A81B33] text-[10.5px] font-bold tracking-wider uppercase">
                <Lock className="w-3.5 h-3.5 text-[#A81B33]" />
                ERİŞİM KİLİTLİ
              </span>
              <div className="w-10 h-10 rounded-xl bg-[#0B2147] text-white flex items-center justify-center shadow">
                <Lock className="w-5 h-5" />
              </div>
            </div>

            <h1 className="mt-5 text-xl font-extrabold text-slate-900 tracking-tight">
              Sistem Geçici Olarak Erişime Kapalıdır
            </h1>
            <p className="mt-2 text-xs text-slate-600 leading-relaxed">
              Yönetici tarafından erişim yeniden açılana kadar web sitesine giriş yapılamamaktadır.
              Tüm veriler güvenle korunmaktadır.
            </p>

            <p className="mt-6 pt-4 border-t border-slate-100 text-[11px] text-center text-slate-400">
              {t.footer}
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (authorized && !PORTAL_ACCESS_LOCKED) {
    return (
      <Suspense
        fallback={
          <div className="min-h-screen bg-[#071633] flex flex-col items-center justify-center text-white p-4">
            <div className="w-12 h-12 rounded-2xl bg-white/10 border border-white/15 flex items-center justify-center mb-3 animate-pulse">
              <Lock className="w-5 h-5 text-slate-200" />
            </div>
          </div>
        }
      >
        <ProtectedDashboard />
      </Suspense>
    );
  }

  return (
    <div className="min-h-[100dvh] bg-gradient-to-br from-[#061228] via-[#0B2147] to-[#071633] flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200/20 overflow-hidden">
        <div className="h-1.5 bg-gradient-to-r from-[#0B2147] via-[#A81B33] to-[#0B2147]" />
        <div className="p-7 sm:p-8">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-100 text-[#0B2147] text-[10.5px] font-bold tracking-wider uppercase">
              <ShieldCheck className="w-3.5 h-3.5 text-[#A81B33]" />
              {t.badge}
            </span>
            <div className="w-10 h-10 rounded-xl bg-[#0B2147] text-white flex items-center justify-center shadow">
              <Lock className="w-5 h-5" />
            </div>
          </div>

          <h1 className="mt-5 text-xl font-extrabold text-slate-900 tracking-tight">{t.title}</h1>
          <p className="mt-1 text-xs text-slate-500">{t.subtitle}</p>

          <form onSubmit={handleLogin} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="portal-password"
                className="block text-xs font-bold text-slate-700 mb-1.5"
              >
                {t.passwordLabel}
              </label>
              <div className="relative">
                <input
                  id="portal-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  autoFocus
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={t.passwordPlaceholder}
                  disabled={submitting}
                  className="w-full px-3.5 py-2.5 pr-10 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0B2147]/20 focus:border-[#0B2147] bg-slate-50 focus:bg-white transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                  tabIndex={-1}
                  aria-label="Toggle password visibility"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="flex items-center gap-2 p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700"
              >
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-[#0B2147] hover:bg-[#13346B] disabled:opacity-60 text-white text-sm font-bold shadow-md transition-all active:scale-[0.99]"
            >
              <span>{submitting ? t.submitting : t.submit}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <p className="mt-6 pt-4 border-t border-slate-100 text-[11px] text-center text-slate-400">
            {t.footer}
          </p>
        </div>
      </div>
    </div>
  );
}

export default App;
