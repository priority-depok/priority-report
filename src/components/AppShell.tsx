'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Users, Compass, CalendarCheck, Settings, Sun, Moon, Type, Plus } from 'lucide-react';
import { useUI } from './ThemeProvider';

const NAV_ITEMS = [
  { href: '/', label: 'Siswa', icon: Users },
  { href: '/konsultasi', label: 'Konsultasi', icon: Compass },
  { href: '/action-plan', label: 'Action Plan', icon: CalendarCheck },
  { href: '/pengaturan', label: 'Pengaturan', icon: Settings },
];

export function AppShell({
  children,
  userName,
  userRole,
}: {
  children: React.ReactNode;
  userName: string;
  userRole: string;
}) {
  const pathname = usePathname();
  const { theme, headerFont, toggleTheme, toggleFont } = useUI();

  const mobileNavRef = useRef<HTMLElement | null>(null);
  const btnRefs = useRef<(HTMLAnchorElement | null)[]>([]);
  const [highlight, setHighlight] = useState({ left: 6, width: 0, ready: false });

  const activeIndex = Math.max(
    0,
    NAV_ITEMS.findIndex((item) =>
      item.href === '/' ? pathname === '/' : pathname.startsWith(item.href)
    )
  );

  useEffect(() => {
    const syncHighlight = () => {
      const nav = mobileNavRef.current;
      const activeBtn = btnRefs.current[activeIndex];
      if (!nav || !activeBtn) return;
      if (getComputedStyle(nav).display === 'none') return;

      setHighlight({
        left: activeBtn.offsetLeft,
        width: activeBtn.offsetWidth,
        ready: true,
      });
    };

    syncHighlight();

    // Re-sync selama transisi expand label (~380ms)
    let rafId = 0;
    const start = performance.now();
    const tick = (now: number) => {
      syncHighlight();
      if (now - start < 380) rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);

    const ro = new ResizeObserver(syncHighlight);
    if (mobileNavRef.current) ro.observe(mobileNavRef.current);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [activeIndex, pathname]);

  return (
    <div className="relative z-10 flex min-h-[100dvh] flex-col">
      {/* Sticky Top Header (Solid Canvas Mask, Zero Blur) */}
      <header
        className="sticky top-0 z-30 w-full px-4 pt-3 pb-2 lg:px-7 xl:px-9"
        style={{ backgroundColor: 'var(--paper-canvas)' }}
      >
        <div className="paper-nav flex items-center justify-between rounded-[18px] px-4 py-2.5 lg:px-5">
          {/* Brand Left */}
          <Link href="/" className="flex shrink-0 items-center gap-2.5">
            <div
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] text-[0.875rem] font-bold text-white"
              style={{ backgroundColor: 'var(--brand-solid)' }}
            >
              P
            </div>
            <div className="leading-tight">
              <span className="heading-font block text-[0.9375rem] font-bold text-[var(--ink)]">
                Priority Report
              </span>
              <span className="block text-[0.65625rem] font-bold tracking-[0.12em] uppercase text-[var(--ink-muted)]">
                {userRole === 'admin' ? 'Admin' : 'Wali Kelas'} • {userName}
              </span>
            </div>
          </Link>

          {/* Desktop Center-Right Controls + 4 Tabs + Mango CTA */}
          <div className="flex items-center gap-2">
            {/* Theme & Font Quick Toggles */}
            <button
              type="button"
              onClick={toggleTheme}
              className="flex h-9 items-center gap-1.5 rounded-full px-3 text-[0.78125rem] font-semibold text-[var(--ink-soft)] transition hover:text-[var(--ink)]"
              style={{ backgroundColor: 'var(--paper-tint)' }}
              title="Ganti Tema"
            >
              {theme === 'light' ? <Moon size={15} /> : <Sun size={15} />}
              <span className="hidden sm:inline">{theme === 'light' ? 'Gelap' : 'Terang'}</span>
            </button>

            <button
              type="button"
              onClick={toggleFont}
              className="hidden h-9 items-center gap-1.5 rounded-full px-3 text-[0.78125rem] font-semibold text-[var(--ink-soft)] transition hover:text-[var(--ink)] sm:flex"
              style={{ backgroundColor: 'var(--paper-tint)' }}
              title="Ganti Font Judul"
            >
              <Type size={15} />
              <span>{headerFont === 'sans' ? 'Sans' : 'Serif'}</span>
            </button>

            {/* Desktop 4-Tab Nav */}
            <nav aria-label="Navigasi Utama" className="ml-2 hidden items-center gap-1 lg:flex">
              {NAV_ITEMS.map((item, idx) => {
                const Icon = item.icon;
                const isActive = idx === activeIndex;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className="flex items-center gap-2 rounded-[12px] px-3.5 py-2 text-[0.8125rem] font-semibold whitespace-nowrap transition"
                    style={{
                      backgroundColor: isActive ? 'var(--brand-50)' : 'transparent',
                      color: isActive ? 'var(--brand-600)' : 'var(--ink-soft)',
                    }}
                  >
                    <Icon size={17} />
                    <span>{item.label}</span>
                  </Link>
                );
              })}

              <div
                className="mx-2 h-5 w-[1px]"
                style={{ backgroundColor: 'var(--paper-line)' }}
              />

              <Link
                href="/konsultasi"
                className="flex items-center gap-1.5 rounded-full px-4 py-2 text-[0.8125rem] font-semibold whitespace-nowrap transition"
                style={{
                  backgroundColor: 'var(--mango-500)',
                  color: 'var(--ink-on-accent)',
                  boxShadow: 'var(--shadow-cta-mango)',
                }}
              >
                <Plus size={16} />
                <span>Konsultasi</span>
              </Link>
            </nav>
          </div>
        </div>
      </header>

      {/* Main Content Fluid Full-Width */}
      <main className="w-full flex-1 px-4 pt-3 pb-24 lg:px-7 lg:pb-10 xl:px-9">
        {children}
      </main>

      {/* Mobile Content-Fitted Floating Bottom Navbar (< 1024px) */}
      <nav
        ref={mobileNavRef}
        aria-label="Navigasi Mobile"
        className="paper-nav fixed left-1/2 z-40 flex w-fit max-w-[calc(100%-24px)] -translate-x-1/2 items-center gap-2 rounded-[20px] p-[6px] lg:hidden"
        style={{ bottom: 'max(0.875rem, env(safe-area-inset-bottom))' }}
      >
        {/* Sliding Highlight */}
        {highlight.ready && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-[6px] bottom-[6px] rounded-[14px] transition-all duration-300 ease-out"
            style={{
              left: `${highlight.left}px`,
              width: `${highlight.width}px`,
              backgroundColor: 'var(--brand-50)',
            }}
          />
        )}

        {NAV_ITEMS.map((item, idx) => {
          const Icon = item.icon;
          const isActive = idx === activeIndex;
          return (
            <Link
              key={item.href}
              href={item.href}
              ref={(el) => {
                btnRefs.current[idx] = el;
              }}
              className="relative z-10 flex h-10 items-center justify-center rounded-[14px] px-3 text-[0.78125rem] font-semibold transition-colors"
              style={{
                color: isActive ? 'var(--brand-600)' : 'var(--ink-soft)',
              }}
            >
              <Icon size={20} className="shrink-0" />
              <span
                className="overflow-hidden whitespace-nowrap transition-all duration-300"
                style={{
                  maxWidth: isActive ? '104px' : '0px',
                  opacity: isActive ? 1 : 0,
                  marginLeft: isActive ? '7px' : '0px',
                }}
              >
                {item.label}
              </span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}