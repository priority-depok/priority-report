'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Users, Compass, CalendarCheck, Settings, Sun, Moon, Type, Plus } from 'lucide-react';
import { useUI } from './ThemeProvider';

const NAV_ITEMS = [
  { href: '/', label: 'Siswa', icon: Users },
  { href: '/konsultasi', label: 'Konsultasi', icon: Compass },
  { href: '/action-plan', label: 'Action Plan', icon: CalendarCheck },
  { href: '/pengaturan', label: 'Pengaturan', icon: Settings },
];

// Simpan posisi highlight terakhir di level modul agar meluncur mulus saat ganti route
let lastHighlightState = { left: 6, width: 0, ready: false };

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
  const router = useRouter();
  const { theme, headerFont, toggleTheme, toggleFont } = useUI();

  const mobileNavRef = useRef<HTMLElement | null>(null);
  const btnRefs = useRef<(HTMLAnchorElement | null)[]>([]);
  const [highlight, setHighlight] = useState(lastHighlightState);

  // State gestur swipe horizontal (Mobile)
  const [swipeX, setSwipeX] = useState(0);
  const [isSwiping, setIsSwiping] = useState(false);
  const touchStartRef = useRef<{ x: number; y: number; time: number; locked: 'x' | 'y' | null } | null>(null);

  const activeIndex = Math.max(
    0,
    NAV_ITEMS.findIndex((item) =>
      item.href === '/' ? pathname === '/' : pathname.startsWith(item.href)
    )
  );

  // Sinkronisasi sliding highlight saat tab berubah atau label expand/collapse (~380ms)
  useEffect(() => {
    const syncHighlight = () => {
      const nav = mobileNavRef.current;
      const activeBtn = btnRefs.current[activeIndex];
      if (!nav || !activeBtn) return;
      if (getComputedStyle(nav).display === 'none') return;

      const next = {
        left: activeBtn.offsetLeft,
        width: activeBtn.offsetWidth,
        ready: true,
      };
      lastHighlightState = next;
      setHighlight(next);
    };

    // Jalankan di rAF agar transisi dari posisi lama -> baru terlihat meluncur
    let rafId = 0;
    const start = performance.now();
    const tick = (now: number) => {
      syncHighlight();
      if (now - start < 400) {
        rafId = requestAnimationFrame(tick);
      }
    };
    rafId = requestAnimationFrame(tick);

    const ro = new ResizeObserver(syncHighlight);
    if (mobileNavRef.current) ro.observe(mobileNavRef.current);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [activeIndex, pathname]);

  // --- HANDLER SWIPE KANAN & KIRI UNTUK GANTI MENU ---
  function isSwipeExcluded(target: EventTarget | null): boolean {
    if (!(target instanceof HTMLElement)) return false;
    if (document.querySelector('dialog[open]')) return true;
    return Boolean(
      target.closest(
        '[data-no-swipe], .overflow-x-auto, .overflow-auto, input, select, textarea, button, a'
      )
    );
  }

  function handleTouchStart(e: React.TouchEvent) {
    if (window.innerWidth >= 1024) return;
    if (e.touches.length !== 1) return;
    if (isSwipeExcluded(e.target)) return;

    const t = e.touches[0];
    touchStartRef.current = { x: t.clientX, y: t.clientY, time: Date.now(), locked: null };
  }

  function handleTouchMove(e: React.TouchEvent) {
    const start = touchStartRef.current;
    if (!start || e.touches.length !== 1) return;

    const t = e.touches[0];
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;

    if (!start.locked) {
      if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy) * 1.2) {
        start.locked = 'x';
        setIsSwiping(true);
      } else if (Math.abs(dy) > 10) {
        start.locked = 'y';
        return;
      } else {
        return;
      }
    }

    if (start.locked === 'x') {
      // Rubber-band resistance jika di tab paling kiri (0) atau paling kanan (3)
      const atLeftEdge = activeIndex === 0 && dx > 0;
      const atRightEdge = activeIndex === NAV_ITEMS.length - 1 && dx < 0;
      const resistedDx = atLeftEdge || atRightEdge ? dx * 0.28 : dx * 0.55;
      setSwipeX(Math.max(-140, Math.min(140, resistedDx)));
    }
  }

  function handleTouchEnd(e: React.TouchEvent) {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    if (!start || start.locked !== 'x') {
      setIsSwiping(false);
      setSwipeX(0);
      return;
    }

    const t = e.changedTouches[0];
    const dx = t.clientX - start.x;
    const elapsed = Math.max(1, Date.now() - start.time);
    const velocity = Math.abs(dx) / elapsed;

    const shouldSwitch = Math.abs(dx) > 65 || (velocity > 0.45 && Math.abs(dx) > 35);

    setIsSwiping(false);
    setSwipeX(0);

    if (shouldSwitch) {
      if (dx < 0 && activeIndex < NAV_ITEMS.length - 1) {
        router.push(NAV_ITEMS[activeIndex + 1].href);
      } else if (dx > 0 && activeIndex > 0) {
        router.push(NAV_ITEMS[activeIndex - 1].href);
      }
    }
  }

  return (
    <div className="relative z-10 flex min-h-[100dvh] w-full max-w-full flex-col overflow-x-clip">
      {/* Sticky Top Header (Solid Canvas Mask, Zero Blur) */}
      <header
        className="sticky top-0 z-30 w-full max-w-full px-3 pt-3 pb-2 sm:px-4 lg:px-7 xl:px-9"
        style={{ backgroundColor: 'var(--paper-canvas)' }}
      >
        <div className="paper-nav flex items-center justify-between gap-2 rounded-[18px] px-3.5 py-2.5 lg:px-5">
          {/* Brand Left */}
          <Link href="/" className="flex min-w-0 items-center gap-2.5">
            <div
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] text-[0.875rem] font-bold text-white"
              style={{ backgroundColor: 'var(--brand-solid)' }}
            >
              P
            </div>
            <div className="min-w-0 leading-tight">
              <span className="heading-font block truncate text-[0.9375rem] font-bold text-[var(--ink)]">
                Priority Report
              </span>
              <span className="block truncate text-[0.65625rem] font-bold tracking-[0.1em] uppercase text-[var(--ink-muted)]">
                {userRole === 'admin' ? 'Admin' : 'Wali Kelas'} • {userName}
              </span>
            </div>
          </Link>

          {/* Desktop Center-Right Controls + 4 Tabs + Mango CTA */}
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              className="flex h-9 items-center gap-1.5 rounded-full px-2.5 text-[0.78125rem] font-semibold text-[var(--ink-soft)] transition hover:text-[var(--ink)] sm:px-3"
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

              <div className="mx-2 h-5 w-[1px]" style={{ backgroundColor: 'var(--paper-line)' }} />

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

      {/* Main Content Fluid Full-Width + Area Swipe Horizontal Mobile */}
      <main
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        className="w-full max-w-full flex-1 px-3 pt-3 pb-24 sm:px-4 lg:px-7 lg:pb-10 xl:px-9"
        style={{
          transform: swipeX !== 0 ? `translate3d(${swipeX}px, 0, 0)` : 'none',
          transition: isSwiping ? 'none' : 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      >
        {children}
      </main>

      {/* Mobile Content-Fitted Floating Bottom Navbar (< 1024px) */}
      <nav
        ref={mobileNavRef}
        aria-label="Navigasi Mobile"
        className="paper-nav fixed left-1/2 z-40 flex w-fit max-w-[calc(100%-24px)] -translate-x-1/2 items-center gap-1.5 rounded-[20px] p-[6px] lg:hidden"
        style={{ bottom: 'max(0.875rem, env(safe-area-inset-bottom))' }}
      >
        {/* Sliding Highlight */}
        {highlight.ready && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-[6px] bottom-[6px] rounded-[14px]"
            style={{
              left: `${highlight.left}px`,
              width: `${highlight.width}px`,
              backgroundColor: 'var(--brand-50)',
              transition: 'left 300ms cubic-bezier(0.22, 1, 0.36, 1), width 300ms cubic-bezier(0.22, 1, 0.36, 1)',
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
              className="relative z-10 flex h-10 items-center justify-center rounded-[14px] px-3 text-[0.78125rem] font-semibold transition-colors duration-200"
              style={{
                color: isActive ? 'var(--brand-600)' : 'var(--ink-soft)',
              }}
            >
              <Icon size={20} className="shrink-0" />
              <span
                className="overflow-hidden whitespace-nowrap"
                style={{
                  maxWidth: isActive ? '104px' : '0px',
                  opacity: isActive ? 1 : 0,
                  marginLeft: isActive ? '7px' : '0px',
                  transition: isActive
                    ? 'max-width 280ms cubic-bezier(0.22, 1, 0.36, 1) 40ms, opacity 220ms ease 60ms, margin-left 280ms ease 40ms'
                    : 'max-width 220ms ease, opacity 140ms ease, margin-left 220ms ease',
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