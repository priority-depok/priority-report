'use client';

import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { useUI } from '@/components/ThemeProvider';
import { LogOut, ShieldCheck, Sun, Moon, Type, ALargeSmall, ChevronRight } from 'lucide-react';

export function SettingsClient({
  nama,
  email,
  role,
}: {
  nama: string;
  email: string;
  role: string;
}) {
  const router = useRouter();
  const supabase = createClient();
  const { theme, headerFont, textScale, toggleTheme, toggleFont, setTextScale } = useUI();

  async function handleLogout() {
    await supabase.auth.signOut();
    router.push('/login');
    router.refresh();
  }

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
      {/* Kartu Identitas */}
      <section className="paper-card p-6 lg:col-span-4">
        <p className="text-[0.65625rem] font-bold tracking-[0.12em] uppercase text-[var(--ink-muted)]">
          Profil Akun
        </p>
        <div className="mt-4 flex items-center gap-3.5">
          <div
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-[1.125rem] font-bold"
            style={{ backgroundColor: 'var(--brand-100)', color: 'var(--brand-600)' }}
          >
            {nama.charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0">
            <h1 className="heading-font truncate text-[1.125rem] font-bold text-[var(--ink)]">
              {nama}
            </h1>
            <p className="truncate text-[0.8125rem] text-[var(--ink-soft)]">{email}</p>
          </div>
        </div>

        <div className="paper-dashed mt-5 border-t pt-4">
          <div className="flex items-center justify-between text-[0.8125rem]">
            <span className="text-[var(--ink-muted)]">Peran Akses</span>
            <span
              className="rounded-full px-2.5 py-0.5 text-[0.75rem] font-semibold uppercase"
              style={{
                backgroundColor: role === 'admin' ? 'var(--mango-100)' : 'var(--brand-50)',
                color: role === 'admin' ? 'var(--mango-700)' : 'var(--brand-600)',
              }}
            >
              {role === 'admin' ? 'Admin' : 'Wali Kelas'}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          className="mt-6 flex w-full items-center justify-center gap-2 rounded-full py-2.5 text-[0.84375rem] font-semibold transition"
          style={{ backgroundColor: 'var(--rose-bg)', color: 'var(--rose-text)' }}
        >
          <LogOut size={16} />
          Keluar dari Akun
        </button>
      </section>

      {/* Kartu Preferensi Tampilan & Akses Admin */}
      <section className="space-y-5 lg:col-span-8">
        {role === 'admin' && (
          <Link
            href="/admin"
            className="paper-card flex items-center justify-between p-5 transition hover:opacity-95"
            style={{ backgroundColor: 'var(--mango-50)' }}
          >
            <div className="flex items-center gap-3.5">
              <div
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[12px]"
                style={{ backgroundColor: 'var(--mango-500)', color: 'var(--ink-on-accent)' }}
              >
                <ShieldCheck size={22} />
              </div>
              <div>
                <h2 className="heading-font text-[1rem] font-bold text-[var(--ink)]">
                  Panel Admin & Manajemen Data
                </h2>
                <p className="text-[0.8125rem] text-[var(--ink-soft)]">
                  Atur penugasan wali kelas dan import data Excel/CSV ke database.
                </p>
              </div>
            </div>
            <ChevronRight size={20} className="shrink-0 text-[var(--mango-700)]" />
          </Link>
        )}

        <div className="paper-card p-6">
          <p className="text-[0.65625rem] font-bold tracking-[0.12em] uppercase text-[var(--ink-muted)]">
            Kenyamanan Baca
          </p>
          <h2 className="heading-font mt-1 text-[1.03125rem] font-bold text-[var(--ink)]">
            Tampilan & Tipografi
          </h2>

          <div className="mt-4 divide-y divide-dashed" style={{ borderColor: 'var(--paper-line)' }}>
            {/* Mode Tema */}
            <div className="flex items-center justify-between py-3.5">
              <div className="flex items-center gap-3">
                {theme === 'light' ? <Sun size={18} className="text-[var(--ink-soft)]" /> : <Moon size={18} className="text-[var(--ink-soft)]" />}
                <div>
                  <p className="text-[0.875rem] font-semibold text-[var(--ink)]">Mode Kertas</p>
                  <p className="text-[0.78125rem] text-[var(--ink-muted)]">
                    Pilih Light Paper atau Soft Matte Dark Paper
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={toggleTheme}
                className="rounded-full px-4 py-1.5 text-[0.78125rem] font-semibold"
                style={{ backgroundColor: 'var(--brand-50)', color: 'var(--brand-600)' }}
              >
                {theme === 'light' ? 'Light' : 'Dark'}
              </button>
            </div>

            {/* Mode Font */}
            <div className="flex items-center justify-between py-3.5">
              <div className="flex items-center gap-3">
                <Type size={18} className="text-[var(--ink-soft)]" />
                <div>
                  <p className="text-[0.875rem] font-semibold text-[var(--ink)]">Gaya Judul</p>
                  <p className="text-[0.78125rem] text-[var(--ink-muted)]">
                    Inter (Sans) atau Libre Baskerville (Serif Editorial)
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={toggleFont}
                className="rounded-full px-4 py-1.5 text-[0.78125rem] font-semibold"
                style={{ backgroundColor: 'var(--brand-50)', color: 'var(--brand-600)' }}
              >
                {headerFont === 'sans' ? 'Sans' : 'Serif'}
              </button>
            </div>

            {/* Ukuran Teks A+ */}
            <div className="flex items-center justify-between py-3.5">
              <div className="flex items-center gap-3">
                <ALargeSmall size={18} className="text-[var(--ink-soft)]" />
                <div>
                  <p className="text-[0.875rem] font-semibold text-[var(--ink)]">Ukuran Teks (A+)</p>
                  <p className="text-[0.78125rem] text-[var(--ink-muted)]">
                    Perbesar skala huruf untuk kenyamanan baca jarak jauh
                  </p>
                </div>
              </div>
              <div className="flex rounded-full p-1" style={{ backgroundColor: 'var(--paper-tint)' }}>
                <button
                  type="button"
                  onClick={() => setTextScale('normal')}
                  className="rounded-full px-3 py-1 text-[0.75rem] font-semibold transition"
                  style={{
                    backgroundColor: textScale === 'normal' ? 'var(--brand-solid)' : 'transparent',
                    color: textScale === 'normal' ? '#FFFFFF' : 'var(--ink-soft)',
                  }}
                >
                  Normal
                </button>
                <button
                  type="button"
                  onClick={() => setTextScale('large')}
                  className="rounded-full px-3 py-1 text-[0.75rem] font-semibold transition"
                  style={{
                    backgroundColor: textScale === 'large' ? 'var(--brand-solid)' : 'transparent',
                    color: textScale === 'large' ? '#FFFFFF' : 'var(--ink-soft)',
                  }}
                >
                  A+ Besar
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}