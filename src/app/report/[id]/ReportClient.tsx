'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Printer,
  ArrowLeft,
  CheckCircle2,
  BookOpen,
  ClipboardList,
  Award,
  Calendar,
  FileText,
} from 'lucide-react';
import {
  SnbtComparisonCharts,
  ScoreTargetComparisonChart,
} from '@/app/konsultasi/KonsultasiCharts';

type ExportMode = 'all' | 'report' | 'konsultasi' | 'action-plan';

function formatBulanIndo(ym: string) {
  if (!ym || !ym.includes('-')) return ym || 'Lainnya';
  const [y, m] = ym.split('-');
  const d = new Date(Number(y), Number(m) - 1, 1);
  return isNaN(d.getTime())
    ? ym
    : new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric' }).format(d);
}

function calcKeketatan(kuota?: number | null, peminat?: number | null) {
  if (!kuota || !peminat || peminat === 0) return null;
  return Number(((kuota / peminat) * 100).toFixed(2));
}

function formatRp(n?: number | null) {
  if (!n) return '-';
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(n);
}

function PrintLogo({ src, label }: { src?: string | null; label: string }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) {
    return (
      <div
        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[8px] text-[0.625rem] font-bold"
        style={{ backgroundColor: 'var(--brand-100)', color: 'var(--brand-600)' }}
      >
        {(label || '?').slice(0, 3).toUpperCase()}
      </div>
    );
  }
  return (
    <img
      src={src}
      alt={label}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="h-7 w-7 shrink-0 rounded-[8px] object-contain p-0.5"
      style={{ backgroundColor: '#F8FAFC' }}
    />
  );
}

