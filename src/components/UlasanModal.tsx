'use client';

import { useEffect, useRef, useState } from 'react';
import { X, RefreshCw, ExternalLink, Loader2, ChevronDown } from 'lucide-react';

interface UlasanCard {
  title: string;
  html: string;
}

export function UlasanModal({
  rumpunId,
  jurusanName,
  onClose,
}: {
  rumpunId: string | null;
  jurusanName: string;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const [cards, setCards] = useState<UlasanCard[]>([]);
  const [linkUlasan, setLinkUlasan] = useState<string | null>(null);
  const [source, setSource] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function fetchUlasan(id: string, refresh = false) {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/ulasan?rumpunId=${encodeURIComponent(id)}${refresh ? '&refresh=1' : ''}`
      );
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || 'Gagal memuat ulasan.');
        setCards([]);
      } else {
        setCards(json.cards || []);
        setLinkUlasan(json.link_ulasan || null);
        setSource(json.source || '');
      }
    } catch {
      setError('Terjadi kesalahan jaringan saat memuat ulasan.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const el = dialogRef.current;
    if (!el) return;
    if (rumpunId) {
      if (!el.open) el.showModal();
      fetchUlasan(rumpunId, false);
    } else if (el.open) {
      el.close();
    }
  }, [rumpunId]);

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose();
      }}
      className="m-auto w-[calc(100%-1.5rem)] max-w-3xl rounded-[20px] p-0 backdrop:bg-black/40"
      style={{
        backgroundColor: 'var(--paper-card)',
        color: 'var(--ink)',
        boxShadow: 'var(--shadow-nav)',
      }}
    >
      <div className="flex max-h-[86dvh] flex-col">
        {/* Header Modal */}
        <div className="paper-dashed flex items-center justify-between gap-3 border-b px-5 py-4">
          <div className="min-w-0">
            <p className="text-[0.65625rem] font-bold tracking-[0.12em] uppercase text-[var(--ink-muted)]">
              Ulasan Jurusan {source ? `• ${source}` : ''}
            </p>
            <h2 className="heading-font truncate text-[1.125rem] font-bold text-[var(--ink)]">
              {jurusanName}
            </h2>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            {rumpunId && (
              <button
                type="button"
                disabled={loading}
                onClick={() => fetchUlasan(rumpunId, true)}
                className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--ink-soft)] hover:bg-[var(--paper-tint)]"
                title="Refresh dari sumber"
              >
                <RefreshCw size={15} className={loading ? 'animate-spin' : ''} />
              </button>
            )}
            {linkUlasan && (
              <a
                href={linkUlasan}
                target="_blank"
                rel="noopener noreferrer"
                className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--ink-soft)] hover:bg-[var(--paper-tint)]"
                title="Buka halaman sumber"
              >
                <ExternalLink size={15} />
              </a>
            )}
            <button
              type="button"
              onClick={onClose}
              className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--ink-soft)] hover:bg-[var(--paper-tint)]"
              aria-label="Tutup ulasan"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Body Accordion Ulasan */}
        <div className="flex-1 space-y-2.5 overflow-y-auto p-5">
          {loading && (
            <div className="flex items-center justify-center gap-2 py-12 text-[0.875rem] text-[var(--ink-muted)]">
              <Loader2 size={18} className="animate-spin" />
              Memuat ulasan jurusan...
            </div>
          )}

          {!loading && error && (
            <div
              className="rounded-[12px] p-4 text-[0.84375rem]"
              style={{ backgroundColor: 'var(--rose-bg)', color: 'var(--rose-text)' }}
            >
              {error}
            </div>
          )}

          {!loading && !error && cards.length === 0 && (
            <p className="py-8 text-center text-[0.875rem] text-[var(--ink-muted)]">
              Ulasan belum tersedia untuk jurusan ini.
            </p>
          )}

          {!loading &&
            cards.map((card, idx) => (
              <details
                key={idx}
                open={idx === 0}
                className="group overflow-hidden rounded-[14px]"
                style={{ backgroundColor: 'var(--paper-tint)' }}
              >
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3.5 text-left transition hover:opacity-90 [&::-webkit-details-marker]:hidden">
                  <span className="heading-font text-[0.9375rem] font-bold text-[var(--brand-600)]">
                    {card.title}
                  </span>
                  <ChevronDown
                    size={17}
                    className="shrink-0 text-[var(--ink-soft)] transition-transform duration-200 group-open:rotate-180"
                  />
                </summary>
                <div
                  className="paper-dashed space-y-2 border-t px-4 pt-3 pb-4 text-[0.84375rem] leading-relaxed text-[var(--ink)] [&_ol]:list-decimal [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:pl-5 [&_p]:mb-2"
                  style={{ borderColor: 'var(--paper-line)' }}
                  dangerouslySetInnerHTML={{ __html: card.html }}
                />
              </details>
            ))}
        </div>
      </div>
    </dialog>
  );
}