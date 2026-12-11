'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Compass,
  CalendarCheck,
  CheckCircle2,
  BookOpen,
  ClipboardList,
  Award,
  Plus,
  ChevronDown,
} from 'lucide-react';
import { InputProgressModal } from '@/components/InputProgressModal';

interface SiswaDetailProps {
  siswa: {
    id: number;
    nama: string;
    program: string | null;
    kelas: string | null;
    kurikulum: string | null;
    email: string | null;
    tanggal_masuk: string | null;
  };
  capaian: any[];
  tugas: any[];
  sikap: any[];
  catatan: any[];
  presensi: any[];
  riwayatTO: any[];
  soalList: any[];
}

export function SiswaDetailClient({
  siswa,
  capaian,
  tugas,
  sikap,
  catatan,
  presensi,
  riwayatTO,
  soalList,
}: SiswaDetailProps) {
  const [tab, setTab] = useState<'ringkasan' | 'capaian' | 'presensi' | 'to'>('ringkasan');
  const [selectedPaket, setSelectedPaket] = useState<string>(riwayatTO[0]?.paket_to || '');
  const [modalOpen, setModalOpen] = useState(false);

  function formatBulanLabel(ym: string) {
    if (!ym || ym === 'Lainnya') return 'Periode Lainnya';
    const [y, m] = ym.split('-');
    const date = new Date(Number(y), Number(m) - 1, 1);
    return isNaN(date.getTime())
      ? ym
      : new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric' }).format(date);
  }

  // --- AGREGASI PRESENSI ---
  const presensiStats = useMemo(() => {
    const total = presensi.length;
    const hadir = presensi.filter((p) => String(p.status).toLowerCase() === 'hadir').length;
    const izin = presensi.filter((p) => String(p.status).toLowerCase() === 'izin').length;
    const sakit = presensi.filter((p) => String(p.status).toLowerCase() === 'sakit').length;
    const alpha = total - hadir - izin - sakit;

    const byBulan = new Map<string, { total: number; hadir: number }>();
    const byMapel = new Map<string, { total: number; hadir: number }>();
    const bySesi = new Map<string, { total: number; hadir: number }>();

    presensi.forEach((p) => {
      const isHadir = String(p.status).toLowerCase() === 'hadir' ? 1 : 0;
      const bln = p.tanggal ? String(p.tanggal).slice(0, 7) : 'Lainnya';
      const mpl = p.mapel || 'Umum';
      const ssi = p.sesi || 'Lainnya';

      const b = byBulan.get(bln) || { total: 0, hadir: 0 };
      b.total++;
      b.hadir += isHadir;
      byBulan.set(bln, b);

      const m = byMapel.get(mpl) || { total: 0, hadir: 0 };
      m.total++;
      m.hadir += isHadir;
      byMapel.set(mpl, m);

      const s = bySesi.get(ssi) || { total: 0, hadir: 0 };
      s.total++;
      s.hadir += isHadir;
      bySesi.set(ssi, s);
    });

    return {
      total,
      hadir,
      izin,
      sakit,
      alpha,
      pct: total ? Math.round((hadir / total) * 100) : 0,
      byBulan: Array.from(byBulan.entries()).sort(),
      byMapel: Array.from(byMapel.entries()).sort((a, b) => b[1].total - a[1].total),
      bySesi: Array.from(bySesi.entries()).sort(),
    };
  }, [presensi]);

  // --- AGREGASI CAPAIAN & TUGAS ---
  const avgCapaian = useMemo(() => {
    const valid = capaian.filter((c) => c.nilai !== null);
    if (!valid.length) return null;
    return (valid.reduce((a, b) => a + Number(b.nilai), 0) / valid.length).toFixed(1);
  }, [capaian]);

  const tugasSelesai = useMemo(
    () => tugas.filter((t) => t.tanggal_kumpul || (t.nilai !== null && t.nilai !== undefined)).length,
    [tugas]
  );

  // --- GROUPING ACCORDION: BULAN -> MAPEL ---
  const capaianGrouped = useMemo(() => {
    const byBulan = new Map<string, Map<string, any[]>>();
    capaian.forEach((c) => {
      const bln = c.periode ? String(c.periode).slice(0, 7) : 'Lainnya';
      const mpl = c.mapel || 'Umum';
      if (!byBulan.has(bln)) byBulan.set(bln, new Map());
      const mapelMap = byBulan.get(bln)!;
      if (!mapelMap.has(mpl)) mapelMap.set(mpl, []);
      mapelMap.get(mpl)!.push(c);
    });
    return Array.from(byBulan.entries()).sort(([a], [b]) => b.localeCompare(a));
  }, [capaian]);

  const tugasGrouped = useMemo(() => {
    const byBulan = new Map<string, Map<string, any[]>>();
    tugas.forEach((t) => {
      const bln = t.tanggal_akhir ? String(t.tanggal_akhir).slice(0, 7) : 'Lainnya';
      const mpl = t.mapel || 'Umum';
      if (!byBulan.has(bln)) byBulan.set(bln, new Map());
      const mapelMap = byBulan.get(bln)!;
      if (!mapelMap.has(mpl)) mapelMap.set(mpl, []);
      mapelMap.get(mpl)!.push(t);
    });
    return Array.from(byBulan.entries()).sort(([a], [b]) => b.localeCompare(a));
  }, [tugas]);

  // --- ANALITIK TO PER MATERI ---
  const activeTO = useMemo(
    () => riwayatTO.find((r) => r.paket_to === selectedPaket) || riwayatTO[0] || null,
    [riwayatTO, selectedPaket]
  );

  const materiAnalysis = useMemo(() => {
    if (!activeTO?.pengerjaan) return [];
    const pengerjaan = activeTO.pengerjaan as Record<string, number>;
    const soalMap = new Map(soalList.map((s) => [String(s.id), s]));
    const grouped = new Map<string, { subtes: string; materi: string; benar: number; total: number }>();

    Object.entries(pengerjaan).forEach(([soalId, val]) => {
      const soal = soalMap.get(soalId);
      if (!soal) return;
      const key = `${soal.subtes_akronim || soal.subtes}::${soal.materi || 'Umum'}`;
      const curr = grouped.get(key) || {
        subtes: soal.subtes_akronim || soal.subtes || '-',
        materi: soal.materi || 'Umum',
        benar: 0,
        total: 0,
      };
      curr.total += 1;
      if (Number(val) === 1) curr.benar += 1;
      grouped.set(key, curr);
    });

    return Array.from(grouped.values()).sort((a, b) => a.benar / a.total - b.benar / b.total);
  }, [activeTO, soalList]);

  return (
    <div className="space-y-5">
      {/* Top Breadcrumb & Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="paper-nav flex h-9 w-9 items-center justify-center rounded-full text-[var(--ink-soft)] transition hover:text-[var(--ink)]"
            aria-label="Kembali ke daftar siswa"
          >
            <ArrowLeft size={18} />
          </Link>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="heading-font text-[1.3125rem] font-bold text-[var(--ink)]">
                {siswa.nama}
              </h1>
              <span
                className="rounded-full px-2.5 py-0.5 text-[0.71875rem] font-semibold"
                style={{ backgroundColor: 'var(--brand-50)', color: 'var(--brand-600)' }}
              >
                {siswa.kelas || '-'}
              </span>
            </div>
            <p className="text-[0.8125rem] text-[var(--ink-soft)]">
              {siswa.program || '-'} • Kurikulum {siswa.kurikulum === 'k13' ? 'K13' : 'Merdeka'} • ID {siswa.id}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="flex items-center gap-1.5 rounded-full px-4 py-2 text-[0.8125rem] font-semibold transition"
            style={{
              backgroundColor: 'var(--paper-card)',
              color: 'var(--ink)',
              boxShadow: 'var(--shadow-paper)',
            }}
          >
            <Plus size={16} />
            Input Data
          </button>
          <Link
            href={`/konsultasi?siswaId=${siswa.id}`}
            className="flex items-center gap-1.5 rounded-full px-4 py-2 text-[0.8125rem] font-semibold transition"
            style={{
              backgroundColor: 'var(--mango-500)',
              color: 'var(--ink-on-accent)',
              boxShadow: 'var(--shadow-cta-mango)',
            }}
          >
            <Compass size={16} />
            Konsultasi PTN/Sekdin
          </Link>
          <Link
            href={`/action-plan?siswaId=${siswa.id}`}
            className="flex items-center gap-1.5 rounded-full px-4 py-2 text-[0.8125rem] font-semibold transition"
            style={{ backgroundColor: 'var(--brand-50)', color: 'var(--brand-600)' }}
          >
            <CalendarCheck size={16} />
            Action Plan
          </Link>
          <Link
            href={`/report/${siswa.id}?section=report`}
            className="flex items-center gap-1.5 rounded-full px-4 py-2 text-[0.8125rem] font-semibold transition"
            style={{ backgroundColor: 'var(--sage-bg)', color: 'var(--sage-text)' }}
          >
            Export PDF
          </Link>
        </div>
      </div>

      {/* 4 KPI Summary Cards */}
      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <div className="paper-card p-4">
          <div className="flex items-center justify-between text-[0.75rem] font-semibold text-[var(--ink-muted)]">
            <span>Kehadiran</span>
            <CheckCircle2 size={16} style={{ color: 'var(--sage-dot)' }} />
          </div>
          <p className="numeral-font tabular-nums mt-1.5 text-[1.375rem] font-bold text-[var(--ink)]">
            {presensiStats.pct}%
          </p>
          <p className="mt-1 text-[0.75rem] text-[var(--ink-muted)]">
            {presensiStats.hadir} dari {presensiStats.total} sesi
          </p>
        </div>

        <div className="paper-card p-4">
          <div className="flex items-center justify-between text-[0.75rem] font-semibold text-[var(--ink-muted)]">
            <span>Rata-rata Capaian</span>
            <BookOpen size={16} style={{ color: 'var(--brand-600)' }} />
          </div>
          <p className="numeral-font tabular-nums mt-1.5 text-[1.375rem] font-bold text-[var(--ink)]">
            {avgCapaian ?? '-'}
          </p>
          <p className="mt-1 text-[0.75rem] text-[var(--ink-muted)]">{capaian.length} materi dinilai</p>
        </div>

        <div className="paper-card p-4">
          <div className="flex items-center justify-between text-[0.75rem] font-semibold text-[var(--ink-muted)]">
            <span>Tugas Selesai</span>
            <ClipboardList size={16} style={{ color: 'var(--mango-600)' }} />
          </div>
          <p className="numeral-font tabular-nums mt-1.5 text-[1.375rem] font-bold text-[var(--ink)]">
            {tugasSelesai}/{tugas.length}
          </p>
          <p className="mt-1 text-[0.75rem] text-[var(--ink-muted)]">Rekap tugas harian</p>
        </div>

        <div className="paper-card p-4">
          <div className="flex items-center justify-between text-[0.75rem] font-semibold text-[var(--ink-muted)]">
            <span>Try Out Diikuti</span>
            <Award size={16} style={{ color: 'var(--lavender-dot)' }} />
          </div>
          <p className="numeral-font tabular-nums mt-1.5 text-[1.375rem] font-bold text-[var(--ink)]">
            {riwayatTO.length} Paket
          </p>
          <p className="mt-1 text-[0.75rem] text-[var(--ink-muted)]">
            {activeTO?.paket_to || 'Belum ada data TO'}
          </p>
        </div>
      </div>

      {/* Sub-Tabs */}
      <div data-no-swipe className="flex gap-2 overflow-x-auto pb-1">
        {[
          { id: 'ringkasan', label: 'Sikap & Catatan' },
          { id: 'capaian', label: `Capaian (${capaian.length}) & Tugas (${tugas.length})` },
          { id: 'presensi', label: `Presensi (${presensi.length})` },
          { id: 'to', label: `Analitik TO (${riwayatTO.length})` },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id as 'ringkasan' | 'capaian' | 'presensi' | 'to')}
            className="min-h-[36px] shrink-0 rounded-full px-4 text-[0.8125rem] font-semibold transition"
            style={{
              backgroundColor: tab === t.id ? 'var(--brand-solid)' : 'var(--paper-card)',
              color: tab === t.id ? '#FFFFFF' : 'var(--ink-soft)',
              boxShadow: 'var(--shadow-paper)',
            }}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB 1: SIKAP, KEAKTIFAN, & CATATAN */}
      {tab === 'ringkasan' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <section className="paper-card p-5 lg:col-span-5">
            <h2 className="heading-font text-[1rem] font-bold text-[var(--ink)]">Sikap & Keaktifan</h2>
            <div className="mt-3 divide-y divide-dashed" style={{ borderColor: 'var(--paper-line)' }}>
              {sikap.map((sk) => (
                <div key={sk.logs_id} className="py-3">
                  <p className="text-[0.75rem] font-semibold text-[var(--ink-muted)]">
                    Periode {sk.periode || '-'} (Kelas {sk.kelas || '-'})
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2 text-[0.8125rem]">
                    <span
                      className="rounded-full px-3 py-1 font-semibold"
                      style={{ backgroundColor: 'var(--sage-bg)', color: 'var(--sage-text)' }}
                    >
                      Sikap: {sk.sikap_kategori} ({sk.sikap_predikat})
                    </span>
                    <span
                      className="rounded-full px-3 py-1 font-semibold"
                      style={{ backgroundColor: 'var(--brand-50)', color: 'var(--brand-600)' }}
                    >
                      Keaktifan: {sk.keaktifan_kategori} ({sk.keaktifan_predikat})
                    </span>
                  </div>
                </div>
              ))}
              {sikap.length === 0 && (
                <p className="py-4 text-[0.84375rem] text-[var(--ink-muted)]">
                  Belum ada data sikap & keaktifan.
                </p>
              )}
            </div>
          </section>

          <section className="paper-card p-5 lg:col-span-7">
            <h2 className="heading-font text-[1rem] font-bold text-[var(--ink)]">Catatan Perkembangan</h2>
            <div className="mt-3 space-y-3">
              {catatan
                .filter((c) => c.catatan)
                .map((c) => (
                  <div
                    key={c.logs_id}
                    className="rounded-[12px] p-4"
                    style={{ backgroundColor: 'var(--paper-tint)' }}
                  >
                    <p className="text-[0.71875rem] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                      Periode {c.periode || '-'} • Kelas {c.kelas || '-'}
                    </p>
                    <p className="mt-1.5 text-[0.875rem] leading-relaxed text-[var(--ink)]">{c.catatan}</p>
                  </div>
                ))}
              {catatan.filter((c) => c.catatan).length === 0 && (
                <p className="py-4 text-[0.84375rem] text-[var(--ink-muted)]">
                  Belum ada catatan wali kelas.
                </p>
              )}
            </div>
          </section>
        </div>
      )}

      {/* TAB 2: CAPAIAN & TUGAS (ACCORDION PER BULAN -> MAPEL) */}
      {tab === 'capaian' && (
        <div className="space-y-6">
          {/* Accordion Capaian Materi */}
          <section className="space-y-3">
            <h2 className="heading-font text-[1.0625rem] font-bold text-[var(--ink)]">
              Capaian Materi (Per Bulan & Mapel)
            </h2>
            {capaianGrouped.length === 0 && (
              <div className="paper-card p-5 text-[0.84375rem] text-[var(--ink-muted)]">
                Belum ada data capaian materi.
              </div>
            )}
            {capaianGrouped.map(([bulan, mapelMap], bIdx) => (
              <details key={bulan} open={bIdx === 0} className="paper-card group overflow-hidden">
                <summary className="flex cursor-pointer list-none items-center justify-between px-5 py-3.5 font-semibold text-[var(--ink)]">
                  <span>{formatBulanLabel(bulan)}</span>
                  <div className="flex items-center gap-2 text-[0.78125rem] text-[var(--ink-muted)]">
                    <span>{mapelMap.size} Mapel</span>
                    <ChevronDown size={16} className="transition-transform group-open:rotate-180" />
                  </div>
                </summary>
                <div className="paper-dashed space-y-2.5 border-t p-4">
                  {Array.from(mapelMap.entries()).map(([mapel, items]) => (
                    <details
                      key={mapel}
                      className="rounded-[12px]"
                      style={{ backgroundColor: 'var(--paper-tint)' }}
                    >
                      <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-2.5 text-[0.84375rem] font-semibold text-[var(--ink)]">
                        <span>{mapel}</span>
                        <span
                          className="tabular-nums rounded-full px-2.5 py-0.5 text-[0.71875rem]"
                          style={{ backgroundColor: 'var(--paper-card)', color: 'var(--brand-600)' }}
                        >
                          {items.length} Materi
                        </span>
                      </summary>
                      <div
                        className="divide-y divide-dashed px-4 pb-3"
                        style={{ borderColor: 'var(--paper-line)' }}
                      >
                        {items.map((c) => (
                          <div
                            key={c.logs_id}
                            className="flex items-start justify-between gap-3 py-2.5 text-[0.8125rem]"
                          >
                            <div>
                              <p className="font-semibold text-[var(--ink)]">{c.materi}</p>
                              {c.deskripsi && <p className="mt-0.5 text-[var(--ink-soft)]">{c.deskripsi}</p>}
                            </div>
                            <span
                              className="tabular-nums shrink-0 rounded-full px-2.5 py-0.5 font-bold"
                              style={{ backgroundColor: 'var(--brand-50)', color: 'var(--brand-600)' }}
                            >
                              {c.nilai ?? '-'} ({c.predikat || '-'})
                            </span>
                          </div>
                        ))}
                      </div>
                    </details>
                  ))}
                </div>
              </details>
            ))}
          </section>

          {/* Accordion Rekap Tugas */}
          <section className="space-y-3">
            <h2 className="heading-font text-[1.0625rem] font-bold text-[var(--ink)]">
              Rekap Tugas (Per Bulan & Mapel)
            </h2>
            {tugasGrouped.length === 0 && (
              <div className="paper-card p-5 text-[0.84375rem] text-[var(--ink-muted)]">
                Belum ada data tugas.
              </div>
            )}
            {tugasGrouped.map(([bulan, mapelMap], bIdx) => (
              <details key={bulan} open={bIdx === 0} className="paper-card group overflow-hidden">
                <summary className="flex cursor-pointer list-none items-center justify-between px-5 py-3.5 font-semibold text-[var(--ink)]">
                  <span>{formatBulanLabel(bulan)}</span>
                  <div className="flex items-center gap-2 text-[0.78125rem] text-[var(--ink-muted)]">
                    <span>{mapelMap.size} Mapel</span>
                    <ChevronDown size={16} className="transition-transform group-open:rotate-180" />
                  </div>
                </summary>
                <div className="paper-dashed space-y-2.5 border-t p-4">
                  {Array.from(mapelMap.entries()).map(([mapel, items]) => (
                    <details
                      key={mapel}
                      className="rounded-[12px]"
                      style={{ backgroundColor: 'var(--paper-tint)' }}
                    >
                      <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-2.5 text-[0.84375rem] font-semibold text-[var(--ink)]">
                        <span>{mapel}</span>
                        <span
                          className="tabular-nums rounded-full px-2.5 py-0.5 text-[0.71875rem]"
                          style={{ backgroundColor: 'var(--paper-card)', color: 'var(--brand-600)' }}
                        >
                          {items.length} Tugas
                        </span>
                      </summary>
                      <div
                        className="divide-y divide-dashed px-4 pb-3"
                        style={{ borderColor: 'var(--paper-line)' }}
                      >
                        {items.map((t) => (
                          <div
                            key={t.logs_id}
                            className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-[0.8125rem]"
                          >
                            <div>
                              <p className="font-semibold text-[var(--ink)]">{t.materi}</p>
                              <p className="tabular-nums text-[0.75rem] text-[var(--ink-muted)]">
                                Tenggat: {t.tanggal_akhir || '-'} • Kumpul: {t.tanggal_kumpul || '-'}
                              </p>
                            </div>
                            <div className="flex items-center gap-2">
                              <span
                                className="rounded-full px-2.5 py-0.5 text-[0.71875rem] font-semibold"
                                style={{
                                  backgroundColor: String(t.status).toLowerCase().includes('terlambat')
                                    ? 'var(--butter-bg)'
                                    : 'var(--sage-bg)',
                                  color: String(t.status).toLowerCase().includes('terlambat')
                                    ? 'var(--butter-text)'
                                    : 'var(--sage-text)',
                                }}
                              >
                                {t.status || '-'}
                              </span>
                              <span className="tabular-nums font-bold text-[var(--ink)]">
                                {t.nilai ?? '-'} ({t.predikat || '-'})
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </details>
                  ))}
                </div>
              </details>
            ))}
          </section>
        </div>
      )}

      {/* TAB 3: PRESENSI */}
      {tab === 'presensi' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          <section className="paper-card p-5">
            <h2 className="heading-font text-[1rem] font-bold text-[var(--ink)]">Per Bulan</h2>
            <div className="mt-3 space-y-2.5">
              {presensiStats.byBulan.map(([bln, v]) => (
                <div key={bln} className="flex items-center justify-between text-[0.84375rem]">
                  <span className="tabular-nums font-medium text-[var(--ink)]">{bln}</span>
                  <span className="tabular-nums text-[var(--ink-soft)]">
                    {v.hadir}/{v.total} ({Math.round((v.hadir / v.total) * 100)}%)
                  </span>
                </div>
              ))}
            </div>
          </section>

          <section className="paper-card p-5">
            <h2 className="heading-font text-[1rem] font-bold text-[var(--ink)]">Per Sesi</h2>
            <div className="mt-3 space-y-2.5">
              {presensiStats.bySesi.map(([ssi, v]) => (
                <div key={ssi} className="flex items-center justify-between text-[0.84375rem]">
                  <span className="font-medium text-[var(--ink)]">{ssi}</span>
                  <span className="tabular-nums text-[var(--ink-soft)]">
                    {v.hadir}/{v.total} ({Math.round((v.hadir / v.total) * 100)}%)
                  </span>
                </div>
              ))}
            </div>
          </section>

          <section className="paper-card p-5">
            <h2 className="heading-font text-[1rem] font-bold text-[var(--ink)]">Per Mapel</h2>
            <div className="mt-3 max-h-[260px] space-y-2.5 overflow-y-auto pr-1">
              {presensiStats.byMapel.map(([mpl, v]) => (
                <div key={mpl} className="flex items-center justify-between text-[0.84375rem]">
                  <span className="truncate pr-2 font-medium text-[var(--ink)]">{mpl}</span>
                  <span className="tabular-nums shrink-0 text-[var(--ink-soft)]">
                    {v.hadir}/{v.total} ({Math.round((v.hadir / v.total) * 100)}%)
                  </span>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* TAB 4: ANALITIK TRY OUT */}
      {tab === 'to' && (
        <div className="space-y-5">
          {riwayatTO.length === 0 ? (
            <div className="paper-card p-6 text-center text-[0.875rem] text-[var(--ink-muted)]">
              Belum ada riwayat Try Out untuk siswa ini.
            </div>
          ) : (
            <>
              <div className="paper-card flex flex-wrap items-center justify-between gap-3 p-4">
                <div className="flex flex-wrap gap-2">
                  {riwayatTO.map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => setSelectedPaket(r.paket_to)}
                      className="rounded-full px-3.5 py-1.5 text-[0.78125rem] font-semibold transition"
                      style={{
                        backgroundColor: activeTO?.id === r.id ? 'var(--brand-solid)' : 'var(--paper-tint)',
                        color: activeTO?.id === r.id ? '#FFFFFF' : 'var(--ink-soft)',
                      }}
                    >
                      {r.paket_to} ({r.jenis_to})
                    </button>
                  ))}
                </div>
                <span className="tabular-nums text-[0.8125rem] font-semibold text-[var(--ink-soft)]">
                  Total Benar: {activeTO?.total_benar ?? 0} soal
                </span>
              </div>

              {/* Skor per Subtes */}
              {activeTO?.skor && (
                <div className="paper-card p-5">
                  <h2 className="heading-font text-[1rem] font-bold text-[var(--ink)]">
                    Rincian Skor — {activeTO.paket_to}
                  </h2>
                  <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                    {Object.entries(activeTO.skor as Record<string, number>).map(([k, v]) => (
                      <div
                        key={k}
                        className="rounded-[12px] p-3"
                        style={{ backgroundColor: 'var(--paper-tint)' }}
                      >
                        <p className="text-[0.71875rem] font-bold uppercase text-[var(--ink-muted)]">
                          {k.replace('_', ' ')}
                        </p>
                        <p className="numeral-font tabular-nums mt-1 text-[1.25rem] font-bold text-[var(--ink)]">
                          {Number(v).toFixed(2)}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Akurasi per Materi */}
              <div className="paper-card p-5">
                <h2 className="heading-font text-[1rem] font-bold text-[var(--ink)]">
                  Akurasi per Materi (Diurutkan dari Prioritas Perbaikan)
                </h2>
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full text-left text-[0.84375rem]">
                    <thead>
                      <tr className="paper-dashed border-b text-[0.71875rem] uppercase text-[var(--ink-muted)]">
                        <th className="py-2 pr-3">Subtes</th>
                        <th className="py-2 pr-3">Materi</th>
                        <th className="py-2 pr-3">Benar / Soal</th>
                        <th className="py-2 text-right">Akurasi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-dashed" style={{ borderColor: 'var(--paper-line)' }}>
                      {materiAnalysis.map((m, idx) => {
                        const pct = Math.round((m.benar / m.total) * 100);
                        return (
                          <tr key={idx}>
                            <td className="py-2.5 pr-3 font-semibold text-[var(--brand-600)]">{m.subtes}</td>
                            <td className="py-2.5 pr-3 text-[var(--ink)]">{m.materi}</td>
                            <td className="tabular-nums py-2.5 pr-3 text-[var(--ink-soft)]">
                              {m.benar} / {m.total}
                            </td>
                            <td className="tabular-nums py-2.5 text-right">
                              <span
                                className="rounded-full px-2.5 py-0.5 text-[0.75rem] font-semibold"
                                style={{
                                  backgroundColor:
                                    pct >= 70
                                      ? 'var(--sage-bg)'
                                      : pct >= 45
                                      ? 'var(--butter-bg)'
                                      : 'var(--rose-bg)',
                                  color:
                                    pct >= 70
                                      ? 'var(--sage-text)'
                                      : pct >= 45
                                      ? 'var(--butter-text)'
                                      : 'var(--rose-text)',
                                }}
                              >
                                {pct}%
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                      {materiAnalysis.length === 0 && (
                        <tr>
                          <td colSpan={4} className="py-5 text-center text-[var(--ink-muted)]">
                            Data master soal (<code>soal_id</code>) untuk paket ini belum diimpor.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* Modal Input Data untuk 1 Siswa */}
      <InputProgressModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={`Input Data — ${siswa.nama}`}
        kelas={siswa.kelas || undefined}
        students={[{ id: siswa.id, nama: siswa.nama, kelas: siswa.kelas }]}
      />
    </div>
  );
}