'use client';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import * as XLSX from 'xlsx';
import { createClient } from '@/lib/supabase/client';
import { usePortalData } from '@/components/PortalProvider';
import {
  Download,
  Trash2,
  AlertTriangle,
  Loader2,
  CheckCircle2,
  Database,
  X,
} from 'lucide-react';

interface ManagedTable {
  key: string;
  label: string;
  desc: string;
  warning?: string;
}

const STUDENT_TABLES: ManagedTable[] = [
  {
    key: 'siswa_list',
    label: 'Daftar Siswa (siswa_list)',
    desc: 'Data induk siswa, kelas, program, kurikulum, & wali kelas.',
    warning: 'Menghapus siswa_list otomatis menghapus log, TO, konsultasi, & action plan terkait (CASCADE).',
  },
  {
    key: 'siswa_capaian',
    label: 'Capaian Materi (siswa_capaian)',
    desc: 'Nilai dan deskripsi capaian materi per periode.',
  },
  {
    key: 'siswa_tugas',
    label: 'Rekap Tugas (siswa_tugas)',
    desc: 'Riwayat pengumpulan dan nilai tugas harian siswa.',
  },
  {
    key: 'siswa_sikap_aktif',
    label: 'Sikap & Keaktifan (siswa_sikap_aktif)',
    desc: 'Predikat serta kategori sikap dan keaktifan siswa.',
  },
  {
    key: 'siswa_catatan',
    label: 'Catatan Wali Kelas (siswa_catatan)',
    desc: 'Catatan perkembangan siswa per periode.',
  },
  {
    key: 'siswa_presensi',
    label: 'Presensi (siswa_presensi)',
    desc: 'Log kehadiran siswa per sesi dan mata pelajaran.',
  },
  {
    key: 'riwayat_to',
    label: 'Riwayat Try Out (riwayat_to)',
    desc: 'Skor dan pengerjaan soal Try Out UTBK & SKD.',
  },
  {
    key: 'soal_id',
    label: 'Master Soal TO (soal_id)',
    desc: 'Mapping ID soal ke subtes dan materi Try Out.',
  },
];

