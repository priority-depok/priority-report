'use client';

import { useState, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import * as XLSX from 'xlsx';
import { createClient } from '@/lib/supabase/client';
import { DataMaintenance } from './DataMaintenance';
import {
  TABLE_CONFIGS,
  parseSheetForTable,
  type ImportTable,
} from '@/lib/excelParser';
import {
  CampusManager,
  type PtnRow,
  type SekdinRow,
  type JadwalRow,
} from './CampusManager';
import {
  Upload,
  Users,
  Building2,
  CheckCircle2,
  AlertTriangle,
  Database,
  Loader2,
  Layers,
} from 'lucide-react';

interface ProfileRow {
  id: string;
  nama: string;
  email: string;
  role: string;
}

interface SiswaRow {
  id: number;
  nama: string;
  program: string | null;
  kelas: string | null;
  wali_kelas_id: string | null;
}

export function AdminClient({
  initialSiswa,
  waliList,
  initialPtn,
  initialSekdin,
  initialJadwal,
}: {
  initialSiswa: SiswaRow[];
  waliList: ProfileRow[];
  initialPtn: PtnRow[];
  initialSekdin: SekdinRow[];
  initialJadwal: JadwalRow[];
}) {
  const router = useRouter();
  const supabase = createClient();
  const [activeTab, setActiveTab] = useState<'assign' | 'import' | 'kampus' | 'maintenance'>('assign');

  // --- STATE ASSIGN WALI KELAS ---
  const [siswaList, setSiswaList] = useState<SiswaRow[]>(initialSiswa);
  const [filterKelas, setFilterKelas] = useState<string>('ALL');
  const [bulkWaliId, setBulkWaliId] = useState<string>('');
  const [savingAssign, setSavingAssign] = useState(false);
  const [assignMsg, setAssignMsg] = useState<string | null>(null);

  const kelasOptions = useMemo(() => {
    const set = new Set(siswaList.map((s) => s.kelas || 'Tanpa Kelas'));
    return Array.from(set).sort();
  }, [siswaList]);

  const filteredSiswa = useMemo(() => {
    if (filterKelas === 'ALL') return siswaList;
    return siswaList.filter((s) => (s.kelas || 'Tanpa Kelas') === filterKelas);
  }, [siswaList, filterKelas]);

  async function handleAssignSingle(siswaId: number, waliId: string) {
    const val = waliId || null;
    setSiswaList((prev) => prev.map((s) => (s.id === siswaId ? { ...s, wali_kelas_id: val } : s)));
    await supabase.from('siswa_list').update({ wali_kelas_id: val }).eq('id', siswaId);
  }

  async function handleBulkAssign() {
    if (filterKelas === 'ALL' || !bulkWaliId) return;
    setSavingAssign(true);
    setAssignMsg(null);
    const targetIds = filteredSiswa.map((s) => s.id);
    const { error } = await supabase
      .from('siswa_list')
      .update({ wali_kelas_id: bulkWaliId })
      .in('id', targetIds);
    if (!error) {
      setSiswaList((prev) =>
        prev.map((s) => (targetIds.includes(s.id) ? { ...s, wali_kelas_id: bulkWaliId } : s))
      );
      setAssignMsg(`Berhasil menugaskan ${targetIds.length} siswa kelas ${filterKelas}.`);
    }
    setSavingAssign(false);
  }

  // --- STATE IMPORT 1-KLIK SEMUA SHEET KAMPUS ---
  const [batchImporting, setBatchImporting] = useState(false);
  const [batchLogs, setBatchLogs] = useState<{ table: string; status: 'loading' | 'ok' | 'skip' | 'err'; msg: string }[]>([]);

  async function handleBatchCampusUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setBatchImporting(true);
    setBatchLogs([]);

    const buffer = await file.arrayBuffer();
    const wb = XLSX.read(new Uint8Array(buffer), { type: 'array' });
    const campusConfigs = TABLE_CONFIGS.filter((c) => c.group === 'kampus');

    for (const cfg of campusConfigs) {
      setBatchLogs((prev) => [...prev, { table: cfg.value, status: 'loading', msg: 'Memproses...' }]);

      const { rows, foundSheet } = parseSheetForTable(wb, cfg.value, false);
      if (!foundSheet || rows.length === 0) {
        setBatchLogs((prev) =>
          prev.map((l) =>
            l.table === cfg.value
              ? { ...l, status: 'skip', msg: foundSheet ? 'Sheet kosong (dilewati)' : 'Sheet tidak ditemukan (dilewati)' }
              : l
          )
        );
        continue;
      }

      const chunkSize = cfg.chunkSize || 200;
      let errMsg: string | null = null;

      for (let i = 0; i < rows.length; i += chunkSize) {
        const chunk = rows.slice(i, i + chunkSize);
        const query = cfg.conflictKey
          ? supabase.from(cfg.value).upsert(chunk, { onConflict: cfg.conflictKey })
          : supabase.from(cfg.value).insert(chunk);

        const { error } = await query;
        if (error) {
          errMsg = `Batch ${Math.floor(i / chunkSize) + 1}: ${error.message}`;
          break;
        }
      }

      setBatchLogs((prev) =>
        prev.map((l) =>
          l.table === cfg.value
            ? errMsg
              ? { ...l, status: 'err', msg: errMsg }
              : { ...l, status: 'ok', msg: `${rows.length} baris berhasil masuk` }
            : l
        )
      );

      if (errMsg) break; // Hentikan jika parent tabel gagal agar FK tidak error berantai
    }

    setBatchImporting(false);
    router.refresh();
  }

  // --- STATE IMPORT SINGLE TABLE ---
  const [targetTable, setTargetTable] = useState<ImportTable>('ptn_rows');
  const [parsedRows, setParsedRows] = useState<Record<string, unknown>[]>([]);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState<string | null>(null);

  function handleSingleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportResult(null);

    const reader = new FileReader();
    reader.onload = (evt) => {
      const wb = XLSX.read(new Uint8Array(evt.target?.result as ArrayBuffer), { type: 'array' });
      const { rows, warnings: warnList } = parseSheetForTable(wb, targetTable, true);
      setParsedRows(rows);
      setWarnings(warnList);
    };
    reader.readAsArrayBuffer(file);
  }

  async function handleExecuteSingleImport() {
    if (parsedRows.length === 0) return;
    setImporting(true);
    setImportResult(null);

    const cfg = TABLE_CONFIGS.find((t) => t.value === targetTable);
    const chunkSize = cfg?.chunkSize || 200;
    let successCount = 0;

    for (let i = 0; i < parsedRows.length; i += chunkSize) {
      const chunk = parsedRows.slice(i, i + chunkSize);
      const query = cfg?.conflictKey
        ? supabase.from(targetTable).upsert(chunk, { onConflict: cfg.conflictKey })
        : supabase.from(targetTable).insert(chunk);

      const { error } = await query;
      if (error) {
        setImportResult(`Error di batch ${Math.floor(i / chunkSize) + 1}: ${error.message}`);
        setImporting(false);
        return;
      }
      successCount += chunk.length;
    }

    setImportResult(`Berhasil mengimpor ${successCount} baris ke tabel ${targetTable}.`);
    setParsedRows([]);
    setImporting(false);
    router.refresh();
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[0.65625rem] font-bold tracking-[0.12em] uppercase text-[var(--ink-muted)]">
            Panel Admin
          </p>
          <h1 className="heading-font text-[1.375rem] font-bold text-[var(--ink)]">
            Manajemen Wali Kelas, Data, & Kampus
          </h1>
        </div>

        <div className="flex flex-wrap rounded-full p-1" style={{ backgroundColor: 'var(--paper-card)', boxShadow: 'var(--shadow-paper)' }}>
          {[
            { id: 'assign', label: 'Assign Wali Kelas', icon: Users },
            { id: 'import', label: 'Import Excel / CSV', icon: Upload },
            { id: 'kampus', label: 'Daftar Kampus', icon: Building2 },
            { id: 'maintenance', label: 'PBackup & Reset', icon: Database },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id as any)}
                className="flex items-center gap-1.5 rounded-full px-4 py-1.5 text-[0.8125rem] font-semibold transition"
                style={{
                  backgroundColor: activeTab === t.id ? 'var(--brand-solid)' : 'transparent',
                  color: activeTab === t.id ? '#FFFFFF' : 'var(--ink-soft)',
                }}
              >
                <Icon size={15} />
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* TAB 1: ASSIGN WALI KELAS */}
      {activeTab === 'assign' && (
        <div className="paper-card p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setFilterKelas('ALL')}
                className="rounded-full px-3 py-1.5 text-[0.75rem] font-semibold"
                style={{
                  backgroundColor: filterKelas === 'ALL' ? 'var(--brand-solid)' : 'var(--paper-tint)',
                  color: filterKelas === 'ALL' ? '#FFFFFF' : 'var(--ink-soft)',
                }}
              >
                Semua ({siswaList.length})
              </button>
              {kelasOptions.map((kls) => (
                <button
                  key={kls}
                  type="button"
                  onClick={() => setFilterKelas(kls)}
                  className="rounded-full px-3 py-1.5 text-[0.75rem] font-semibold"
                  style={{
                    backgroundColor: filterKelas === kls ? 'var(--brand-solid)' : 'var(--paper-tint)',
                    color: filterKelas === kls ? '#FFFFFF' : 'var(--ink-soft)',
                  }}
                >
                  {kls}
                </button>
              ))}
            </div>

            {filterKelas !== 'ALL' && (
              <div className="flex items-center gap-2">
                <select
                  value={bulkWaliId}
                  onChange={(e) => setBulkWaliId(e.target.value)}
                  className="rounded-[10px] px-3 py-1.5 text-[0.8125rem] text-[var(--ink)]"
                  style={{ backgroundColor: 'var(--paper-tint)' }}
                >
                  <option value="">Pilih Wali Kelas untuk {filterKelas}...</option>
                  {waliList.map((w) => (
                    <option key={w.id} value={w.id}>{w.nama}</option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={!bulkWaliId || savingAssign}
                  onClick={handleBulkAssign}
                  className="rounded-full px-4 py-1.5 text-[0.8125rem] font-semibold disabled:opacity-50"
                  style={{ backgroundColor: 'var(--mango-500)', color: 'var(--ink-on-accent)' }}
                >
                  Terapkan ke {filterKelas}
                </button>
              </div>
            )}
          </div>

          {assignMsg && (
            <div className="mb-4 rounded-[12px] px-3.5 py-2 text-[0.8125rem] font-medium" style={{ backgroundColor: 'var(--sage-bg)', color: 'var(--sage-text)' }}>
              {assignMsg}
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-left text-[0.84375rem]">
              <thead>
                <tr className="paper-dashed border-b text-[0.71875rem] uppercase text-[var(--ink-muted)]">
                  <th scope="col" className="py-2.5 pr-3">ID</th>
                  <th scope="col" className="py-2.5 pr-3">Nama Siswa</th>
                  <th scope="col" className="py-2.5 pr-3">Kelas</th>
                  <th scope="col" className="py-2.5 pr-3">Program</th>
                  <th scope="col" className="py-2.5">Wali Kelas</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-dashed" style={{ borderColor: 'var(--paper-line)' }}>
                {filteredSiswa.map((s) => (
                  <tr key={s.id}>
                    <td className="tabular-nums py-2.5 pr-3 text-[var(--ink-muted)]">{s.id}</td>
                    <td className="py-2.5 pr-3 font-semibold text-[var(--ink)]">{s.nama}</td>
                    <td className="py-2.5 pr-3">{s.kelas || '-'}</td>
                    <td className="py-2.5 pr-3 text-[var(--ink-soft)]">{s.program || '-'}</td>
                    <td className="py-2.5">
                      <select
                        value={s.wali_kelas_id || ''}
                        onChange={(e) => handleAssignSingle(s.id, e.target.value)}
                        className="rounded-[10px] px-2.5 py-1.5 text-[0.8125rem] text-[var(--ink)]"
                        style={{ backgroundColor: 'var(--paper-tint)' }}
                      >
                        <option value="">-- Belum ditugaskan --</option>
                        {waliList.map((w) => (
                          <option key={w.id} value={w.id}>{w.nama}</option>
                        ))}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: IMPORT EXCEL / CSV */}
      {activeTab === 'import' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Kiri: 1-Klik Import Semua Sheet Kampus */}
          <section className="paper-card p-6 space-y-4 lg:col-span-6" style={{ backgroundColor: 'var(--mango-50)' }}>
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-[12px]" style={{ backgroundColor: 'var(--mango-500)', color: 'var(--ink-on-accent)' }}>
                <Layers size={20} />
              </div>
              <div>
                <p className="text-[0.65625rem] font-bold tracking-[0.12em] uppercase text-[var(--mango-700)]">
                  Rekomendasi Cepat
                </p>
                <h2 className="heading-font text-[1.0625rem] font-bold text-[var(--ink)]">
                  Import Semua Data Kampus (1-Klik)
                </h2>
              </div>
            </div>

            <p className="text-[0.8125rem] text-[var(--ink-soft)]">
              Upload file <code>Data Structure.xlsx</code> utuh. Sistem otomatis mengimpor <strong>11 sheet master kampus</strong> (PTN, Sekdin, Rumpun, Prodi, Kuota SNBP/SNBT/SKD, Skor, & Mandiri) sesuai urutan relasi database.
            </p>

            <input
              type="file"
              accept=".xlsx,.xls"
              disabled={batchImporting}
              onChange={handleBatchCampusUpload}
              className="w-full rounded-[12px] p-3 text-[0.84375rem] disabled:opacity-50"
              style={{ backgroundColor: 'var(--paper-card)' }}
            />

            {batchLogs.length > 0 && (
              <div className="space-y-1.5 rounded-[12px] p-3.5 text-[0.78125rem]" style={{ backgroundColor: 'var(--paper-card)' }}>
                {batchLogs.map((l) => (
                  <div key={l.table} className="flex items-center justify-between gap-2">
                    <span className="font-mono font-semibold text-[var(--ink)]">{l.table}</span>
                    <span
                      className="flex items-center gap-1 font-medium"
                      style={{
                        color:
                          l.status === 'ok'
                            ? 'var(--sage-text)'
                            : l.status === 'err'
                            ? 'var(--rose-text)'
                            : l.status === 'skip'
                            ? 'var(--ink-muted)'
                            : 'var(--brand-600)',
                      }}
                    >
                      {l.status === 'loading' && <Loader2 size={13} className="animate-spin" />}
                      {l.msg}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Kanan: Import Per Tabel (Kampus atau Siswa) */}
          <section className="paper-card p-6 space-y-4 lg:col-span-6">
            <div>
              <p className="text-[0.65625rem] font-bold tracking-[0.12em] uppercase text-[var(--ink-muted)]">
                Import Satuan
              </p>
              <h2 className="heading-font text-[1.0625rem] font-bold text-[var(--ink)]">
                Import per Tabel (Excel / CSV)
              </h2>
            </div>

            <div>
              <label className="mb-1.5 block text-[0.8125rem] font-semibold text-[var(--ink-soft)]">
                1. Pilih Tabel Tujuan
              </label>
              <select
                value={targetTable}
                onChange={(e) => {
                  setTargetTable(e.target.value as ImportTable);
                  setParsedRows([]);
                  setWarnings([]);
                  setImportResult(null);
                }}
                className="w-full rounded-[12px] px-3.5 py-2.5 text-[0.84375rem] text-[var(--ink)]"
                style={{ backgroundColor: 'var(--paper-tint)' }}
              >
                <optgroup label="Master Kampus & Prodi">
                  {TABLE_CONFIGS.filter((t) => t.group === 'kampus').map((t) => (
                    <option key={t.value} value={t.value}>{t.label}</option>
                  ))}
                </optgroup>
                <optgroup label="Data Siswa & Try Out">
                  {TABLE_CONFIGS.filter((t) => t.group === 'siswa').map((t) => (
                    <option key={t.value} value={t.value}>{t.label}</option>
                  ))}
                </optgroup>
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-[0.8125rem] font-semibold text-[var(--ink-soft)]">
                2. Upload File (.xlsx atau .csv)
              </label>
              <input
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={handleSingleFileChange}
                className="w-full rounded-[12px] p-3 text-[0.84375rem]"
                style={{ backgroundColor: 'var(--paper-tint)' }}
              />
            </div>

            {warnings.length > 0 && (
              <div className="rounded-[12px] p-3.5 text-[0.8125rem]" style={{ backgroundColor: 'var(--butter-bg)', color: 'var(--butter-text)' }}>
                <div className="flex items-center gap-1.5 font-semibold">
                  <AlertTriangle size={15} /> Peringatan Pembersihan:
                </div>
                <ul className="mt-1 list-disc pl-5">
                  {warnings.map((w, i) => <li key={i}>{w}</li>)}
                </ul>
              </div>
            )}

            {parsedRows.length > 0 && (
              <div className="flex items-center justify-between rounded-[12px] p-4" style={{ backgroundColor: 'var(--brand-50)' }}>
                <span className="text-[0.84375rem] font-semibold text-[var(--brand-600)]">
                  Siap diimpor: {parsedRows.length} baris
                </span>
                <button
                  type="button"
                  disabled={importing}
                  onClick={handleExecuteSingleImport}
                  className="flex items-center gap-2 rounded-full px-5 py-2 text-[0.84375rem] font-semibold disabled:opacity-60"
                  style={{ backgroundColor: 'var(--mango-500)', color: 'var(--ink-on-accent)' }}
                >
                  {importing ? <Loader2 size={15} className="animate-spin" /> : <CheckCircle2 size={15} />}
                  {importing ? 'Mengimpor...' : 'Mulai Import'}
                </button>
              </div>
            )}

            {importResult && (
              <div
                className="rounded-[12px] p-3.5 text-[0.84375rem] font-medium"
                style={{
                  backgroundColor: importResult.startsWith('Error') ? 'var(--rose-bg)' : 'var(--sage-bg)',
                  color: importResult.startsWith('Error') ? 'var(--rose-text)' : 'var(--sage-text)',
                }}
              >
                {importResult}
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 3: PENGATURAN DAFTAR KAMPUS */}
      {activeTab === 'kampus' && (
        <CampusManager
          initialPtn={initialPtn}
          initialSekdin={initialSekdin}
          initialJadwal={initialJadwal}
        />
      )}

      {/* TAB 4: BACKUP & RESET DATA */}
      {activeTab === 'maintenance' && <DataMaintenance />}

    </div>
  );
}