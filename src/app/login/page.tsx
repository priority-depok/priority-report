'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { LogIn, Sun, Moon } from 'lucide-react';
import { useUI } from '@/components/ThemeProvider';

export default function LoginPage() {
  const router = useRouter();
  const supabase = createClient();
  const { theme, toggleTheme } = useUI();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const { error: authError } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (authError) {
      setError('Email atau kata sandi tidak sesuai. Silakan periksa kembali.');
      setLoading(false);
      return;
    }

    router.push('/');
    router.refresh();
  }

  return (
    <div className="relative z-10 flex min-h-[100dvh] flex-col items-center justify-center p-5">
      <button
        type="button"
        onClick={toggleTheme}
        aria-label="Ganti tema"
        className="paper-nav fixed top-5 right-5 flex h-10 w-10 items-center justify-center rounded-full text-[var(--ink-soft)] transition hover:text-[var(--ink)]"
      >
        {theme === 'light' ? <Moon size={18} /> : <Sun size={18} />}
      </button>

      <div className="paper-card w-full max-w-[24rem] p-7">
        <div className="mb-6 flex items-center gap-3">
          <div
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] font-bold text-white"
            style={{ backgroundColor: 'var(--brand-solid)' }}
          >
            P
          </div>
          <div>
            <p className="text-[0.65625rem] font-bold tracking-[0.12em] uppercase text-[var(--ink-muted)]">
              Bimbel Priority
            </p>
            <h1 className="heading-font text-[1.25rem] font-bold leading-tight text-[var(--ink)]">
              Portal Wali Kelas
            </h1>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="mb-4 rounded-[12px] px-3.5 py-2.5 text-[0.8125rem] font-medium"
            style={{ backgroundColor: 'var(--rose-bg)', color: 'var(--rose-text)' }}
          >
            {error}
          </div>
        )}

        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label htmlFor="email" className="mb-1.5 block text-[0.8125rem] font-semibold text-[var(--ink-soft)]">
              Email Akun
            </label>
            <input
              id="email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nama@priority.id"
              className="w-full rounded-[12px] px-3.5 py-2.5 text-[0.875rem] text-[var(--ink)] outline-none"
              style={{ backgroundColor: 'var(--paper-tint)' }}
            />
          </div>

          <div>
            <label htmlFor="password" className="mb-1.5 block text-[0.8125rem] font-semibold text-[var(--ink-soft)]">
              Kata Sandi
            </label>
            <input
              id="password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-[12px] px-3.5 py-2.5 text-[0.875rem] text-[var(--ink)] outline-none"
              style={{ backgroundColor: 'var(--paper-tint)' }}
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="mt-2 flex w-full items-center justify-center gap-2 rounded-full py-2.5 text-[0.875rem] font-semibold transition disabled:opacity-60"
            style={{
              backgroundColor: 'var(--mango-500)',
              color: 'var(--ink-on-accent)',
              boxShadow: 'var(--shadow-cta-mango)',
            }}
          >
            <LogIn size={16} />
            {loading ? 'Memproses...' : 'Masuk ke Portal'}
          </button>
        </form>
      </div>
    </div>
  );
}