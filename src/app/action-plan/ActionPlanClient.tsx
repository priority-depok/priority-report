'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import {
  Plus,
  Save,
  Trash2,
  Pencil,
  CheckCircle2,
  Loader2,
  AlertCircle,
  Calendar,
  Target,
  ListChecks,
  Sparkles,
  Copy,
  FileText,
  X,
  Compass,
} from 'lucide-react';

interface SiswaItem {
  id: number;
  nama: string;
  kelas: string | null;
  program: string | null;
  kurikulum: string | null;
}

interface ActionPlanHeader {
  id?: string;
  siswa_id: number;
  konsultasi_sesi_id: string | null;
  wali_kelas_id: string;
  judul: string;
  periode_mulai: string;
  periode_selesai: string;
  ringkasan_evaluasi: string;
}

interface ActionPlanItem {
  id: string;
  action_plan_id?: string;
  bulan: string; // 'YYYY-MM'
  minggu_ke: number | null;
  tanggal_target: string | null;
  tipe: 'aktivitas' | 'target_skor' | 'target_kualitatif';
  judul: string;
  deskripsi: string | null;
  jenis_to: 'UTBK' | 'SKD' | 'Lainnya' | null;
  target_skor: Record<string, number> | null;
  status: 'belum' | 'berjalan' | 'tercapai';
  urutan: number;
}

interface StudentReportSummary {
  hadirPct: number | null;
  totalSesi: number;
  avgCapaian: string | null;
  tugasSelesai: number;
  totalTugas: number;
  lastUTBK: Record<string, number> | null;
  lastUTBKPaket: string;
  lastSKD: Record<string, number> | null;
  lastSKDPaket: string;
  weakMateri: { subtes: string; materi: string; pct: number }[];
  konsultasiId: string | null;
  konsultasiCatatan: string;
  konsultasiPilihan: { jalur: string; kampus: string; prodi: string; targetSkor: number | null }[];
}

function formatBulanIndo(ym: string) {
  if (!ym || !ym.includes('-')) return ym || 'Tanpa Bulan';
  const [y, m] = ym.split('-');
  const date = new Date(Number(y), Number(m) - 1, 1);
  if (isNaN(date.getTime())) return ym;
  return new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric' }).format(date);
}

const STATUS_META: Record<
  'belum' | 'berjalan' | 'tercapai',
  { label: string; bg: string; text: string; next: 'belum' | 'berjalan' | 'tercapai' }
> = {
  belum: {
    label: 'Belum Mulai',
    bg: 'var(--paper-tint)',
    text: 'var(--ink-soft)',
    next: 'berjalan',
  },
  berjalan: {
    label: 'Berjalan',
    bg: 'var(--butter-bg)',
    text: 'var(--butter-text)',
    next: 'tercapai',
  },
  tercapai: {
    label: 'Tercapai',
    bg: 'var(--sage-bg)',
    text: 'var(--sage-text)',
    next: 'belum',
  },
};

