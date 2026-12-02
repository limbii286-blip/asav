import React, { useState } from 'react';
import { Lock, ShieldCheck, Eye, EyeOff, AlertCircle, ArrowRight } from 'lucide-react';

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
    networkError: 'Sunucuya bağlanılamadı.',
    footer: 'Bu sistem yalnızca yetkili iç personel kullanımına açıktır.',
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
    networkError: 'Unable to reach authentication server.',
    footer: 'This system is restricted to authorized internal personnel only.',
  },
};

export function LoginApp() {
  const [lang, setLang] = useState<Lang>('tr');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const t = copy[lang];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password) {
      setError(t.invalidError);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ password }),
      });

      if (res.ok) {
        window.location.replace('/');
        return;
      }

      if (res.status === 429) {
        setError(t.rateLimitError);
      } else {
        setError(t.invalidError);
      }
      setPassword('');
    } catch {
      setError(t.networkError);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#061228] via-[#0B2147] to-[#071633] flex flex-col items-center justify-center p-4">
      {/* Top right language switcher */}
      <div className="fixed top-5 right-5 flex items-center bg-[#06132B] rounded-lg p-0.5 border border-white/15 shadow-lg">
        <button
          type="button"
          onClick={() => {
            setLang('tr');
            document.documentElement.lang = 'tr';
          }}
          className={`px-2.5 py-1 text-[11px] font-bold rounded-md transition-colors ${
            lang === 'tr' ? 'bg-[#C41E3A] text-white' : 'text-slate-300 hover:text-white'
          }`}
        >
          TR
        </button>
        <button
          type="button"
          onClick={() => {
            setLang('en');
            document.documentElement.lang = 'en';
          }}
          className={`px-2.5 py-1 text-[11px] font-bold rounded-md transition-colors ${
            lang === 'en' ? 'bg-[#C41E3A] text-white' : 'text-slate-300 hover:text-white'
          }`}
        >
          EN
        </button>
      </div>

      {/* Centered neutral auth card */}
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

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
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
                  disabled={loading}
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
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#0B2147] hover:bg-[#13346B] disabled:opacity-60 text-white text-sm font-bold shadow-md transition-colors"
            >
              <span>{loading ? t.submitting : t.submit}</span>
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

export default LoginApp;