export function DataMaintenance() {
  const router = useRouter();
  const supabase = createClient();
  const { refreshSiswa } = usePortalData();

  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);

  // State Modal Konfirmasi Reset
  const [resetTarget, setResetTarget] = useState<{ key: string; label: string; warning?: string } | null>(null);
  const [confirmText, setConfirmText] = useState('');
  const [resetting, setResetting] = useState(false);

  /** Tarik seluruh baris tabel dengan pagination (anti-terpotong limit 1000 Supabase) */
  async function fetchAllRows(tableName: string): Promise<Record<string, unknown>[]> {
    const pageSize = 1000;
    let from = 0;
    const allRows: Record<string, unknown>[] = [];

    while (true) {
      const { data, error } = await supabase
        .from(tableName)
        .select('*')
        .range(from, from + pageSize - 1);

      if (error) throw error;
      if (!data || data.length === 0) break;

      allRows.push(...data);
      if (data.length < pageSize) break;
      from += pageSize;
    }

    // Stringify kolom JSONB agar rapi di Excel & siap di-import ulang
    return allRows.map((row) => {
      const cleaned: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(row)) {
        if (v !== null && typeof v === 'object') {
          cleaned[k] = JSON.stringify(v);
        } else {
          cleaned[k] = v;
        }
      }
      return cleaned;
    });
  }

  /** Download 1 Tabel ke Excel (.xlsx) */
  async function handleDownloadSingle(tableKey: string) {
    setBusyKey(`dl_${tableKey}`);
    setFeedback(null);
    try {
      const rows = await fetchAllRows(tableKey);
      const wb = XLSX.utils.book_new();
      const ws = XLSX.utils.json_to_sheet(rows.length > 0 ? rows : [{ info: 'Tabel kosong' }]);
      XLSX.utils.book_append_sheet(wb, ws, tableKey.slice(0, 31));

      const today = new Date().toISOString().slice(0, 10);
      XLSX.writeFile(wb, `backup_${tableKey}_${today}.xlsx`);
      setFeedback({ type: 'ok', msg: `Berhasil mengunduh ${rows.length} baris dari tabel ${tableKey}.` });
    } catch (err: any) {
      setFeedback({ type: 'err', msg: `Gagal download ${tableKey}: ${err?.message || 'Error'}` });
    } finally {
      setBusyKey(null);
    }
  }

  /** Download Semua Tabel Siswa dalam 1 File Excel Multi-Sheet */
  async function handleDownloadAll() {
    setBusyKey('dl_ALL');
    setFeedback(null);
    try {
      const wb = XLSX.utils.book_new();
      let totalRows = 0;

      for (const tbl of STUDENT_TABLES) {
        const rows = await fetchAllRows(tbl.key);
        totalRows += rows.length;
        const ws = XLSX.utils.json_to_sheet(rows.length > 0 ? rows : [{ info: 'Tabel kosong' }]);
        XLSX.utils.book_append_sheet(wb, ws, tbl.key.slice(0, 31));
      }

      const today = new Date().toISOString().slice(0, 10);
      XLSX.writeFile(wb, `backup_lengkap_data_siswa_${today}.xlsx`);
      setFeedback({
        type: 'ok',
        msg: `Backup lengkap selesai! Total ${totalRows} baris dari ${STUDENT_TABLES.length} tabel berhasil diunduh.`,
      });
    } catch (err: any) {
      setFeedback({ type: 'err', msg: `Gagal membuat backup lengkap: ${err?.message || 'Error'}` });
    } finally {
      setBusyKey(null);
    }
  }

  /** Buka Modal Konfirmasi Reset */
  function openResetModal(key: string, label: string, warning?: string) {
    setResetTarget({ key, label, warning });
    setConfirmText('');
    dialogRef.current?.showModal();
  }

  /** Eksekusi RPC Reset di Supabase */
  async function handleConfirmReset() {
    if (!resetTarget || confirmText.trim().toUpperCase() !== 'RESET') return;
    setResetting(true);
    setFeedback(null);

    try {
      const { data, error } = await supabase.rpc('admin_reset_student_data', {
        target_table: resetTarget.key,
      });

      if (error) throw error;

      await refreshSiswa();
      router.refresh();
      setFeedback({ type: 'ok', msg: String(data || 'Data berhasil direset.') });
      dialogRef.current?.close();
    } catch (err: any) {
      setFeedback({ type: 'err', msg: `Gagal mereset data: ${err?.message || 'Error'}` });
    } finally {
      setResetting(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* BANNER AKSI CEPAT: BACKUP SEMUA & RESET SEMUA */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Kartu Backup Lengkap */}
        <section className="paper-card flex flex-col justify-between gap-4 p-5" style={{ backgroundColor: 'var(--brand-50)' }}>
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-[var(--brand-600)]">
              <Database size={18} />
              <span className="text-[0.6875rem] font-bold tracking-[0.1em] uppercase">
                Backup & Pembaruan
              </span>
            </div>
            <h2 className="heading-font text-[1.0625rem] font-bold text-[var(--ink)]">
              Download Semua Data Siswa (.xlsx)
            </h2>
            <p className="text-[0.8125rem] text-[var(--ink-soft)]">
              Unduh seluruh 8 tabel data siswa dalam 1 file Excel multi-sheet. Format kolom sudah sesuai dengan parser Import untuk keperluan backup atau edit massal.
            </p>
          </div>
          <div>
            <button
              type="button"
              disabled={busyKey !== null}
              onClick={handleDownloadAll}
              className="inline-flex items-center gap-2 rounded-full px-5 py-2 text-[0.8125rem] font-semibold text-white transition disabled:opacity-60"
              style={{ backgroundColor: 'var(--brand-solid)' }}
            >
              {busyKey === 'dl_ALL' ? <Loader2 size={15} className="animate-spin" /> : <Download size={15} />}
              {busyKey === 'dl_ALL' ? 'Mengunduh Semua Tabel...' : 'Download Backup Lengkap'}
            </button>
          </div>
        </section>

        {/* Kartu Reset Total */}
        <section className="paper-card flex flex-col justify-between gap-4 p-5" style={{ backgroundColor: 'var(--rose-bg)' }}>
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-[var(--rose-text)]">
              <AlertTriangle size={18} />
              <span className="text-[0.6875rem] font-bold tracking-[0.1em] uppercase">
                Zona Reset Total
              </span>
            </div>
            <h2 className="heading-font text-[1.0625rem] font-bold text-[var(--ink)]">
              Reset Seluruh Data Siswa dari 0
            </h2>
            <p className="text-[0.8125rem] text-[var(--ink-soft)]">
              Mengosongkan <strong>siswa_list</strong> beserta seluruh log capaian, tugas, sikap, catatan, presensi, TO, konsultasi, & action plan. Data master kampus PTN/Sekdin tetap aman.
            </p>
          </div>
          <div>
            <button
              type="button"
              disabled={busyKey !== null}
              onClick={() =>
                openResetModal(
                  'ALL',
                  'SELURUH DATA SISWA (Semua Tabel)',
                  'Tindakan ini akan menghapus semua data siswa, presensi, capaian, tugas, sikap, catatan, riwayat TO, konsultasi, dan action plan secara permanen. Pastikan Anda sudah menekan tombol Backup terlebih dahulu.'
                )
              }
              className="inline-flex items-center gap-2 rounded-full px-5 py-2 text-[0.8125rem] font-semibold text-white transition disabled:opacity-60"
              style={{ backgroundColor: '#C53030' }}
            >
              <Trash2 size={15} />
              Reset Semua Data Siswa
            </button>
          </div>
        </section>
      </div>

      {feedback && (
        <div
          className="flex items-center gap-2 rounded-[12px] px-4 py-2.5 text-[0.84375rem] font-medium"
          style={{
            backgroundColor: feedback.type === 'err' ? 'var(--rose-bg)' : 'var(--sage-bg)',
            color: feedback.type === 'err' ? 'var(--rose-text)' : 'var(--sage-text)',
          }}
        >
          {feedback.type === 'err' ? <AlertTriangle size={16} /> : <CheckCircle2 size={16} />}
          {feedback.msg}
        </div>
      )}

      {/* DAFTAR PER TABEL: DOWNLOAD & RESET SATUAN */}
      <div className="paper-card overflow-hidden p-5">
        <h3 className="heading-font text-[1rem] font-bold text-[var(--ink)]">
          Backup & Reset per Tabel
        </h3>
        <p className="mt-0.5 text-[0.78125rem] text-[var(--ink-muted)]">
          Unduh atau kosongkan tabel tertentu secara terpisah tanpa memengaruhi tabel lain.
        </p>

        <div className="mt-4 divide-y divide-dashed" style={{ borderColor: 'var(--paper-line)' }}>
          {STUDENT_TABLES.map((tbl) => (
            <div
              key={tbl.key}
              className="flex flex-col justify-between gap-3 py-3.5 sm:flex-row sm:items-center"
            >
              <div>
                <p className="text-[0.875rem] font-bold text-[var(--ink)]">{tbl.label}</p>
                <p className="text-[0.78125rem] text-[var(--ink-soft)]">{tbl.desc}</p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  disabled={busyKey !== null}
                  onClick={() => handleDownloadSingle(tbl.key)}
                  className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[0.78125rem] font-semibold transition disabled:opacity-50"
                  style={{ backgroundColor: 'var(--brand-50)', color: 'var(--brand-600)' }}
                >
                  {busyKey === `dl_${tbl.key}` ? (
                    <Loader2 size={14} className="animate-spin" />
                  ) : (
                    <Download size={14} />
                  )}
                  Download
                </button>
                <button
                  type="button"
                  disabled={busyKey !== null}
                  onClick={() => openResetModal(tbl.key, tbl.label, tbl.warning)}
                  className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[0.78125rem] font-semibold transition disabled:opacity-50"
                  style={{ backgroundColor: 'var(--rose-bg)', color: 'var(--rose-text)' }}
                >
                  <Trash2 size={14} />
                  Reset
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* MODAL KONFIRMASI RESET */}
      <dialog
        ref={dialogRef}
        onClick={(e) => {
          if (e.target === dialogRef.current) dialogRef.current?.close();
        }}
        className="m-auto w-[calc(100%-1.5rem)] max-w-md rounded-[20px] p-0 backdrop:bg-black/40"
        style={{ backgroundColor: 'var(--paper-card)', color: 'var(--ink)', boxShadow: 'var(--shadow-nav)' }}
      >
        <div className="p-5 space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2 text-[var(--rose-text)]">
              <AlertTriangle size={20} />
              <h3 className="heading-font text-[1.0625rem] font-bold">Konfirmasi Reset Data</h3>
            </div>
            <button
              type="button"
              onClick={() => dialogRef.current?.close()}
              className="rounded-full p-1 text-[var(--ink-soft)] hover:bg-[var(--paper-tint)]"
            >
              <X size={18} />
            </button>
          </div>

          <p className="text-[0.84375rem] text-[var(--ink-soft)]">
            Anda akan mengosongkan: <strong className="text-[var(--ink)]">{resetTarget?.label}</strong>.
          </p>

          {resetTarget?.warning && (
            <div className="rounded-[10px] p-3 text-[0.78125rem]" style={{ backgroundColor: 'var(--rose-bg)', color: 'var(--rose-text)' }}>
              {resetTarget.warning}
            </div>
          )}

          <div>
            <label className="block text-[0.75rem] font-semibold text-[var(--ink-soft)]">
              Ketik <strong className="text-[var(--rose-text)]">RESET</strong> untuk melanjutkan:
            </label>
            <input
              type="text"
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              placeholder="Ketik RESET"
              className="mt-1.5 w-full rounded-[10px] px-3 py-2 text-[0.875rem] font-semibold uppercase"
              style={{ backgroundColor: 'var(--paper-tint)' }}
            />
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => dialogRef.current?.close()}
              className="rounded-full px-4 py-2 text-[0.8125rem] font-semibold text-[var(--ink-soft)]"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={confirmText.trim().toUpperCase() !== 'RESET' || resetting}
              onClick={handleConfirmReset}
              className="inline-flex items-center gap-1.5 rounded-full px-5 py-2 text-[0.8125rem] font-semibold text-white disabled:opacity-40"
              style={{ backgroundColor: '#C53030' }}
            >
              {resetting ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />}
              {resetting ? 'Menghapus...' : 'Ya, Kosongkan Data'}
            </button>
          </div>
        </div>
      </dialog>
    </div>
  );
}