export function ActionPlanClient({
  waliId,
  initialSiswaId,
  siswaList,
}: {
  waliId: string;
  initialSiswaId: number | null;
  siswaList: SiswaItem[];
}) {
  const supabase = createClient();
  const dialogRef = useRef<HTMLDialogElement | null>(null);

  const [selectedSiswaId, setSelectedSiswaId] = useState<number>(
    initialSiswaId || siswaList[0]?.id || 0
  );
  const [loadingContext, setLoadingContext] = useState(false);
  const [summary, setSummary] = useState<StudentReportSummary | null>(null);

  // State Header Action Plan
  const defaultMonth = new Date().toISOString().slice(0, 7);
  const [plan, setPlan] = useState<ActionPlanHeader>({
    siswa_id: selectedSiswaId,
    konsultasi_sesi_id: null,
    wali_kelas_id: waliId,
    judul: 'Action Plan Persiapan Seleksi 2027',
    periode_mulai: `${defaultMonth}-01`,
    periode_selesai: `${defaultMonth}-28`,
    ringkasan_evaluasi: '',
  });

  // State Daftar Item Action Plan
  const [items, setItems] = useState<ActionPlanItem[]>([]);
  const [filterBulan, setFilterBulan] = useState<string>('ALL');
  const [savingHeader, setSavingHeader] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);

  // State Modal Tambah/Edit Item
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [itemForm, setItemForm] = useState<{
    bulan: string;
    minggu_ke: string;
    tanggal_target: string;
    tipe: 'aktivitas' | 'target_skor' | 'target_kualitatif';
    judul: string;
    deskripsi: string;
    jenis_to: 'UTBK' | 'SKD' | 'Lainnya';
    status: 'belum' | 'berjalan' | 'tercapai';
    skorFields: Record<string, string>;
  }>({
    bulan: defaultMonth,
    minggu_ke: '1',
    tanggal_target: '',
    tipe: 'aktivitas',
    judul: '',
    deskripsi: '',
    jenis_to: 'UTBK',
    status: 'belum',
    skorFields: { rata_rata: '', pu: '', ppu: '', pbm: '', pk: '', lbi: '', lbe: '', pm: '' },
  });
  const [savingItem, setSavingItem] = useState(false);

  const activeSiswa = useMemo(
    () => siswaList.find((s) => s.id === selectedSiswaId) || null,
    [siswaList, selectedSiswaId]
  );

  // Load Ringkasan Report, Konsultasi, & Action Plan saat Siswa berubah
  useEffect(() => {
    if (!selectedSiswaId) return;
    setLoadingContext(true);
    setFeedback(null);
    setFilterBulan('ALL');

    async function loadAll() {
      try {
        const [
          { data: presensi },
          { data: capaian },
          { data: tugas },
          { data: toRows },
          { data: sesi },
          { data: existingPlan },
        ] = await Promise.all([
          supabase.from('siswa_presensi').select('status').eq('id_siswa', selectedSiswaId),
          supabase.from('siswa_capaian').select('nilai').eq('id_siswa', selectedSiswaId),
          supabase.from('siswa_tugas').select('tanggal_kumpul, nilai').eq('id_siswa', selectedSiswaId),
          supabase
            .from('riwayat_to')
            .select('jenis_to, paket_to, skor, pengerjaan, tanggal_to')
            .eq('id_siswa', selectedSiswaId)
            .order('tanggal_to', { ascending: false }),
          supabase
            .from('konsultasi_sesi')
            .select('id, catatan_umum')
            .eq('siswa_id', selectedSiswaId)
            .order('updated_at', { ascending: false })
            .limit(1)
            .maybeSingle(),
          supabase
            .from('action_plans')
            .select('*')
            .eq('siswa_id', selectedSiswaId)
            .order('updated_at', { ascending: false })
            .limit(1)
            .maybeSingle(),
        ]);

        // 1. Hitung ringkasan presensi, capaian, tugas
        const totalSesi = (presensi || []).length;
        const hadirCount = (presensi || []).filter(
          (p) => String(p.status).toLowerCase() === 'hadir'
        ).length;
        const hadirPct = totalSesi > 0 ? Math.round((hadirCount / totalSesi) * 100) : null;

        const validCap = (capaian || []).filter((c) => c.nilai !== null);
        const avgCapaian =
          validCap.length > 0
            ? (validCap.reduce((a, b) => a + Number(b.nilai), 0) / validCap.length).toFixed(1)
            : null;

        const totalTugas = (tugas || []).length;
        const tugasSelesai = (tugas || []).filter(
          (t) => t.tanggal_kumpul || (t.nilai !== null && t.nilai !== undefined)
        ).length;

        // 2. TO Terakhir & 3 Materi Terlemah
        const utbk = (toRows || []).find((r) => r.jenis_to === 'UTBK' && r.skor);
        const skd = (toRows || []).find((r) => r.jenis_to === 'SKD' && r.skor);
        const latestTO = (toRows || [])[0];
        let weakMateri: { subtes: string; materi: string; pct: number }[] = [];

        if (latestTO?.pengerjaan && latestTO?.paket_to) {
          const { data: soalRows } = await supabase
            .from('soal_id')
            .select('id, subtes_akronim, subtes, materi')
            .eq('paket', latestTO.paket_to);

          if (soalRows && soalRows.length > 0) {
            const soalMap = new Map(soalRows.map((s) => [String(s.id), s]));
            const grp = new Map<string, { subtes: string; materi: string; b: number; t: number }>();
            Object.entries(latestTO.pengerjaan as Record<string, number>).forEach(([sid, val]) => {
              const s = soalMap.get(sid);
              if (!s) return;
              const k = `${s.subtes_akronim || s.subtes}::${s.materi || 'Umum'}`;
              const c = grp.get(k) || {
                subtes: s.subtes_akronim || s.subtes || '-',
                materi: s.materi || 'Umum',
                b: 0,
                t: 0,
              };
              c.t += 1;
              if (Number(val) === 1) c.b += 1;
              grp.set(k, c);
            });
            weakMateri = Array.from(grp.values())
              .map((g) => ({
                subtes: g.subtes,
                materi: g.materi,
                pct: Math.round((g.b / g.t) * 100),
              }))
              .sort((a, b) => a.pct - b.pct)
              .slice(0, 3);
          }
        }

        // 3. Pilihan Konsultasi Tersimpan
        let konsultasiPilihan: {
          jalur: string;
          kampus: string;
          prodi: string;
          targetSkor: number | null;
        }[] = [];

        if (sesi?.id) {
          const { data: pilRows } = await supabase
            .from('konsultasi_pilihan')
            .select(`
              jalur,
              ptn_prodi ( nama_prodi, ptn_rows ( akronim, nama ), prodi_snbt_skor ( average ) ),
              ptn_mandiri_rows ( nama_jalur, ptn_rows ( akronim, nama ) ),
              sekdin_prodi ( nama_prodi, sekdin_rows ( akronim, nama ), prodi_skd_kuota_skor ( nilai_min ) )
            `)
            .eq('sesi_id', sesi.id)
            .order('prioritas');

          konsultasiPilihan = (pilRows || []).map((r: any) => {
            if (r.jalur === 'mandiri' && r.ptn_mandiri_rows) {
              return {
                jalur: 'MANDIRI',
                kampus: r.ptn_mandiri_rows.ptn_rows?.akronim || r.ptn_mandiri_rows.ptn_rows?.nama || '-',
                prodi: r.ptn_mandiri_rows.nama_jalur,
                targetSkor: null,
              };
            }
            if (r.jalur === 'sekdin' && r.sekdin_prodi) {
              const ks = Array.isArray(r.sekdin_prodi.prodi_skd_kuota_skor)
                ? r.sekdin_prodi.prodi_skd_kuota_skor[0]
                : r.sekdin_prodi.prodi_skd_kuota_skor;
              return {
                jalur: 'SEKDIN',
                kampus: r.sekdin_prodi.sekdin_rows?.akronim || r.sekdin_prodi.sekdin_rows?.nama || '-',
                prodi: r.sekdin_prodi.nama_prodi,
                targetSkor: ks?.nilai_min ? Number(ks.nilai_min) : null,
              };
            }
            const p = r.ptn_prodi;
            const sk = Array.isArray(p?.prodi_snbt_skor) ? p.prodi_snbt_skor[0] : p?.prodi_snbt_skor;
            return {
              jalur: String(r.jalur).toUpperCase(),
              kampus: p?.ptn_rows?.akronim || p?.ptn_rows?.nama || '-',
              prodi: p?.nama_prodi || '-',
              targetSkor: sk?.average ? Number(sk.average) : null,
            };
          });
        }

        setSummary({
          hadirPct,
          totalSesi,
          avgCapaian,
          tugasSelesai,
          totalTugas,
          lastUTBK: (utbk?.skor as Record<string, number>) || null,
          lastUTBKPaket: utbk?.paket_to || '',
          lastSKD: (skd?.skor as Record<string, number>) || null,
          lastSKDPaket: skd?.paket_to || '',
          weakMateri,
          konsultasiId: sesi?.id || null,
          konsultasiCatatan: sesi?.catatan_umum || '',
          konsultasiPilihan,
        });

        // 4. Hydrate Action Plan jika sudah ada
        if (existingPlan) {
          setPlan({
            id: existingPlan.id,
            siswa_id: existingPlan.siswa_id,
            konsultasi_sesi_id: existingPlan.konsultasi_sesi_id,
            wali_kelas_id: existingPlan.wali_kelas_id || waliId,
            judul: existingPlan.judul,
            periode_mulai: existingPlan.periode_mulai || `${defaultMonth}-01`,
            periode_selesai: existingPlan.periode_selesai || `${defaultMonth}-28`,
            ringkasan_evaluasi: existingPlan.ringkasan_evaluasi || '',
          });

          const { data: planItems } = await supabase
            .from('action_plan_items')
            .select('*')
            .eq('action_plan_id', existingPlan.id)
            .order('bulan', { ascending: true })
            .order('minggu_ke', { ascending: true, nullsFirst: false })
            .order('urutan', { ascending: true });

          setItems((planItems as ActionPlanItem[]) || []);
        } else {
          setPlan({
            siswa_id: selectedSiswaId,
            konsultasi_sesi_id: sesi?.id || null,
            wali_kelas_id: waliId,
            judul: 'Action Plan Persiapan Seleksi 2027',
            periode_mulai: `${defaultMonth}-01`,
            periode_selesai: `${defaultMonth}-28`,
            ringkasan_evaluasi: '',
          });
          setItems([]);
        }
      } finally {
        setLoadingContext(false);
      }
    }

    loadAll();
  }, [selectedSiswaId]);

  // Pastikan header Action Plan tersimpan dan mengembalikan ID-nya
  async function ensureActionPlanHeader(): Promise<string> {
    if (plan.id) {
      const { error } = await supabase
        .from('action_plans')
        .update({
          judul: plan.judul || 'Action Plan Siswa',
          konsultasi_sesi_id: plan.konsultasi_sesi_id || summary?.konsultasiId || null,
          periode_mulai: plan.periode_mulai || null,
          periode_selesai: plan.periode_selesai || null,
          ringkasan_evaluasi: plan.ringkasan_evaluasi || null,
          updated_at: new Date().toISOString(),
        })
        .eq('id', plan.id);
      if (error) throw error;
      return plan.id;
    }

    const { data: created, error } = await supabase
      .from('action_plans')
      .insert({
        siswa_id: selectedSiswaId,
        konsultasi_sesi_id: summary?.konsultasiId || null,
        wali_kelas_id: waliId,
        judul: plan.judul || 'Action Plan Siswa',
        periode_mulai: plan.periode_mulai || null,
        periode_selesai: plan.periode_selesai || null,
        ringkasan_evaluasi: plan.ringkasan_evaluasi || null,
      })
      .select('id')
      .single();

    if (error || !created) throw error;
    setPlan((prev) => ({ ...prev, id: created.id }));
    return created.id;
  }

  async function handleSaveHeader() {
    setSavingHeader(true);
    setFeedback(null);
    try {
      await ensureActionPlanHeader();
      setFeedback({ type: 'ok', msg: 'Header & ringkasan evaluasi Action Plan berhasil disimpan.' });
    } catch (err: any) {
      setFeedback({ type: 'err', msg: `Gagal menyimpan: ${err?.message || 'Error'}` });
    } finally {
      setSavingHeader(false);
    }
  }

  // Salin otomatis ringkasan report & konsultasi ke kolom ringkasan_evaluasi
  function handleCopySummaryToEvaluation() {
    if (!summary) return;
    const lines: string[] = [];
    lines.push(
      `• Akademik & Kehadiran: Hadir ${summary.hadirPct ?? '-'}%, Rata-rata Capaian ${summary.avgCapaian ?? '-'}, Tugas ${summary.tugasSelesai}/${summary.totalTugas}.`
    );
    const utbkAvg = summary.lastUTBK?.rata_rata ?? summary.lastUTBK?.average;
    const skdTot = summary.lastSKD?.total ?? summary.lastSKD?.rata_rata;
    if (utbkAvg !== undefined) lines.push(`• Skor UTBK Terakhir: ${Number(utbkAvg).toFixed(1)}.`);
    if (skdTot !== undefined) lines.push(`• Skor SKD Terakhir: ${Number(skdTot).toFixed(0)}.`);
    if (summary.weakMateri.length > 0) {
      lines.push(
        `• Materi Prioritas Penguatan: ${summary.weakMateri
          .map((m) => `${m.subtes} - ${m.materi} (${m.pct}%)`)
          .join(', ')}.`
      );
    }
    if (summary.konsultasiPilihan.length > 0) {
      lines.push(
        `• Target Pilihan: ${summary.konsultasiPilihan
          .map((p) => `[${p.jalur}] ${p.kampus} - ${p.prodi}`)
          .join('; ')}.`
      );
    }
    if (summary.konsultasiCatatan) {
      lines.push(`• Arahan Konsultasi: ${summary.konsultasiCatatan}`);
    }

    setPlan((prev) => ({
      ...prev,
      ringkasan_evaluasi: prev.ringkasan_evaluasi
        ? `${prev.ringkasan_evaluasi}\n\n${lines.join('\n')}`
        : lines.join('\n'),
    }));
  }

  // Buka Modal Tambah / Edit Item
  function openItemModal(existing?: ActionPlanItem) {
    if (existing) {
      setEditingItemId(existing.id);
      const jenis = existing.jenis_to || 'UTBK';
      const sf: Record<string, string> = {
        rata_rata: '', pu: '', ppu: '', pbm: '', pk: '', lbi: '', lbe: '', pm: '',
        total: '', twk: '', tiu: '', tkp: '', skor_target: '',
      };
      if (existing.target_skor) {
        Object.entries(existing.target_skor).forEach(([k, v]) => {
          sf[k] = String(v);
        });
      }
      setItemForm({
        bulan: existing.bulan || defaultMonth,
        minggu_ke: existing.minggu_ke ? String(existing.minggu_ke) : '',
        tanggal_target: existing.tanggal_target || '',
        tipe: existing.tipe,
        judul: existing.judul,
        deskripsi: existing.deskripsi || '',
        jenis_to: jenis,
        status: existing.status,
        skorFields: sf,
      });
    } else {
      setEditingItemId(null);
      setItemForm({
        bulan: filterBulan !== 'ALL' ? filterBulan : defaultMonth,
        minggu_ke: '1',
        tanggal_target: '',
        tipe: 'aktivitas',
        judul: '',
        deskripsi: '',
        jenis_to: 'UTBK',
        status: 'belum',
        skorFields: {
          rata_rata: '', pu: '', ppu: '', pbm: '', pk: '', lbi: '', lbe: '', pm: '',
          total: '', twk: '', tiu: '', tkp: '', skor_target: '',
        },
      });
    }
    dialogRef.current?.showModal();
  }

  async function handleSaveItem(e: React.FormEvent) {
    e.preventDefault();
    if (!itemForm.judul.trim() || !itemForm.bulan) return;

    setSavingItem(true);
    setFeedback(null);

    try {
      const planId = await ensureActionPlanHeader();

      let targetSkorJson: Record<string, number> | null = null;
      if (itemForm.tipe === 'target_skor') {
        const cleaned: Record<string, number> = {};
        const allowedKeys =
          itemForm.jenis_to === 'UTBK'
            ? ['rata_rata', 'pu', 'ppu', 'pbm', 'pk', 'lbi', 'lbe', 'pm']
            : itemForm.jenis_to === 'SKD'
            ? ['total', 'twk', 'tiu', 'tkp']
            : ['skor_target'];

        allowedKeys.forEach((k) => {
          const raw = itemForm.skorFields[k];
          if (raw !== undefined && raw.trim() !== '') {
            const num = Number(raw.replace(',', '.'));
            if (!isNaN(num)) cleaned[k] = num;
          }
        });
        if (Object.keys(cleaned).length > 0) targetSkorJson = cleaned;
      }

      const payload = {
        action_plan_id: planId,
        bulan: itemForm.bulan,
        minggu_ke: itemForm.minggu_ke ? Number(itemForm.minggu_ke) : null,
        tanggal_target: itemForm.tanggal_target || null,
        tipe: itemForm.tipe,
        judul: itemForm.judul.trim(),
        deskripsi: itemForm.deskripsi.trim() || null,
        jenis_to: itemForm.tipe === 'target_skor' ? itemForm.jenis_to : null,
        target_skor: targetSkorJson,
        status: itemForm.status,
        urutan: items.length + 1,
      };

      if (editingItemId) {
        const { data: updated, error } = await supabase
          .from('action_plan_items')
          .update(payload)
          .eq('id', editingItemId)
          .select('*')
          .single();
        if (error) throw error;
        setItems((prev) =>
          prev.map((it) => (it.id === editingItemId ? (updated as ActionPlanItem) : it))
        );
      } else {
        const { data: inserted, error } = await supabase
          .from('action_plan_items')
          .insert(payload)
          .select('*')
          .single();
        if (error) throw error;
        setItems((prev) => [...prev, inserted as ActionPlanItem]);
      }

      dialogRef.current?.close();
    } catch (err: any) {
      setFeedback({ type: 'err', msg: `Gagal menyimpan item: ${err?.message || 'Error'}` });
    } finally {
      setSavingItem(false);
    }
  }

  async function handleCycleStatus(item: ActionPlanItem) {
    const nextStatus = STATUS_META[item.status].next;
    setItems((prev) =>
      prev.map((it) => (it.id === item.id ? { ...it, status: nextStatus } : it))
    );
    await supabase
      .from('action_plan_items')
      .update({ status: nextStatus })
      .eq('id', item.id);
  }

  async function handleDeleteItem(id: string) {
    if (!confirm('Hapus item action plan ini?')) return;
    const { error } = await supabase.from('action_plan_items').delete().eq('id', id);
    if (!error) {
      setItems((prev) => prev.filter((it) => it.id !== id));
    }
  }

  // Grouping Item per Bulan (YYYY-MM)
  const monthOptions = useMemo(() => {
    const set = new Set(items.map((it) => it.bulan));
    return Array.from(set).sort();
  }, [items]);

  const groupedByMonth = useMemo(() => {
    const filtered =
      filterBulan === 'ALL' ? items : items.filter((it) => it.bulan === filterBulan);

    const map = new Map<string, ActionPlanItem[]>();
    filtered.forEach((it) => {
      const arr = map.get(it.bulan) || [];
      arr.push(it);
      map.set(it.bulan, arr);
    });

    return Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([bulan, list]) => ({
        bulan,
        items: [...list].sort(
          (a, b) => (a.minggu_ke ?? 99) - (b.minggu_ke ?? 99) || a.urutan - b.urutan
        ),
      }));
  }, [items, filterBulan]);

  const utbkAvg = summary?.lastUTBK?.rata_rata ?? summary?.lastUTBK?.average ?? null;
  const skdTotal = summary?.lastSKD?.total ?? summary?.lastSKD?.rata_rata ?? null;

  return (
    <div className="space-y-5">
      {/* HEADER ATAS: PILIH SISWA + TOMBOL EXPORT / REPORT */}
      <div className="paper-card flex flex-wrap items-center justify-between gap-4 p-5">
        <div className="w-full min-w-0 sm:min-w-[220px] flex-1">
          <p className="text-[0.65625rem] font-bold tracking-[0.12em] uppercase text-[var(--ink-muted)]">
            Penyusunan Rencana & Target Belajar
          </p>
          <div className="mt-1.5 flex flex-wrap items-center gap-2.5">
            <select
              value={selectedSiswaId}
              onChange={(e) => setSelectedSiswaId(Number(e.target.value))}
              className="rounded-[12px] px-3.5 py-2 text-[0.9375rem] font-bold text-[var(--ink)]"
              style={{ backgroundColor: 'var(--paper-tint)' }}
            >
              {siswaList.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.nama} ({s.kelas || '-'})
                </option>
              ))}
            </select>
            {activeSiswa && (
              <span
                className="rounded-full px-3 py-1 text-[0.75rem] font-semibold"
                style={{ backgroundColor: 'var(--brand-50)', color: 'var(--brand-600)' }}
              >
                {activeSiswa.program}
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/konsultasi?siswaId=${selectedSiswaId}`}
            className="flex items-center gap-1.5 rounded-full px-4 py-2 text-[0.8125rem] font-semibold"
            style={{ backgroundColor: 'var(--paper-tint)', color: 'var(--ink-soft)' }}
          >
            <Compass size={15} />
            Lihat Konsultasi
          </Link>
          <Link
            href={`/report/${selectedSiswaId}`}
            className="flex items-center gap-1.5 rounded-full px-4 py-2 text-[0.8125rem] font-semibold"
            style={{ backgroundColor: 'var(--brand-50)', color: 'var(--brand-600)' }}
          >
            <FileText size={15} />
            Preview & Export PDF
          </Link>
        </div>
      </div>

      {feedback && (
        <div
          className="flex items-center gap-2 rounded-[12px] px-4 py-2.5 text-[0.84375rem] font-medium"
          style={{
            backgroundColor: feedback.type === 'err' ? 'var(--rose-bg)' : 'var(--sage-bg)',
            color: feedback.type === 'err' ? 'var(--rose-text)' : 'var(--sage-text)',
          }}
        >
          {feedback.type === 'err' ? <AlertCircle size={16} /> : <CheckCircle2 size={16} />}
          {feedback.msg}
        </div>
      )}

      {loadingContext ? (
        <div className="paper-card flex items-center justify-center gap-2 py-16 text-[0.875rem] text-[var(--ink-muted)]">
          <Loader2 size={18} className="animate-spin" />
          Memuat ringkasan report & action plan siswa...
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* =========================================================
              KOLOM KIRI (4 KOLOM): RINGKASAN REPORT & KONSULTASI SISWA
             ========================================================= */}
          <aside className="space-y-4 lg:col-span-4">
            <div className="paper-card space-y-4 p-5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-[0.65625rem] font-bold tracking-[0.12em] uppercase text-[var(--ink-muted)]">
                    Referensi Wali Kelas
                  </p>
                  <h2 className="heading-font text-[1rem] font-bold text-[var(--ink)]">
                    Ringkasan Capaian & Konsultasi
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={handleCopySummaryToEvaluation}
                  title="Salin ringkasan ini ke kolom Evaluasi"
                  className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-[0.71875rem] font-semibold"
                  style={{ backgroundColor: 'var(--mango-50)', color: 'var(--mango-700)' }}
                >
                  <Copy size={13} /> Salin
                </button>
              </div>

              {/* Mini KPI */}
              <div className="grid grid-cols-3 gap-2 text-center text-[0.75rem]">
                <div className="rounded-[10px] p-2.5" style={{ backgroundColor: 'var(--paper-tint)' }}>
                  <p className="text-[var(--ink-muted)]">Hadir</p>
                  <p className="tabular-nums mt-0.5 text-[1rem] font-bold text-[var(--ink)]">
                    {summary?.hadirPct !== null ? `${summary?.hadirPct}%` : '-'}
                  </p>
                </div>
                <div className="rounded-[10px] p-2.5" style={{ backgroundColor: 'var(--paper-tint)' }}>
                  <p className="text-[var(--ink-muted)]">Capaian</p>
                  <p className="tabular-nums mt-0.5 text-[1rem] font-bold text-[var(--ink)]">
                    {summary?.avgCapaian ?? '-'}
                  </p>
                </div>
                <div className="rounded-[10px] p-2.5" style={{ backgroundColor: 'var(--paper-tint)' }}>
                  <p className="text-[var(--ink-muted)]">Tugas</p>
                  <p className="tabular-nums mt-0.5 text-[1rem] font-bold text-[var(--ink)]">
                    {summary?.tugasSelesai ?? 0}/{summary?.totalTugas ?? 0}
                  </p>
                </div>
              </div>

              {/* Skor TO Terakhir */}
              <div className="grid grid-cols-2 gap-2 text-[0.78125rem]">
                <div className="rounded-[10px] p-3" style={{ backgroundColor: 'var(--brand-50)' }}>
                  <p className="text-[0.6875rem] font-bold uppercase text-[var(--brand-600)]">
                    UTBK Terakhir
                  </p>
                  <p className="tabular-nums mt-0.5 text-[1.125rem] font-bold text-[var(--brand-600)]">
                    {utbkAvg !== null ? Number(utbkAvg).toFixed(1) : '-'}
                  </p>
                </div>
                <div className="rounded-[10px] p-3" style={{ backgroundColor: 'var(--mango-50)' }}>
                  <p className="text-[0.6875rem] font-bold uppercase text-[var(--mango-700)]">
                    SKD Terakhir
                  </p>
                  <p className="tabular-nums mt-0.5 text-[1.125rem] font-bold text-[var(--mango-700)]">
                    {skdTotal !== null ? Number(skdTotal).toFixed(0) : '-'}
                  </p>
                </div>
              </div>

              {/* Materi TO Terlemah */}
              {summary && summary.weakMateri.length > 0 && (
                <div className="paper-dashed border-t pt-3">
                  <p className="text-[0.71875rem] font-bold uppercase text-[var(--ink-muted)]">
                    Prioritas Penguatan Materi TO
                  </p>
                  <div className="mt-2 space-y-1.5">
                    {summary.weakMateri.map((m, idx) => (
                      <div
                        key={idx}
                        className="flex items-center justify-between rounded-[8px] px-2.5 py-1.5 text-[0.78125rem]"
                        style={{ backgroundColor: 'var(--rose-bg)', color: 'var(--rose-text)' }}
                      >
                        <span className="truncate pr-2 font-medium">
                          <strong>{m.subtes}:</strong> {m.materi}
                        </span>
                        <span className="tabular-nums shrink-0 font-bold">{m.pct}%</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Pilihan Hasil Konsultasi */}
              <div className="paper-dashed border-t pt-3">
                <p className="text-[0.71875rem] font-bold uppercase text-[var(--ink-muted)]">
                  Target Pilihan Konsultasi ({summary?.konsultasiPilihan.length || 0})
                </p>
                {summary && summary.konsultasiPilihan.length > 0 ? (
                  <div className="mt-2 space-y-1.5">
                    {summary.konsultasiPilihan.map((p, idx) => (
                      <div
                        key={idx}
                        className="rounded-[8px] px-3 py-2 text-[0.78125rem]"
                        style={{ backgroundColor: 'var(--paper-tint)' }}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold uppercase text-[var(--brand-600)]">
                            {p.jalur}
                          </span>
                          {p.targetSkor && (
                            <span className="tabular-nums text-[0.71875rem] font-semibold text-[var(--ink-muted)]">
                              Target: {p.targetSkor.toFixed(0)}
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 font-semibold text-[var(--ink)]">
                          {p.kampus} — {p.prodi}
                        </p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="mt-1.5 text-[0.78125rem] text-[var(--ink-muted)]">
                    Belum ada data konsultasi tersimpan untuk siswa ini.
                  </p>
                )}

                {summary?.konsultasiCatatan && (
                  <p className="mt-2.5 rounded-[8px] p-2.5 text-[0.78125rem] italic text-[var(--ink-soft)]" style={{ backgroundColor: 'var(--paper-tint)' }}>
                    “{summary.konsultasiCatatan}”
                  </p>
                )}
              </div>
            </div>
          </aside>

          {/* =========================================================
              KOLOM KANAN (8 KOLOM): EDITOR & REPORT ACTION PLAN PER BULAN
             ========================================================= */}
          <section className="space-y-5 lg:col-span-8">
            {/* Kartu Pengaturan Header & Ringkasan Evaluasi */}
            <div className="paper-card space-y-4 p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="heading-font text-[1.03125rem] font-bold text-[var(--ink)]">
                  Kerangka & Evaluasi Action Plan
                </h2>
                <button
                  type="button"
                  disabled={savingHeader}
                  onClick={handleSaveHeader}
                  className="flex items-center gap-1.5 rounded-full px-4 py-1.5 text-[0.8125rem] font-semibold transition disabled:opacity-60"
                  style={{
                    backgroundColor: 'var(--brand-solid)',
                    color: '#FFFFFF',
                  }}
                >
                  {savingHeader ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
                  Simpan Kerangka
                </button>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                <div className="sm:col-span-6">
                  <label className="block text-[0.71875rem] font-bold uppercase text-[var(--ink-muted)]">
                    Judul Action Plan
                  </label>
                  <input
                    type="text"
                    value={plan.judul}
                    onChange={(e) => setPlan({ ...plan, judul: e.target.value })}
                    className="mt-1 w-full rounded-[10px] px-3 py-2 text-[0.84375rem] font-semibold text-[var(--ink)]"
                    style={{ backgroundColor: 'var(--paper-tint)' }}
                  />
                </div>
                <div className="sm:col-span-3">
                  <label className="block text-[0.71875rem] font-bold uppercase text-[var(--ink-muted)]">
                    Mulai Periode
                  </label>
                  <input
                    type="date"
                    value={plan.periode_mulai}
                    onChange={(e) => setPlan({ ...plan, periode_mulai: e.target.value })}
                    className="mt-1 w-full rounded-[10px] px-3 py-2 text-[0.84375rem]"
                    style={{ backgroundColor: 'var(--paper-tint)' }}
                  />
                </div>
                <div className="sm:col-span-3">
                  <label className="block text-[0.71875rem] font-bold uppercase text-[var(--ink-muted)]">
                    Selesai Periode
                  </label>
                  <input
                    type="date"
                    value={plan.periode_selesai}
                    onChange={(e) => setPlan({ ...plan, periode_selesai: e.target.value })}
                    className="mt-1 w-full rounded-[10px] px-3 py-2 text-[0.84375rem]"
                    style={{ backgroundColor: 'var(--paper-tint)' }}
                  />
                </div>
              </div>

              <div>
                <label className="block text-[0.71875rem] font-bold uppercase text-[var(--ink-muted)]">
                  Ringkasan Evaluasi & Fokus Utama
                </label>
                <textarea
                  rows={3}
                  value={plan.ringkasan_evaluasi}
                  onChange={(e) => setPlan({ ...plan, ringkasan_evaluasi: e.target.value })}
                  placeholder="Catatan evaluasi awal berdasarkan capaian belajar, TO terakhir, dan target jurusan..."
                  className="mt-1 w-full rounded-[12px] p-3 text-[0.84375rem] text-[var(--ink)] outline-none"
                  style={{ backgroundColor: 'var(--paper-tint)' }}
                />
              </div>
            </div>

            {/* Toolbar Filter Bulan & Tombol Tambah Target/Aktivitas */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div data-no-swipe className="flex gap-2 overflow-x-auto pb-1">
                <button
                  type="button"
                  onClick={() => setFilterBulan('ALL')}
                  className="min-h-[34px] shrink-0 rounded-full px-3.5 text-[0.75rem] font-semibold transition"
                  style={{
                    backgroundColor: filterBulan === 'ALL' ? 'var(--brand-solid)' : 'var(--paper-card)',
                    color: filterBulan === 'ALL' ? '#FFFFFF' : 'var(--ink-soft)',
                    boxShadow: 'var(--shadow-paper)',
                  }}
                >
                  Semua Bulan ({items.length})
                </button>
                {monthOptions.map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setFilterBulan(m)}
                    className="min-h-[34px] shrink-0 rounded-full px-3.5 text-[0.75rem] font-semibold transition"
                    style={{
                      backgroundColor: filterBulan === m ? 'var(--brand-solid)' : 'var(--paper-card)',
                      color: filterBulan === m ? '#FFFFFF' : 'var(--ink-soft)',
                      boxShadow: 'var(--shadow-paper)',
                    }}
                  >
                    {formatBulanIndo(m)}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => openItemModal()}
                className="flex items-center gap-1.5 rounded-full px-4 py-2 text-[0.8125rem] font-semibold transition"
                style={{
                  backgroundColor: 'var(--mango-500)',
                  color: 'var(--ink-on-accent)',
                  boxShadow: 'var(--shadow-cta-mango)',
                }}
              >
                <Plus size={16} />
                Tambah Rencana / Target
              </button>
            </div>

            {/* REPORT ACTION PLAN TERBAGI PER BULAN */}
            {groupedByMonth.length === 0 ? (
              <div className="paper-card p-8 text-center">
                <p className="text-[0.9375rem] font-semibold text-[var(--ink)]">
                  Belum ada rincian aktivitas atau target pada Action Plan ini
                </p>
                <p className="mt-1 text-[0.8125rem] text-[var(--ink-muted)]">
                  Klik tombol <strong>+ Tambah Rencana / Target</strong> untuk mulai menyusun agenda mingguan, target skor TO, atau target kualitatif per bulan.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {groupedByMonth.map(({ bulan, items: monthItems }) => {
                  const doneCount = monthItems.filter((x) => x.status === 'tercapai').length;
                  return (
                    <div key={bulan} className="paper-card overflow-hidden">
                      {/* Header Bulan */}
                      <div
                        className="paper-dashed flex flex-wrap items-center justify-between gap-2 border-b px-5 py-3.5"
                        style={{ backgroundColor: 'var(--paper-tint)' }}
                      >
                        <div className="flex items-center gap-2">
                          <Calendar size={17} style={{ color: 'var(--brand-600)' }} />
                          <h3 className="heading-font text-[1rem] font-bold text-[var(--ink)]">
                            {formatBulanIndo(bulan)}
                          </h3>
                        </div>
                        <span
                          className="tabular-nums rounded-full px-3 py-0.5 text-[0.75rem] font-semibold"
                          style={{ backgroundColor: 'var(--paper-card)', color: 'var(--brand-600)' }}
                        >
                          {doneCount} / {monthItems.length} Tercapai
                        </span>
                      </div>

                      {/* Daftar Item dalam Bulan Tersebut */}
                      <div
                        className="divide-y divide-dashed p-5"
                        style={{ borderColor: 'var(--paper-line)' }}
                      >
                        {monthItems.map((it) => {
                          const st = STATUS_META[it.status];
                          return (
                            <div
                              key={it.id}
                              className="flex flex-col justify-between gap-3 py-3.5 first:pt-0 last:pb-0 sm:flex-row sm:items-start"
                            >
                              <div className="space-y-1.5">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  {/* Badge Tipe */}
                                  {it.tipe === 'target_skor' ? (
                                    <span
                                      className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[0.71875rem] font-semibold"
                                      style={{
                                        backgroundColor: 'var(--mango-100)',
                                        color: 'var(--mango-700)',
                                      }}
                                    >
                                      <Target size={12} /> Target Skor {it.jenis_to}
                                    </span>
                                  ) : it.tipe === 'target_kualitatif' ? (
                                    <span
                                      className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[0.71875rem] font-semibold"
                                      style={{
                                        backgroundColor: 'var(--lavender-bg)',
                                        color: 'var(--lavender-text)',
                                      }}
                                    >
                                      <Sparkles size={12} /> Target Kualitatif
                                    </span>
                                  ) : (
                                    <span
                                      className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[0.71875rem] font-semibold"
                                      style={{
                                        backgroundColor: 'var(--brand-50)',
                                        color: 'var(--brand-600)',
                                      }}
                                    >
                                      <ListChecks size={12} /> Aktivitas
                                    </span>
                                  )}

                                  {it.minggu_ke && (
                                    <span
                                      className="rounded-full px-2.5 py-0.5 text-[0.71875rem] font-semibold"
                                      style={{
                                        backgroundColor: 'var(--paper-tint)',
                                        color: 'var(--ink-soft)',
                                      }}
                                    >
                                      Minggu ke-{it.minggu_ke}
                                    </span>
                                  )}

                                  {it.tanggal_target && (
                                    <span className="tabular-nums text-[0.75rem] text-[var(--ink-muted)]">
                                      • Target: {it.tanggal_target}
                                    </span>
                                  )}
                                </div>

                                <p className="text-[0.9375rem] font-bold text-[var(--ink)]">
                                  {it.judul}
                                </p>

                                {it.deskripsi && (
                                  <p className="text-[0.8125rem] leading-relaxed text-[var(--ink-soft)]">
                                    {it.deskripsi}
                                  </p>
                                )}

                                {/* Chips Detail Target Skor TO */}
                                {it.tipe === 'target_skor' && it.target_skor && (
                                  <div className="flex flex-wrap gap-1.5 pt-1">
                                    {Object.entries(it.target_skor).map(([k, val]) => (
                                      <span
                                        key={k}
                                        className="tabular-nums rounded-[8px] px-2.5 py-1 text-[0.75rem] font-bold"
                                        style={{
                                          backgroundColor: 'var(--mango-50)',
                                          color: 'var(--mango-700)',
                                        }}
                                      >
                                        {k.replace('_', ' ').toUpperCase()}: {val}
                                      </span>
                                    ))}
                                  </div>
                                )}
                              </div>

                              {/* Status Toggle & Edit/Delete */}
                              <div className="flex shrink-0 items-center gap-1.5 self-end sm:self-start">
                                <button
                                  type="button"
                                  onClick={() => handleCycleStatus(it)}
                                  title="Klik untuk ubah status progres"
                                  className="rounded-full px-3 py-1 text-[0.75rem] font-semibold transition"
                                  style={{ backgroundColor: st.bg, color: st.text }}
                                >
                                  {st.label}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openItemModal(it)}
                                  className="rounded-full p-1.5 text-[var(--ink-soft)] hover:bg-[var(--paper-tint)]"
                                  aria-label="Edit item"
                                >
                                  <Pencil size={14} />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteItem(it.id)}
                                  className="rounded-full p-1.5 text-[var(--rose-text)] hover:bg-[var(--rose-bg)]"
                                  aria-label="Hapus item"
                                >
                                  <Trash2 size={14} />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {/* =========================================================
          NATIVE DIALOG: TAMBAH / EDIT ITEM ACTION PLAN
         ========================================================= */}
      <dialog
        ref={dialogRef}
        onClick={(e) => {
          if (e.target === dialogRef.current) dialogRef.current?.close();
        }}
        className="m-auto w-[calc(100%-1.5rem)] max-w-xl rounded-[20px] p-0 backdrop:bg-black/40"
        style={{
          backgroundColor: 'var(--paper-card)',
          color: 'var(--ink)',
          boxShadow: 'var(--shadow-nav)',
        }}
      >
        <form onSubmit={handleSaveItem} className="flex max-h-[88dvh] flex-col">
          <div className="paper-dashed flex items-center justify-between border-b px-5 py-4">
            <h3 className="heading-font text-[1.0625rem] font-bold">
              {editingItemId ? 'Edit Item Action Plan' : 'Tambah Rencana / Target Baru'}
            </h3>
            <button
              type="button"
              onClick={() => dialogRef.current?.close()}
              className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--ink-soft)] hover:bg-[var(--paper-tint)]"
            >
              <X size={18} />
            </button>
          </div>

          <div className="flex-1 space-y-3.5 overflow-y-auto p-5 text-[0.84375rem]">
            {/* Pilih Tipe Item */}
            <div>
              <label className="block text-[0.71875rem] font-bold uppercase text-[var(--ink-muted)]">
                Jenis Item
              </label>
              <div className="mt-1.5 grid grid-cols-3 gap-2">
                {[
                  { id: 'aktivitas', label: 'Aktivitas Belajar' },
                  { id: 'target_skor', label: 'Target Skor TO' },
                  { id: 'target_kualitatif', label: 'Target Kualitatif' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setItemForm({ ...itemForm, tipe: opt.id as any })}
                    className="rounded-[10px] py-2 text-[0.78125rem] font-semibold transition"
                    style={{
                      backgroundColor:
                        itemForm.tipe === opt.id ? 'var(--brand-solid)' : 'var(--paper-tint)',
                      color: itemForm.tipe === opt.id ? '#FFFFFF' : 'var(--ink-soft)',
                    }}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Bulan, Minggu, & Tanggal Target */}
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-[0.71875rem] font-bold uppercase text-[var(--ink-muted)]">
                  Bulan *
                </label>
                <input
                  type="month"
                  required
                  value={itemForm.bulan}
                  onChange={(e) => setItemForm({ ...itemForm, bulan: e.target.value })}
                  className="mt-1 w-full rounded-[10px] px-3 py-2"
                  style={{ backgroundColor: 'var(--paper-tint)' }}
                />
              </div>
              <div>
                <label className="block text-[0.71875rem] font-bold uppercase text-[var(--ink-muted)]">
                  Minggu Ke-
                </label>
                <select
                  value={itemForm.minggu_ke}
                  onChange={(e) => setItemForm({ ...itemForm, minggu_ke: e.target.value })}
                  className="mt-1 w-full rounded-[10px] px-3 py-2"
                  style={{ backgroundColor: 'var(--paper-tint)' }}
                >
                  <option value="">Sepanjang Bulan</option>
                  <option value="1">Minggu 1</option>
                  <option value="2">Minggu 2</option>
                  <option value="3">Minggu 3</option>
                  <option value="4">Minggu 4</option>
                </select>
              </div>
              <div>
                <label className="block text-[0.71875rem] font-bold uppercase text-[var(--ink-muted)]">
                  Tanggal Target
                </label>
                <input
                  type="date"
                  value={itemForm.tanggal_target}
                  onChange={(e) => setItemForm({ ...itemForm, tanggal_target: e.target.value })}
                  className="mt-1 w-full rounded-[10px] px-3 py-2"
                  style={{ backgroundColor: 'var(--paper-tint)' }}
                />
              </div>
            </div>

            {/* Judul & Deskripsi */}
            <div>
              <label className="block text-[0.71875rem] font-bold uppercase text-[var(--ink-muted)]">
                Judul Rencana / Target *
              </label>
              <input
                type="text"
                required
                placeholder={
                  itemForm.tipe === 'target_skor'
                    ? 'Contoh: Target Try Out UTBK Periode Januari'
                    : itemForm.tipe === 'target_kualitatif'
                    ? 'Contoh: Tuntas 300 Soal Latihan Penalaran Kuantitatif'
                    : 'Contoh: Drilling Soal PK & PM setiap Selasa-Kamis'
                }
                value={itemForm.judul}
                onChange={(e) => setItemForm({ ...itemForm, judul: e.target.value })}
                className="mt-1 w-full rounded-[10px] px-3 py-2"
                style={{ backgroundColor: 'var(--paper-tint)' }}
              />
            </div>

            {/* Form Khusus Target Skor TO */}
            {itemForm.tipe === 'target_skor' && (
              <div
                className="space-y-3 rounded-[12px] p-3.5"
                style={{ backgroundColor: 'var(--mango-50)' }}
              >
                <div className="flex items-center justify-between">
                  <label className="text-[0.71875rem] font-bold uppercase text-[var(--mango-700)]">
                    Jenis Try Out
                  </label>
                  <select
                    value={itemForm.jenis_to}
                    onChange={(e) => setItemForm({ ...itemForm, jenis_to: e.target.value as any })}
                    className="rounded-[8px] px-3 py-1 text-[0.8125rem] font-semibold"
                    style={{ backgroundColor: 'var(--paper-card)' }}
                  >
                    <option value="UTBK">UTBK</option>
                    <option value="SKD">SKD</option>
                    <option value="Lainnya">TO Lainnya</option>
                  </select>
                </div>

                {itemForm.jenis_to === 'UTBK' && (
                  <div className="grid grid-cols-4 gap-2">
                    {[
                      { k: 'rata_rata', l: 'Rata-rata' },
                      { k: 'pu', l: 'PU' },
                      { k: 'ppu', l: 'PPU' },
                      { k: 'pbm', l: 'PBM' },
                      { k: 'pk', l: 'PK' },
                      { k: 'lbi', l: 'LBI' },
                      { k: 'lbe', l: 'LBE' },
                      { k: 'pm', l: 'PM' },
                    ].map((f) => (
                      <div key={f.k}>
                        <label className="block text-[0.6875rem] font-bold text-[var(--mango-700)]">
                          {f.l}
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          placeholder="-"
                          value={itemForm.skorFields[f.k] || ''}
                          onChange={(e) =>
                            setItemForm({
                              ...itemForm,
                              skorFields: { ...itemForm.skorFields, [f.k]: e.target.value },
                            })
                          }
                          className="tabular-nums mt-0.5 w-full rounded-[8px] px-2 py-1 text-[0.8125rem]"
                          style={{ backgroundColor: 'var(--paper-card)' }}
                        />
                      </div>
                    ))}
                  </div>
                )}

                {itemForm.jenis_to === 'SKD' && (
                  <div className="grid grid-cols-4 gap-2">
                    {[
                      { k: 'total', l: 'Total SKD' },
                      { k: 'twk', l: 'TWK' },
                      { k: 'tiu', l: 'TIU' },
                      { k: 'tkp', l: 'TKP' },
                    ].map((f) => (
                      <div key={f.k}>
                        <label className="block text-[0.6875rem] font-bold text-[var(--mango-700)]">
                          {f.l}
                        </label>
                        <input
                          type="number"
                          placeholder="-"
                          value={itemForm.skorFields[f.k] || ''}
                          onChange={(e) =>
                            setItemForm({
                              ...itemForm,
                              skorFields: { ...itemForm.skorFields, [f.k]: e.target.value },
                            })
                          }
                          className="tabular-nums mt-0.5 w-full rounded-[8px] px-2 py-1 text-[0.8125rem]"
                          style={{ backgroundColor: 'var(--paper-card)' }}
                        />
                      </div>
                    ))}
                  </div>
                )}

                {itemForm.jenis_to === 'Lainnya' && (
                  <div>
                    <label className="block text-[0.6875rem] font-bold text-[var(--mango-700)]">
                      Target Nilai / Skor
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      placeholder="Masukkan target skor"
                      value={itemForm.skorFields.skor_target || ''}
                      onChange={(e) =>
                        setItemForm({
                          ...itemForm,
                          skorFields: { ...itemForm.skorFields, skor_target: e.target.value },
                        })
                      }
                      className="tabular-nums mt-0.5 w-full rounded-[8px] px-2.5 py-1.5 text-[0.8125rem]"
                      style={{ backgroundColor: 'var(--paper-card)' }}
                    />
                  </div>
                )}
              </div>
            )}

            <div>
              <label className="block text-[0.71875rem] font-bold uppercase text-[var(--ink-muted)]">
                Catatan / Detail Pelaksanaan
              </label>
              <textarea
                rows={2}
                value={itemForm.deskripsi}
                onChange={(e) => setItemForm({ ...itemForm, deskripsi: e.target.value })}
                placeholder="Rincian langkah atau indikator keberhasilan..."
                className="mt-1 w-full rounded-[10px] p-2.5"
                style={{ backgroundColor: 'var(--paper-tint)' }}
              />
            </div>

            <div>
              <label className="block text-[0.71875rem] font-bold uppercase text-[var(--ink-muted)]">
                Status Progres
              </label>
              <select
                value={itemForm.status}
                onChange={(e) => setItemForm({ ...itemForm, status: e.target.value as any })}
                className="mt-1 w-full rounded-[10px] px-3 py-2"
                style={{ backgroundColor: 'var(--paper-tint)' }}
              >
                <option value="belum">Belum Mulai</option>
                <option value="berjalan">Sedang Berjalan</option>
                <option value="tercapai">Tercapai</option>
              </select>
            </div>
          </div>

          <div className="paper-dashed flex justify-end gap-2 border-t px-5 py-3.5">
            <button
              type="button"
              onClick={() => dialogRef.current?.close()}
              className="rounded-full px-4 py-2 text-[0.8125rem] font-semibold text-[var(--ink-soft)]"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={savingItem}
              className="flex items-center gap-1.5 rounded-full px-5 py-2 text-[0.8125rem] font-semibold disabled:opacity-60"
              style={{ backgroundColor: 'var(--mango-500)', color: 'var(--ink-on-accent)' }}
            >
              {savingItem ? <Loader2 size={15} className="animate-spin" /> : <CheckCircle2 size={15} />}
              Simpan Item
            </button>
          </div>
        </form>
      </dialog>
    </div>
  );
}