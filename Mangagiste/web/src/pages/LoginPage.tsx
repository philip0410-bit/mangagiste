import React, { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { Mail, Lock, LogIn } from 'lucide-react';

export const LoginPage: React.FC = () => {
  const { login } = useAuth();
  const { t } = useLanguage();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);
    const result = await login(email, password);
    setIsSubmitting(false);
    if (!result.success) {
      setError(result.error || t('login_error'));
    }
  };

  return (
    <div className="h-[100dvh] flex items-center justify-center bg-bg text-white px-4">
      <form onSubmit={handleSubmit} className="w-full max-w-sm bg-bg-card rounded-3xl p-6 space-y-4">
        <div className="text-center mb-2">
          <p className="text-primary text-xs font-bold uppercase tracking-widest">Mangagiste</p>
          <h1 className="text-2xl font-bold text-white mt-1">{t('login_title')}</h1>
        </div>

        <div>
          <label className="block text-xs text-gray-400 uppercase tracking-wide mb-1.5">{t('login_email')}</label>
          <div className="relative">
            <Mail size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoFocus
              className="w-full bg-bg-input text-white placeholder-gray-500 rounded-xl pl-9 pr-4 py-2.5 text-sm border border-white/5 focus:outline-none focus:ring-2 focus:ring-primary/50"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs text-gray-400 uppercase tracking-wide mb-1.5">{t('login_password')}</label>
          <div className="relative">
            <Lock size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              className="w-full bg-bg-input text-white placeholder-gray-500 rounded-xl pl-9 pr-4 py-2.5 text-sm border border-white/5 focus:outline-none focus:ring-2 focus:ring-primary/50"
            />
          </div>
        </div>

        {error && <p className="text-sm text-red-400">{error}</p>}

        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full flex items-center justify-center gap-2 py-3 bg-primary text-white rounded-xl font-medium disabled:opacity-50"
        >
          <LogIn size={18} />
          {isSubmitting ? t('login_loading') : t('login_submit')}
        </button>
      </form>
    </div>
  );
};