export function ReportClient({
  initialSection,
  siswa,
  waliNama,
  capaian,
  tugas,
  sikap,
  catatan,
  presensi,
  riwayatTO,
  soalList,
  konsultasiSesi,
  konsultasiPilihan,
  materiUjian,
  actionPlan,
  actionItems,
}: {
  initialSection: ExportMode;
  siswa: any;
  waliNama: string;
  capaian: any[];
  tugas: any[];
  sikap: any[];
  catatan: any[];
  presensi: any[];
  riwayatTO: any[];
  soalList: any[];
  konsultasiSesi: any;
  konsultasiPilihan: any[];
  materiUjian: { id: string; nama_materi: string }[];
  actionPlan: any;
  actionItems: any[];
}) {
  const [mode, setMode] = useState<ExportMode>(initialSection);

  const showReport = mode === 'all' || mode === 'report';
  const showKonsultasi = mode === 'all' || mode === 'konsultasi';
  const showActionPlan = mode === 'all' || mode === 'action-plan';

  const materiMap = useMemo(
    () => new Map(materiUjian.map((m) => [m.id, m.nama_materi])),
    [materiUjian]
  );

  // --- AGREGASI REPORT PROGRESS ---
  const presensiStats = useMemo(() => {
    const total = presensi.length;
    const hadir = presensi.filter((p) => String(p.status).toLowerCase() === 'hadir').length;
    const byBulan = new Map<string, { total: number; hadir: number }>();
    const byMapel = new Map<string, { total: number; hadir: number }>();
    presensi.forEach((p) => {
      const ok = String(p.status).toLowerCase() === 'hadir' ? 1 : 0;
      const bln = p.tanggal ? String(p.tanggal).slice(0, 7) : 'Lainnya';
      const mpl = p.mapel || 'Umum';
      const b = byBulan.get(bln) || { total: 0, hadir: 0 };
      b.total++; b.hadir += ok;
      byBulan.set(bln, b);
      const m = byMapel.get(mpl) || { total: 0, hadir: 0 };
      m.total++; m.hadir += ok;
      byMapel.set(mpl, m);
    });
    return {
      total,
      hadir,
      pct: total ? Math.round((hadir / total) * 100) : 0,
      byBulan: Array.from(byBulan.entries()).sort(),
      byMapel: Array.from(byMapel.entries()).sort((a, b) => b[1].total - a[1].total),
    };
  }, [presensi]);

  const avgCapaian = useMemo(() => {
    const valid = capaian.filter((c) => c.nilai !== null);
    if (!valid.length) return null;
    return (valid.reduce((a, b) => a + Number(b.nilai), 0) / valid.length).toFixed(1);
  }, [capaian]);

  const tugasSelesai = useMemo(
    () => tugas.filter((t) => t.tanggal_kumpul || (t.nilai !== null && t.nilai !== undefined)).length,
    [tugas]
  );

  const capaianByBulan = useMemo(() => {
    const map = new Map<string, any[]>();
    capaian.forEach((c) => {
      const bln = c.periode ? String(c.periode).slice(0, 7) : 'Lainnya';
      const arr = map.get(bln) || [];
      arr.push(c);
      map.set(bln, arr);
    });
    return Array.from(map.entries()).sort(([a], [b]) => b.localeCompare(a));
  }, [capaian]);

  // --- TO TERAKHIR & MATERI TERLEMAH ---
  const lastUTBKRow = useMemo(() => riwayatTO.find((r) => r.jenis_to === 'UTBK' && r.skor), [riwayatTO]);
  const lastSKDRow = useMemo(() => riwayatTO.find((r) => r.jenis_to === 'SKD' && r.skor), [riwayatTO]);
  const lastUTBK = (lastUTBKRow?.skor as Record<string, number>) || null;
  const lastSKD = (lastSKDRow?.skor as Record<string, number>) || null;
  const utbkAvg = lastUTBK?.rata_rata ?? lastUTBK?.average ?? null;
  const skdTotal = lastSKD?.total ?? lastSKD?.rata_rata ?? null;

  const materiAnalysis = useMemo(() => {
    const latest = riwayatTO[0];
    if (!latest?.pengerjaan) return [];
    const soalMap = new Map(soalList.map((s) => [String(s.id), s]));
    const grouped = new Map<string, { subtes: string; materi: string; benar: number; total: number }>();
    Object.entries(latest.pengerjaan as Record<string, number>).forEach(([sid, val]) => {
      const s = soalMap.get(sid);
      if (!s) return;
      const key = `${s.subtes_akronim || s.subtes}::${s.materi || 'Umum'}`;
      const cur = grouped.get(key) || {
        subtes: s.subtes_akronim || s.subtes || '-',
        materi: s.materi || 'Umum',
        benar: 0,
        total: 0,
      };
      cur.total++;
      if (Number(val) === 1) cur.benar++;
      grouped.set(key, cur);
    });
    return Array.from(grouped.values()).sort((a, b) => a.benar / a.total - b.benar / b.total);
  }, [riwayatTO, soalList]);

  // --- HYDRATE PILIHAN KONSULTASI ---
  const snbpChoices = konsultasiPilihan.filter((p) => p.jalur === 'snbp');
  const snbtChoices = konsultasiPilihan.filter((p) => p.jalur === 'snbt');
  const mandiriChoices = konsultasiPilihan.filter((p) => p.jalur === 'mandiri');
  const sekdinChoices = konsultasiPilihan.filter((p) => p.jalur === 'sekdin');

  // --- GROUPING ACTION PLAN PER BULAN ---
  const actionByBulan = useMemo(() => {
    const map = new Map<string, any[]>();
    actionItems.forEach((it) => {
      const arr = map.get(it.bulan) || [];
      arr.push(it);
      map.set(it.bulan, arr);
    });
    return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [actionItems]);

  function handlePrint() {
    const labelMap: Record<ExportMode, string> = {
      all: 'Laporan Lengkap',
      report: 'Report Progress',
      konsultasi: 'Hasil Konsultasi',
      'action-plan': 'Action Plan',
    };
    const prevTitle = document.title;
    document.title = `${labelMap[mode]} - ${siswa.nama} (${siswa.kelas || '-'})`;
    window.print();
    setTimeout(() => {
      document.title = prevTitle;
    }, 500);
  }

  const tanggalCetak = new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date());

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      {/* =========================================================
          TOOLBAR KONTROL EXPORT (TIDAK IKUT TERCETAK)
         ========================================================= */}
      <div className="no-print paper-card flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/siswa/${siswa.id}`}
            className="flex h-9 w-9 items-center justify-center rounded-full text-[var(--ink-soft)] hover:bg-[var(--paper-tint)]"
            aria-label="Kembali ke detail siswa"
          >
            <ArrowLeft size={18} />
          </Link>

          <div className="flex flex-wrap gap-1.5">
            {[
              { id: 'all', label: 'Gabungan Lengkap (3 Bagian)' },
              { id: 'report', label: 'Hanya Report Progress' },
              { id: 'konsultasi', label: 'Hanya Konsultasi' },
              { id: 'action-plan', label: 'Hanya Action Plan' },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setMode(opt.id as ExportMode)}
                className="rounded-full px-3.5 py-1.5 text-[0.78125rem] font-semibold transition"
                style={{
                  backgroundColor: mode === opt.id ? 'var(--brand-solid)' : 'var(--paper-tint)',
                  color: mode === opt.id ? '#FFFFFF' : 'var(--ink-soft)',
                }}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={handlePrint}
          className="flex items-center gap-2 rounded-full px-5 py-2 text-[0.84375rem] font-semibold transition"
          style={{
            backgroundColor: 'var(--mango-500)',
            color: 'var(--ink-on-accent)',
            boxShadow: 'var(--shadow-cta-mango)',
          }}
        >
          <Printer size={16} />
          Cetak / Simpan PDF
        </button>
      </div>

      {/* =========================================================
          KOP DOKUMEN & IDENTITAS SISWA (SELALU MUNCUL DI ATAS PDF)
         ========================================================= */}
      <section className="paper-card print-avoid-break p-6">
        <div className="paper-dashed flex flex-wrap items-start justify-between gap-4 border-b pb-4">
          <div className="flex items-center gap-3">
            <div
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[12px] text-[1.125rem] font-bold text-white"
              style={{ backgroundColor: 'var(--brand-solid)' }}
            >
              P
            </div>
            <div>
              <p className="text-[0.6875rem] font-bold tracking-[0.12em] uppercase text-[var(--brand-600)]">
                Bimbel Priority • Dokumen Resmi Perkembangan Siswa
              </p>
              <h1 className="heading-font text-[1.375rem] font-bold text-[var(--ink)]">
                {mode === 'all' && 'Laporan Progress, Konsultasi, & Action Plan'}
                {mode === 'report' && 'Laporan Progress Belajar Siswa'}
                {mode === 'konsultasi' && 'Laporan Hasil Konsultasi PTN & Kedinasan'}
                {mode === 'action-plan' && 'Dokumen Action Plan & Target Belajar'}
              </h1>
            </div>
          </div>
          <div className="text-right text-[0.78125rem] text-[var(--ink-muted)]">
            <p>Tanggal Cetak</p>
            <p className="font-semibold text-[var(--ink)]">{tanggalCetak}</p>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 text-[0.8125rem] sm:grid-cols-4">
          <div className="rounded-[10px] p-3" style={{ backgroundColor: 'var(--paper-tint)' }}>
            <p className="text-[0.6875rem] font-bold uppercase text-[var(--ink-muted)]">Nama Siswa</p>
            <p className="mt-0.5 font-bold text-[var(--ink)]">{siswa.nama}</p>
          </div>
          <div className="rounded-[10px] p-3" style={{ backgroundColor: 'var(--paper-tint)' }}>
            <p className="text-[0.6875rem] font-bold uppercase text-[var(--ink-muted)]">ID / Kelas</p>
            <p className="tabular-nums mt-0.5 font-bold text-[var(--ink)]">
              {siswa.id} • Kelas {siswa.kelas || '-'}
            </p>
          </div>
          <div className="rounded-[10px] p-3" style={{ backgroundColor: 'var(--paper-tint)' }}>
            <p className="text-[0.6875rem] font-bold uppercase text-[var(--ink-muted)]">Program</p>
            <p className="mt-0.5 font-bold text-[var(--ink)]">{siswa.program || '-'}</p>
          </div>
          <div className="rounded-[10px] p-3" style={{ backgroundColor: 'var(--paper-tint)' }}>
            <p className="text-[0.6875rem] font-bold uppercase text-[var(--ink-muted)]">Wali Kelas</p>
            <p className="mt-0.5 font-bold text-[var(--ink)]">{waliNama}</p>
          </div>
        </div>
      </section>

      {/* =========================================================
          BAGIAN 1: REPORT PROGRESS SISWA
         ========================================================= */}
      {showReport && (
        <div className="space-y-5">
          <div className="flex items-center gap-2">
            <FileText size={18} style={{ color: 'var(--brand-600)' }} />
            <h2 className="heading-font text-[1.125rem] font-bold text-[var(--ink)]">
              1. Ringkasan Progress & Capaian Belajar
            </h2>
          </div>

          {/* 4 KPI */}
          <div className="print-avoid-break grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="paper-card p-4">
              <div className="flex items-center justify-between text-[0.75rem] text-[var(--ink-muted)]">
                <span>Kehadiran</span>
                <CheckCircle2 size={15} style={{ color: 'var(--sage-dot)' }} />
              </div>
              <p className="numeral-font tabular-nums mt-1 text-[1.375rem] font-bold text-[var(--ink)]">
                {presensiStats.pct}%
              </p>
              <p className="text-[0.71875rem] text-[var(--ink-muted)]">
                {presensiStats.hadir} / {presensiStats.total} sesi
              </p>
            </div>
            <div className="paper-card p-4">
              <div className="flex items-center justify-between text-[0.75rem] text-[var(--ink-muted)]">
                <span>Rata-rata Capaian</span>
                <BookOpen size={15} style={{ color: 'var(--brand-600)' }} />
              </div>
              <p className="numeral-font tabular-nums mt-1 text-[1.375rem] font-bold text-[var(--ink)]">
                {avgCapaian ?? '-'}
              </p>
              <p className="text-[0.71875rem] text-[var(--ink-muted)]">{capaian.length} materi dinilai</p>
            </div>
            <div className="paper-card p-4">
              <div className="flex items-center justify-between text-[0.75rem] text-[var(--ink-muted)]">
                <span>Tugas Selesai</span>
                <ClipboardList size={15} style={{ color: 'var(--mango-700)' }} />
              </div>
              <p className="numeral-font tabular-nums mt-1 text-[1.375rem] font-bold text-[var(--ink)]">
                {tugasSelesai}/{tugas.length}
              </p>
              <p className="text-[0.71875rem] text-[var(--ink-muted)]">Ketuntasan tugas</p>
            </div>
            <div className="paper-card p-4">
              <div className="flex items-center justify-between text-[0.75rem] text-[var(--ink-muted)]">
                <span>Partisipasi TO</span>
                <Award size={15} style={{ color: 'var(--lavender-dot)' }} />
              </div>
              <p className="numeral-font tabular-nums mt-1 text-[1.375rem] font-bold text-[var(--ink)]">
                {riwayatTO.length} Paket
              </p>
              <p className="text-[0.71875rem] text-[var(--ink-muted)]">
                UTBK: {utbkAvg !== null ? Number(utbkAvg).toFixed(1) : '-'} | SKD: {skdTotal ?? '-'}
              </p>
            </div>
          </div>

          {/* Sikap & Catatan */}
          <div className="print-avoid-break grid grid-cols-1 gap-4 sm:grid-cols-12">
            <div className="paper-card p-5 sm:col-span-5">
              <h3 className="heading-font text-[0.9375rem] font-bold text-[var(--ink)]">
                Sikap & Keaktifan
              </h3>
              <div className="mt-3 space-y-2 text-[0.8125rem]">
                {sikap.slice(0, 4).map((sk) => (
                  <div key={sk.logs_id} className="rounded-[10px] p-2.5" style={{ backgroundColor: 'var(--paper-tint)' }}>
                    <p className="text-[0.71875rem] font-semibold text-[var(--ink-muted)]">
                      Periode {sk.periode || '-'}
                    </p>
                    <p className="mt-1">
                      Sikap: <strong>{sk.sikap_kategori} ({sk.sikap_predikat})</strong> • Keaktifan:{' '}
                      <strong>{sk.keaktifan_kategori} ({sk.keaktifan_predikat})</strong>
                    </p>
                  </div>
                ))}
                {sikap.length === 0 && <p className="text-[var(--ink-muted)]">Belum ada data.</p>}
              </div>
            </div>

            <div className="paper-card p-5 sm:col-span-7">
              <h3 className="heading-font text-[0.9375rem] font-bold text-[var(--ink)]">
                Catatan Perkembangan Wali Kelas
              </h3>
              <div className="mt-3 space-y-2.5 text-[0.8125rem]">
                {catatan.filter((c) => c.catatan).slice(0, 3).map((c) => (
                  <div key={c.logs_id} className="rounded-[10px] p-3" style={{ backgroundColor: 'var(--paper-tint)' }}>
                    <p className="text-[0.71875rem] font-bold uppercase text-[var(--ink-muted)]">
                      Periode {c.periode || '-'}
                    </p>
                    <p className="mt-1 leading-relaxed text-[var(--ink)]">{c.catatan}</p>
                  </div>
                ))}
                {catatan.filter((c) => c.catatan).length === 0 && (
                  <p className="text-[var(--ink-muted)]">Belum ada catatan wali kelas.</p>
                )}
              </div>
            </div>
          </div>

          {/* Rekap Presensi */}
          <div className="paper-card print-avoid-break grid grid-cols-1 gap-4 p-5 sm:grid-cols-2">
            <div>
              <h3 className="heading-font text-[0.9375rem] font-bold text-[var(--ink)]">
                Kehadiran per Bulan
              </h3>
              <div className="mt-2.5 space-y-1.5 text-[0.8125rem]">
                {presensiStats.byBulan.map(([bln, v]) => (
                  <div key={bln} className="flex justify-between">
                    <span>{formatBulanIndo(bln)}</span>
                    <span className="tabular-nums font-semibold">
                      {v.hadir}/{v.total} ({Math.round((v.hadir / v.total) * 100)}%)
                    </span>
                  </div>
                ))}
              </div>
            </div>
            <div>
              <h3 className="heading-font text-[0.9375rem] font-bold text-[var(--ink)]">
                Kehadiran per Mapel (Top 8)
              </h3>
              <div className="mt-2.5 space-y-1.5 text-[0.8125rem]">
                {presensiStats.byMapel.slice(0, 8).map(([mpl, v]) => (
                  <div key={mpl} className="flex justify-between">
                    <span className="truncate pr-2">{mpl}</span>
                    <span className="tabular-nums shrink-0 font-semibold">
                      {v.hadir}/{v.total} ({Math.round((v.hadir / v.total) * 100)}%)
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Ringkasan Capaian Materi per Bulan */}
          {capaianByBulan.length > 0 && (
            <div className="paper-card p-5 space-y-4">
              <h3 className="heading-font text-[0.9375rem] font-bold text-[var(--ink)]">
                Rincian Capaian Materi per Bulan
              </h3>
              {capaianByBulan.map(([bln, list]) => (
                <div key={bln} className="print-avoid-break space-y-2">
                  <p className="text-[0.78125rem] font-bold uppercase text-[var(--brand-600)]">
                    {formatBulanIndo(bln)}
                  </p>
                  <table className="w-full text-left text-[0.78125rem]">
                    <thead>
                      <tr className="paper-dashed border-b text-[0.6875rem] uppercase text-[var(--ink-muted)]">
                        <th className="py-1.5 pr-3">Mapel</th>
                        <th className="py-1.5 pr-3">Materi</th>
                        <th className="py-1.5 text-right">Nilai</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-dashed" style={{ borderColor: 'var(--paper-line)' }}>
                      {list.map((c) => (
                        <tr key={c.logs_id}>
                          <td className="py-1.5 pr-3 font-semibold">{c.mapel}</td>
                          <td className="py-1.5 pr-3 text-[var(--ink-soft)]">{c.materi}</td>
                          <td className="tabular-nums py-1.5 text-right font-bold">
                            {c.nilai ?? '-'} ({c.predikat || '-'})
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ))}
            </div>
          )}

          {/* Analitik TO Terakhir */}
          {riwayatTO.length > 0 && (
            <div className="paper-card print-avoid-break p-5 space-y-4">
              <h3 className="heading-font text-[0.9375rem] font-bold text-[var(--ink)]">
                Rekap Try Out & Prioritas Perbaikan Materi ({riwayatTO[0].paket_to})
              </h3>
              {riwayatTO[0].skor && (
                <div className="grid grid-cols-4 gap-2 text-center text-[0.78125rem]">
                  {Object.entries(riwayatTO[0].skor as Record<string, number>).map(([k, v]) => (
                    <div key={k} className="rounded-[10px] p-2.5" style={{ backgroundColor: 'var(--paper-tint)' }}>
                      <p className="text-[0.6875rem] font-bold uppercase text-[var(--ink-muted)]">
                        {k.replace('_', ' ')}
                      </p>
                      <p className="tabular-nums mt-0.5 text-[1rem] font-bold text-[var(--ink)]">
                        {Number(v).toFixed(1)}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              {materiAnalysis.length > 0 && (
                <table className="w-full text-left text-[0.78125rem]">
                  <thead>
                    <tr className="paper-dashed border-b text-[0.6875rem] uppercase text-[var(--ink-muted)]">
                      <th className="py-1.5 pr-3">Subtes</th>
                      <th className="py-1.5 pr-3">Materi (Prioritas Perbaikan)</th>
                      <th className="py-1.5 pr-3">Benar / Soal</th>
                      <th className="py-1.5 text-right">Akurasi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-dashed" style={{ borderColor: 'var(--paper-line)' }}>
                    {materiAnalysis.slice(0, 12).map((m, i) => {
                      const pct = Math.round((m.benar / m.total) * 100);
                      return (
                        <tr key={i}>
                          <td className="py-1.5 pr-3 font-semibold text-[var(--brand-600)]">{m.subtes}</td>
                          <td className="py-1.5 pr-3">{m.materi}</td>
                          <td className="tabular-nums py-1.5 pr-3">{m.benar}/{m.total}</td>
                          <td className="tabular-nums py-1.5 text-right font-bold">{pct}%</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          )}
        </div>
      )}

      {/* =========================================================
          BAGIAN 2: HASIL KONSULTASI PTN & SEKOLAH KEDINASAN
         ========================================================= */}
      {showKonsultasi && (
        <div className={`space-y-5 ${mode === 'all' ? 'print-page-break' : ''}`}>
          <h2 className="heading-font text-[1.125rem] font-bold text-[var(--ink)]">
            {mode === 'all' ? '2. Hasil Konsultasi PTN & Sekolah Kedinasan' : 'Hasil Konsultasi PTN & Sekolah Kedinasan'}
          </h2>

          {/* Highlight Skor UTBK & SKD */}
          <div className="print-avoid-break grid grid-cols-2 gap-3">
            <div className="rounded-[12px] p-4" style={{ backgroundColor: 'var(--brand-50)' }}>
              <p className="text-[0.6875rem] font-bold uppercase text-[var(--brand-600)]">
                Skor UTBK Terakhir {lastUTBKRow?.paket_to ? `• ${lastUTBKRow.paket_to}` : ''}
              </p>
              <p className="numeral-font tabular-nums mt-0.5 text-[1.5rem] font-bold text-[var(--brand-600)]">
                {utbkAvg !== null ? Number(utbkAvg).toFixed(1) : '-'}
              </p>
            </div>
            <div className="rounded-[12px] p-4" style={{ backgroundColor: 'var(--mango-50)' }}>
              <p className="text-[0.6875rem] font-bold uppercase text-[var(--mango-700)]">
                Skor SKD Terakhir {lastSKDRow?.paket_to ? `• ${lastSKDRow.paket_to}` : ''}
              </p>
              <p className="numeral-font tabular-nums mt-0.5 text-[1.5rem] font-bold text-[var(--mango-700)]">
                {skdTotal !== null ? Number(skdTotal).toFixed(0) : '-'}
              </p>
            </div>
          </div>

          {konsultasiPilihan.length === 0 ? (
            <div className="paper-card p-6 text-center text-[0.84375rem] text-[var(--ink-muted)]">
              Belum ada data pilihan konsultasi tersimpan untuk siswa ini.
            </div>
          ) : (
            <>
              {/* Tabel Pilihan SNBP */}
              {snbpChoices.length > 0 && (
                <div className="paper-card print-avoid-break p-5">
                  <h3 className="heading-font text-[0.9375rem] font-bold text-[var(--ink)]">
                    Pilihan PTN — Jalur SNBP
                  </h3>
                  <table className="mt-3 w-full text-left text-[0.78125rem]">
                    <thead>
                      <tr className="paper-dashed border-b text-[0.6875rem] uppercase text-[var(--ink-muted)]">
                        <th className="py-2 pr-3">Kampus & Prodi</th>
                        <th className="py-2 pr-3">Kuota 2026</th>
                        <th className="py-2 pr-3">Peminat 2025</th>
                        <th className="py-2 pr-3">Keketatan</th>
                        <th className="py-2">Mapel Pendukung</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-dashed" style={{ borderColor: 'var(--paper-line)' }}>
                      {snbpChoices.map((row: any) => {
                        const p = row.ptn_prodi;
                        const k = Array.isArray(p?.prodi_snbp_kuota) ? p.prodi_snbp_kuota[0] : p?.prodi_snbp_kuota;
                        const ketat = calcKeketatan(k?.kuota_2026, k?.peminat_2025);
                        const mapel = Array.isArray(p?.rumpun_jurusan?.mapel_pendukung_snbp_merdeka)
                          ? p.rumpun_jurusan.mapel_pendukung_snbp_merdeka.join(', ')
                          : '-';
                        return (
                          <tr key={row.id}>
                            <td className="py-2.5 pr-3">
                              <div className="flex items-center gap-2">
                                <PrintLogo src={p?.ptn_rows?.logo_link} label={p?.ptn_rows?.akronim || '-'} />
                                <span className="font-bold">
                                  {p?.ptn_rows?.akronim} — {p?.nama_prodi}
                                </span>
                              </div>
                            </td>
                            <td className="tabular-nums py-2.5 pr-3 font-semibold">{k?.kuota_2026 ?? '-'}</td>
                            <td className="tabular-nums py-2.5 pr-3">{k?.peminat_2025 ?? '-'}</td>
                            <td className="tabular-nums py-2.5 pr-3 font-semibold">{ketat !== null ? `${ketat}%` : '-'}</td>
                            <td className="py-2.5 text-[var(--ink-soft)]">{mapel}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Tabel & Grafik SNBT */}
              {snbtChoices.length > 0 && (
                <>
                  <div className="paper-card print-avoid-break p-5">
                    <h3 className="heading-font text-[0.9375rem] font-bold text-[var(--ink)]">
                      Pilihan PTN — Jalur SNBT
                    </h3>
                    <table className="mt-3 w-full text-left text-[0.78125rem]">
                      <thead>
                        <tr className="paper-dashed border-b text-[0.6875rem] uppercase text-[var(--ink-muted)]">
                          <th className="py-2 pr-3">Kampus & Prodi</th>
                          <th className="py-2 pr-3">Kuota 2026</th>
                          <th className="py-2 pr-3">Keketatan</th>
                          <th className="py-2 pr-3">Target Skor & Gap</th>
                          <th className="py-2">Subtes Prioritas</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-dashed" style={{ borderColor: 'var(--paper-line)' }}>
                        {snbtChoices.map((row: any) => {
                          const p = row.ptn_prodi;
                          const k = Array.isArray(p?.prodi_snbt_kuota) ? p.prodi_snbt_kuota[0] : p?.prodi_snbt_kuota;
                          const s = Array.isArray(p?.prodi_snbt_skor) ? p.prodi_snbt_skor[0] : p?.prodi_snbt_skor;
                          const ketat = calcKeketatan(k?.kuota_2026, k?.peminat_2025);
                          const target = s?.average ? Number(s.average) : null;
                          const gap = target && utbkAvg !== null ? Number(utbkAvg) - target : null;
                          const prio = Array.isArray(p?.rumpun_jurusan?.subtes_prioritas_snbt)
                            ? p.rumpun_jurusan.subtes_prioritas_snbt.join(', ')
                            : '-';
                          return (
                            <tr key={row.id}>
                              <td className="py-2.5 pr-3">
                                <div className="flex items-center gap-2">
                                  <PrintLogo src={p?.ptn_rows?.logo_link} label={p?.ptn_rows?.akronim || '-'} />
                                  <span className="font-bold">
                                    {p?.ptn_rows?.akronim} — {p?.nama_prodi}
                                  </span>
                                </div>
                              </td>
                              <td className="tabular-nums py-2.5 pr-3 font-semibold">{k?.kuota_2026 ?? '-'}</td>
                              <td className="tabular-nums py-2.5 pr-3">{ketat !== null ? `${ketat}%` : '-'}</td>
                              <td className="tabular-nums py-2.5 pr-3 font-bold">
                                {target ? target.toFixed(1) : '-'}{' '}
                                {gap !== null && (
                                  <span style={{ color: gap >= 0 ? 'var(--sage-text)' : 'var(--rose-text)' }}>
                                    ({gap >= 0 ? `+${gap.toFixed(1)}` : gap.toFixed(1)})
                                  </span>
                                )}
                              </td>
                              <td className="py-2.5 text-[var(--ink-soft)]">{prio}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {/* 5 Grafik Perbandingan SNBT */}
                  <SnbtComparisonCharts
                    choices={snbtChoices.map((row: any) => {
                      const p = row.ptn_prodi;
                      return {
                        localId: row.id,
                        label: `${p?.ptn_rows?.akronim || '-'} - ${p?.nama_prodi || '-'}`,
                        snbtKuota: Array.isArray(p?.prodi_snbt_kuota) ? p.prodi_snbt_kuota[0] : p?.prodi_snbt_kuota,
                        snbtSkor: Array.isArray(p?.prodi_snbt_skor) ? p.prodi_snbt_skor[0] : p?.prodi_snbt_skor,
                      };
                    })}
                    lastUTBK={lastUTBK}
                  />
                </>
              )}

              {/* Pilihan Jalur Mandiri */}
              {mandiriChoices.length > 0 && (
                <div className="paper-card print-avoid-break p-5">
                  <h3 className="heading-font text-[0.9375rem] font-bold text-[var(--ink)]">
                    Pilihan PTN — Jalur Mandiri
                  </h3>
                  <table className="mt-3 w-full text-left text-[0.78125rem]">
                    <thead>
                      <tr className="paper-dashed border-b text-[0.6875rem] uppercase text-[var(--ink-muted)]">
                        <th className="py-2 pr-3">Kampus & Jalur</th>
                        <th className="py-2 pr-3">Tipe & Jadwal</th>
                        <th className="py-2 pr-3">Biaya</th>
                        <th className="py-2">Materi Ujian</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-dashed" style={{ borderColor: 'var(--paper-line)' }}>
                      {mandiriChoices.map((row: any) => {
                        const m = row.ptn_mandiri_rows;
                        const mat = Array.isArray(m?.materi_ids)
                          ? m.materi_ids.map((id: string) => materiMap.get(id) || id).join(', ')
                          : '-';
                        return (
                          <tr key={row.id}>
                            <td className="py-2.5 pr-3">
                              <div className="flex items-center gap-2">
                                <PrintLogo src={m?.ptn_rows?.logo_link} label={m?.ptn_rows?.akronim || '-'} />
                                <span className="font-bold">
                                  {m?.ptn_rows?.akronim} — {m?.nama_jalur}
                                </span>
                              </div>
                            </td>
                            <td className="tabular-nums py-2.5 pr-3">
                              {m?.tipe_ujian || '-'} ({m?.pendaftaran_start || '-'})
                            </td>
                            <td className="tabular-nums py-2.5 pr-3 font-semibold">{formatRp(m?.biaya)}</td>
                            <td className="py-2.5 text-[var(--ink-soft)]">{mat}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Pilihan Sekolah Kedinasan */}
              {sekdinChoices.length > 0 && (
                <div className="space-y-4">
                  <div className="paper-card print-avoid-break p-5">
                    <h3 className="heading-font text-[0.9375rem] font-bold text-[var(--ink)]">
                      Pilihan Sekolah Kedinasan
                    </h3>
                    <table className="mt-3 w-full text-left text-[0.78125rem]">
                      <thead>
                        <tr className="paper-dashed border-b text-[0.6875rem] uppercase text-[var(--ink-muted)]">
                          <th className="py-2 pr-3">Instansi & Prodi</th>
                          <th className="py-2 pr-3">Formasi / Lanjut</th>
                          <th className="py-2 pr-3">SKD Min–Max</th>
                          <th className="py-2">Seleksi Lanjutan</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-dashed" style={{ borderColor: 'var(--paper-line)' }}>
                        {sekdinChoices.map((row: any) => {
                          const sp = row.sekdin_prodi;
                          const ks = Array.isArray(sp?.prodi_skd_kuota_skor)
                            ? sp.prodi_skd_kuota_skor[0]
                            : sp?.prodi_skd_kuota_skor;
                          const sl = sp?.sekdin_rows?.seleksi_lanjutan;
                          return (
                            <tr key={row.id}>
                              <td className="py-2.5 pr-3">
                                <div className="flex items-center gap-2">
                                  <PrintLogo src={sp?.sekdin_rows?.logo_link} label={sp?.sekdin_rows?.akronim || '-'} />
                                  <span className="font-bold">
                                    {sp?.sekdin_rows?.akronim} — {sp?.nama_prodi}
                                  </span>
                                </div>
                              </td>
                              <td className="tabular-nums py-2.5 pr-3 font-semibold">
                                {ks?.kuota_formasi ?? '-'} / {ks?.kuota_lanjutan ?? '-'}
                              </td>
                              <td className="tabular-nums py-2.5 pr-3 font-bold">
                                {ks?.nilai_min ?? '-'} – {ks?.nilai_max ?? '-'}
                              </td>
                              <td className="py-2.5 text-[var(--ink-soft)]">
                                {sl?.tahap?.length ? sl.tahap.join(' → ') : '-'}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  <div className="print-avoid-break">
                    <ScoreTargetComparisonChart
                      title="Skor SKD Siswa vs Batas Minimum Pilihan Sekdin"
                      studentScore={skdTotal !== null ? Number(skdTotal) : null}
                      studentLabel="TO SKD Siswa"
                      targets={sekdinChoices.map((row: any) => {
                        const sp = row.sekdin_prodi;
                        const ks = Array.isArray(sp?.prodi_skd_kuota_skor)
                          ? sp.prodi_skd_kuota_skor[0]
                          : sp?.prodi_skd_kuota_skor;
                        return {
                          id: row.id,
                          label: `${sp?.sekdin_rows?.akronim} — ${sp?.nama_prodi}`,
                          score: ks?.nilai_min ? Number(ks.nilai_min) : null,
                          extraLabel: `Max: ${ks?.nilai_max ?? '-'}`,
                        };
                      })}
                      maxScale={550}
                    />
                  </div>
                </div>
              )}

              {/* Catatan Umum Konsultasi */}
              {konsultasiSesi?.catatan_umum && (
                <div className="paper-card print-avoid-break p-5">
                  <h3 className="heading-font text-[0.9375rem] font-bold text-[var(--ink)]">
                    Arahan & Kesimpulan Konsultasi
                  </h3>
                  <p className="mt-2 whitespace-pre-line text-[0.84375rem] leading-relaxed text-[var(--ink-soft)]">
                    {konsultasiSesi.catatan_umum}
                  </p>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* =========================================================
          BAGIAN 3: ACTION PLAN PER BULAN
         ========================================================= */}
      {showActionPlan && (
        <div className={`space-y-5 ${mode === 'all' ? 'print-page-break' : ''}`}>
          <h2 className="heading-font text-[1.125rem] font-bold text-[var(--ink)]">
            {mode === 'all' ? '3. Action Plan & Target Bulanan' : 'Action Plan & Target Bulanan'}
          </h2>

          {!actionPlan ? (
            <div className="paper-card p-6 text-center text-[0.84375rem] text-[var(--ink-muted)]">
              Belum ada Action Plan yang dibuat untuk siswa ini.
            </div>
          ) : (
            <>
              <div className="paper-card print-avoid-break p-5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="heading-font text-[1.03125rem] font-bold text-[var(--ink)]">
                    {actionPlan.judul}
                  </h3>
                  <span className="tabular-nums rounded-full px-3 py-0.5 text-[0.75rem] font-semibold" style={{ backgroundColor: 'var(--brand-50)', color: 'var(--brand-600)' }}>
                    {actionPlan.periode_mulai || '-'} s/d {actionPlan.periode_selesai || '-'}
                  </span>
                </div>
                {actionPlan.ringkasan_evaluasi && (
                  <p className="whitespace-pre-line rounded-[10px] p-3 text-[0.8125rem] leading-relaxed text-[var(--ink-soft)]" style={{ backgroundColor: 'var(--paper-tint)' }}>
                    {actionPlan.ringkasan_evaluasi}
                  </p>
                )}
              </div>

              {actionByBulan.map(([bulan, list]) => (
                <div key={bulan} className="paper-card print-avoid-break overflow-hidden">
                  <div
                    className="paper-dashed flex items-center justify-between border-b px-5 py-3"
                    style={{ backgroundColor: 'var(--paper-tint)' }}
                  >
                    <div className="flex items-center gap-2">
                      <Calendar size={15} style={{ color: 'var(--brand-600)' }} />
                      <h3 className="heading-font text-[0.9375rem] font-bold text-[var(--ink)]">
                        {formatBulanIndo(bulan)}
                      </h3>
                    </div>
                    <span className="tabular-nums text-[0.75rem] font-semibold text-[var(--ink-muted)]">
                      {list.length} Agenda / Target
                    </span>
                  </div>
                  <div className="divide-y divide-dashed p-5" style={{ borderColor: 'var(--paper-line)' }}>
                    {list.map((it) => (
                      <div key={it.id} className="py-3 first:pt-0 last:pb-0">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5 text-[0.71875rem] font-semibold">
                            <span
                              className="rounded-full px-2.5 py-0.5 uppercase"
                              style={{
                                backgroundColor:
                                  it.tipe === 'target_skor'
                                    ? 'var(--mango-100)'
                                    : it.tipe === 'target_kualitatif'
                                    ? 'var(--lavender-bg)'
                                    : 'var(--brand-50)',
                                color:
                                  it.tipe === 'target_skor'
                                    ? 'var(--mango-700)'
                                    : it.tipe === 'target_kualitatif'
                                    ? 'var(--lavender-text)'
                                    : 'var(--brand-600)',
                              }}
                            >
                              {it.tipe === 'target_skor'
                                ? `Target Skor ${it.jenis_to || ''}`
                                : it.tipe === 'target_kualitatif'
                                ? 'Target Kualitatif'
                                : 'Aktivitas'}
                            </span>
                            {it.minggu_ke && <span className="text-[var(--ink-muted)]">• Minggu {it.minggu_ke}</span>}
                            {it.tanggal_target && (
                              <span className="tabular-nums text-[var(--ink-muted)]">
                                • Tenggat {it.tanggal_target}
                              </span>
                            )}
                          </div>
                          <span className="text-[0.71875rem] font-bold uppercase text-[var(--ink-soft)]">
                            Status: {it.status}
                          </span>
                        </div>

                        <p className="mt-1 text-[0.875rem] font-bold text-[var(--ink)]">{it.judul}</p>
                        {it.deskripsi && (
                          <p className="mt-0.5 text-[0.8125rem] text-[var(--ink-soft)]">{it.deskripsi}</p>
                        )}
                        {it.tipe === 'target_skor' && it.target_skor && (
                          <div className="mt-1.5 flex flex-wrap gap-1.5">
                            {Object.entries(it.target_skor as Record<string, number>).map(([k, val]) => (
                              <span
                                key={k}
                                className="tabular-nums rounded-[6px] px-2 py-0.5 text-[0.71875rem] font-bold"
                                style={{ backgroundColor: 'var(--mango-50)', color: 'var(--mango-700)' }}
                              >
                                {k.replace('_', ' ').toUpperCase()}: {val}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </>
          )}
        </div>
      )}

      {/* =========================================================
          KOLOM PENGESAHAN / TANDA TANGAN (BAGIAN BAWAH PDF)
         ========================================================= */}
      <section className="paper-card print-avoid-break grid grid-cols-3 gap-4 p-6 text-center text-[0.8125rem]">
        <div>
          <p className="text-[var(--ink-muted)]">Wali Kelas,</p>
          <div className="h-14" />
          <p className="font-bold text-[var(--ink)]">{waliNama}</p>
        </div>
        <div>
          <p className="text-[var(--ink-muted)]">Siswa,</p>
          <div className="h-14" />
          <p className="font-bold text-[var(--ink)]">{siswa.nama}</p>
        </div>
        <div>
          <p className="text-[var(--ink-muted)]">Orang Tua / Wali,</p>
          <div className="h-14" />
          <p className="font-bold text-[var(--ink)]">( .............................. )</p>
        </div>
      </section>
    </div>
  );
}