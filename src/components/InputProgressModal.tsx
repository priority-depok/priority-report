'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import * as XLSX from 'xlsx';
import { createClient } from '@/lib/supabase/client';
import { X, Plus, Trash2, Upload, Table as TableIcon, CheckCircle2, Loader2 } from 'lucide-react';

export type ProgressType = 'capaian' | 'tugas' | 'sikap' | 'to';

export interface SimpleSiswa {
  id: number;
  nama: string;
  kelas: string | null;
}

interface InputProgressModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  kelas?: string;
  students: SimpleSiswa[];
}

function genLogId(prefix: string, siswaId: string | number) {
  return `${prefix}_${siswaId}_${Date.now().toString(36).toUpperCase()}_${Math.random().toString(36).slice(2, 5).toUpperCase()}`;
}

export function InputProgressModal({
  isOpen,
  onClose,
  title,
  kelas,
  students,
}: InputProgressModalProps) {
  const router = useRouter();
  const supabase = createClient();
  const dialogRef = useRef<HTMLDialogElement | null>(null);

  const [dataType, setDataType] = useState<ProgressType>('capaian');
  const [mode, setMode] = useState<'manual' | 'csv'>('manual');
  const [rows, setRows] = useState<Record<string, string>[]>([]);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);

  // Header default untuk konteks batch 1 kelas (misal: periode, mapel, materi)
  const today = new Date().toISOString().slice(0, 10);
  const [defaultPeriode, setDefaultPeriode] = useState(today);
  const [defaultMapel, setDefaultMapel] = useState('');
  const [defaultMateri, setDefaultMateri] = useState('');
  const [defaultPaketTO, setDefaultPaketTO] = useState('');
  const [defaultJenisTO, setDefaultJenisTO] = useState<'UTBK' | 'SKD' | 'TKA' | 'Lainnya'>('UTBK');

  // Sinkronkan native <dialog>
  useEffect(() => {
    const el = dialogRef.current;
    if (!el) return;
    if (isOpen && !el.open) {
      el.showModal();
      initRows(dataType);
      setFeedback(null);
    } else if (!isOpen && el.open) {
      el.close();
    }
  }, [isOpen]);

  function createEmptyRow(type: ProgressType, s?: SimpleSiswa): Record<string, string> {
    const base = {
      id_siswa: s ? String(s.id) : '',
      nama_siswa: s ? s.nama : '',
      kelas: s?.kelas || kelas || '',
    };
    if (type === 'capaian') {
      return { ...base, periode: defaultPeriode, mapel: defaultMapel, materi: defaultMateri, deskripsi: '', nilai: '', predikat: '' };
    }
    if (type === 'tugas') {
      return { ...base, tanggal_akhir: defaultPeriode, mapel: defaultMapel, materi: defaultMateri, tanggal_kumpul: '', status: 'Tepat Waktu', nilai: '', predikat: '' };
    }
    if (type === 'sikap') {
      return { ...base, periode: defaultPeriode, sikap_predikat: 'B', sikap_kategori: 'Baik', keaktifan_predikat: 'B', keaktifan_kategori: 'Baik' };
    }
    return { ...base, paket_to: defaultPaketTO, jenis_to: defaultJenisTO, tanggal_to: defaultPeriode, total_benar: '', rata_rata: '' };
  }

  function initRows(type: ProgressType) {
    if (students.length > 0) {
      setRows(students.map((s) => createEmptyRow(type, s)));
    } else {
      setRows([createEmptyRow(type)]);
    }
  }

  function handleChangeType(type: ProgressType) {
    setDataType(type);
    setFeedback(null);
    initRows(type);
  }

  // Definisi kolom per tipe data
  const columns: { key: string; label: string; width?: string }[] =
    dataType === 'capaian'
      ? [
          { key: 'id_siswa', label: 'ID Siswa', width: '95px' },
          { key: 'nama_siswa', label: 'Nama (Ref)', width: '150px' },
          { key: 'periode', label: 'Periode', width: '120px' },
          { key: 'mapel', label: 'Mapel', width: '130px' },
          { key: 'materi', label: 'Materi', width: '150px' },
          { key: 'deskripsi', label: 'Deskripsi', width: '190px' },
          { key: 'nilai', label: 'Nilai', width: '75px' },
          { key: 'predikat', label: 'Predikat', width: '75px' },
        ]
      : dataType === 'tugas'
      ? [
          { key: 'id_siswa', label: 'ID Siswa', width: '95px' },
          { key: 'nama_siswa', label: 'Nama (Ref)', width: '150px' },
          { key: 'tanggal_akhir', label: 'Tenggat', width: '120px' },
          { key: 'mapel', label: 'Mapel', width: '120px' },
          { key: 'materi', label: 'Judul Tugas', width: '140px' },
          { key: 'tanggal_kumpul', label: 'Tgl Kumpul', width: '120px' },
          { key: 'status', label: 'Status', width: '110px' },
          { key: 'nilai', label: 'Nilai', width: '75px' },
          { key: 'predikat', label: 'Predikat', width: '75px' },
        ]
      : dataType === 'sikap'
      ? [
          { key: 'id_siswa', label: 'ID Siswa', width: '95px' },
          { key: 'nama_siswa', label: 'Nama (Ref)', width: '160px' },
          { key: 'periode', label: 'Periode', width: '120px' },
          { key: 'sikap_predikat', label: 'Pred. Sikap', width: '95px' },
          { key: 'sikap_kategori', label: 'Kat. Sikap', width: '120px' },
          { key: 'keaktifan_predikat', label: 'Pred. Aktif', width: '95px' },
          { key: 'keaktifan_kategori', label: 'Kat. Aktif', width: '120px' },
        ]
      : [
          { key: 'id_siswa', label: 'ID Siswa', width: '95px' },
          { key: 'nama_siswa', label: 'Nama (Ref)', width: '160px' },
          { key: 'paket_to', label: 'Paket TO', width: '150px' },
          { key: 'jenis_to', label: 'Jenis', width: '90px' },
          { key: 'tanggal_to', label: 'Tanggal', width: '120px' },
          { key: 'total_benar', label: 'Benar', width: '80px' },
          { key: 'rata_rata', label: 'Skor Akhir', width: '100px' },
        ];

  // Handler Copy-Paste langsung dari Google Sheets / Excel (TSV)
  function handleCellPaste(e: React.ClipboardEvent<HTMLInputElement>, startRow: number, startColIdx: number) {
    const text = e.clipboardData.getData('text');
    if (!text.includes('\t') && !text.includes('\n')) return; // Paste biasa 1 sel

    e.preventDefault();
    const pastedLines = text
      .replace(/\r\n/g, '\n')
      .replace(/\r/g, '\n')
      .split('\n')
      .filter((line) => line.trim() !== '');

    setRows((prev) => {
      const next = [...prev];
      pastedLines.forEach((line, rOffset) => {
        const cells = line.split('\t');
        const targetRowIdx = startRow + rOffset;
        if (!next[targetRowIdx]) {
          next[targetRowIdx] = createEmptyRow(dataType);
        } else {
          next[targetRowIdx] = { ...next[targetRowIdx] };
        }
        cells.forEach((cellVal, cOffset) => {
          const col = columns[startColIdx + cOffset];
          if (col) {
            next[targetRowIdx][col.key] = cellVal.trim();
          }
        });
      });
      return next;
    });
  }

  function applyDefaultsToAll() {
    setRows((prev) =>
      prev.map((r) => ({
        ...r,
        ...(dataType === 'capaian' ? { periode: defaultPeriode, mapel: defaultMapel || r.mapel, materi: defaultMateri || r.materi } : {}),
        ...(dataType === 'tugas' ? { tanggal_akhir: defaultPeriode, mapel: defaultMapel || r.mapel, materi: defaultMateri || r.materi } : {}),
        ...(dataType === 'sikap' ? { periode: defaultPeriode } : {}),
        ...(dataType === 'to' ? { tanggal_to: defaultPeriode, paket_to: defaultPaketTO || r.paket_to, jenis_to: defaultJenisTO } : {}),
      }))
    );
  }

  // Handler Upload CSV / Excel di dalam Modal
  function handleCsvUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (evt) => {
      const data = new Uint8Array(evt.target?.result as ArrayBuffer);
      const wb = XLSX.read(data, { type: 'array' });
      const raw = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[wb.SheetNames[0]], { defval: '' });

      const mapped = raw.map((item) => {
        const norm: Record<string, string> = {};
        Object.entries(item).forEach(([k, v]) => {
          norm[k.trim().toLowerCase().replace(/[-\s]+/g, '_')] = String(v ?? '').trim();
        });
        return { ...createEmptyRow(dataType), ...norm };
      });
      setRows(mapped);
      setMode('manual'); // Pindah ke tampilan tabel agar user bisa review sebelum simpan
      setFeedback({ type: 'ok', msg: `${mapped.length} baris berhasil dibaca dari file. Periksa lalu klik Simpan.` });
    };
    reader.readAsArrayBuffer(file);
  }

  async function handleSave() {
    const validRows = rows.filter((r) => r.id_siswa && !isNaN(Number(r.id_siswa)));
    if (validRows.length === 0) {
      setFeedback({ type: 'err', msg: 'Minimal harus ada 1 baris dengan ID Siswa yang valid.' });
      return;
    }

    setSaving(true);
    setFeedback(null);

    try {
      let errorMsg: string | null = null;

      if (dataType === 'capaian') {
        const payload = validRows.map((r) => ({
          logs_id: r.logs_id || genLogId('CAP', r.id_siswa),
          periode: r.periode || today,
          kelas: r.kelas || kelas || null,
          id_siswa: Number(r.id_siswa),
          mapel: r.mapel || null,
          materi: r.materi || null,
          deskripsi: r.deskripsi || null,
          nilai: r.nilai ? Number(r.nilai.replace(',', '.')) : null,
          predikat: r.predikat || null,
        }));
        const { error } = await supabase.from('siswa_capaian').upsert(payload, { onConflict: 'logs_id' });
        if (error) errorMsg = error.message;
      } else if (dataType === 'tugas') {
        const payload = validRows.map((r) => ({
          logs_id: r.logs_id || genLogId('TGS', r.id_siswa),
          tanggal_akhir: r.tanggal_akhir || today,
          mapel: r.mapel || null,
          materi: r.materi || null,
          kelas: r.kelas || kelas || null,
          id_siswa: Number(r.id_siswa),
          tanggal_kumpul: r.tanggal_kumpul || null,
          status: r.status || 'Tepat Waktu',
          nilai: r.nilai ? Number(r.nilai.replace(',', '.')) : null,
          predikat: r.predikat || null,
        }));
        const { error } = await supabase.from('siswa_tugas').upsert(payload, { onConflict: 'logs_id' });
        if (error) errorMsg = error.message;
      } else if (dataType === 'sikap') {
        const payload = validRows.map((r) => ({
          logs_id: r.logs_id || genLogId('SKP', r.id_siswa),
          periode: r.periode || today,
          kelas: r.kelas || kelas || null,
          id_siswa: Number(r.id_siswa),
          sikap_predikat: r.sikap_predikat || null,
          sikap_kategori: r.sikap_kategori || null,
          keaktifan_predikat: r.keaktifan_predikat || null,
          keaktifan_kategori: r.keaktifan_kategori || null,
        }));
        const { error } = await supabase.from('siswa_sikap_aktif').upsert(payload, { onConflict: 'logs_id' });
        if (error) errorMsg = error.message;
      } else if (dataType === 'to') {
        const payload = validRows.map((r) => {
          const skorNum = r.rata_rata ? Number(r.rata_rata.replace(',', '.')) : null;
          return {
            id_siswa: Number(r.id_siswa),
            nama: r.nama_siswa || null,
            jenis_to: (r.jenis_to as 'UTBK' | 'SKD' | 'Lainnya') || 'UTBK',
            paket_to: r.paket_to || 'Try Out',
            tanggal_to: r.tanggal_to || today,
            total_benar: r.total_benar ? Number(r.total_benar) : 0,
            skor: skorNum !== null && !isNaN(skorNum) ? { rata_rata: skorNum } : null,
          };
        });
        const { error } = await supabase.from('riwayat_to').insert(payload);
        if (error) errorMsg = error.message;
      }

      if (errorMsg) {
        setFeedback({ type: 'err', msg: `Gagal menyimpan: ${errorMsg}` });
      } else {
        setFeedback({ type: 'ok', msg: `Berhasil menyimpan ${validRows.length} data!` });
        router.refresh();
        setTimeout(() => onClose(), 800);
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose();
      }}
      className="m-auto w-[calc(100%-1.5rem)] max-w-5xl rounded-[20px] p-0 backdrop:bg-black/40"
      style={{ backgroundColor: 'var(--paper-card)', color: 'var(--ink)', boxShadow: 'var(--shadow-nav)' }}
    >
      <div className="flex max-h-[88dvh] flex-col">
        {/* Header Modal */}
        <div className="paper-dashed flex items-center justify-between border-b px-5 py-4">
          <div>
            <p className="text-[0.65625rem] font-bold tracking-[0.12em] uppercase text-[var(--ink-muted)]">
              Input Data Progress
            </p>
            <h2 className="heading-font text-[1.125rem] font-bold text-[var(--ink)]">{title}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--ink-soft)] hover:bg-[var(--paper-tint)]"
            aria-label="Tutup modal"
          >
            <X size={18} />
          </button>
        </div>

        {/* Body Modal */}
        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {/* Pilih Jenis Data & Mode Input */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {[
                { id: 'capaian', label: 'Capaian Materi' },
                { id: 'tugas', label: 'Tugas' },
                { id: 'sikap', label: 'Sikap & Keaktifan' },
                { id: 'to', label: 'Try Out' },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => handleChangeType(t.id as ProgressType)}
                  className="rounded-full px-3.5 py-1.5 text-[0.78125rem] font-semibold transition"
                  style={{
                    backgroundColor: dataType === t.id ? 'var(--brand-solid)' : 'var(--paper-tint)',
                    color: dataType === t.id ? '#FFFFFF' : 'var(--ink-soft)',
                  }}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="flex rounded-full p-1" style={{ backgroundColor: 'var(--paper-tint)' }}>
              <button
                type="button"
                onClick={() => setMode('manual')}
                className="flex items-center gap-1.5 rounded-full px-3 py-1 text-[0.75rem] font-semibold"
                style={{
                  backgroundColor: mode === 'manual' ? 'var(--paper-card)' : 'transparent',
                  color: mode === 'manual' ? 'var(--ink)' : 'var(--ink-soft)',
                }}
              >
                <TableIcon size={14} />
                Tabel (Copy-Paste)
              </button>
              <button
                type="button"
                onClick={() => setMode('csv')}
                className="flex items-center gap-1.5 rounded-full px-3 py-1 text-[0.75rem] font-semibold"
                style={{
                  backgroundColor: mode === 'csv' ? 'var(--paper-card)' : 'transparent',
                  color: mode === 'csv' ? 'var(--ink)' : 'var(--ink-soft)',
                }}
              >
                <Upload size={14} />
                Upload CSV/Excel
              </button>
            </div>
          </div>

          {mode === 'csv' ? (
            <div className="rounded-[14px] p-5 text-center" style={{ backgroundColor: 'var(--paper-tint)' }}>
              <p className="text-[0.875rem] font-semibold text-[var(--ink)]">
                Upload file CSV / Excel untuk {dataType.toUpperCase()}
              </p>
              <p className="mt-1 text-[0.78125rem] text-[var(--ink-muted)]">
                Header kolom otomatis dicocokkan (misal: <code>id_siswa, periode, mapel, materi, nilai, predikat</code>).
              </p>
              <input
                type="file"
                accept=".csv,.xlsx,.xls"
                onChange={handleCsvUpload}
                className="mt-4 inline-block rounded-[10px] p-2 text-[0.8125rem]"
                style={{ backgroundColor: 'var(--paper-card)' }}
              />
            </div>
          ) : (
            <>
              {/* Bar Isi Cepat untuk 1 Kelas */}
              <div className="flex flex-wrap items-end gap-2.5 rounded-[12px] p-3" style={{ backgroundColor: 'var(--paper-tint)' }}>
                <div>
                  <label className="block text-[0.6875rem] font-bold uppercase text-[var(--ink-muted)]">Tanggal / Periode</label>
                  <input
                    type="date"
                    value={defaultPeriode}
                    onChange={(e) => setDefaultPeriode(e.target.value)}
                    className="mt-1 rounded-[8px] px-2.5 py-1 text-[0.8125rem]"
                    style={{ backgroundColor: 'var(--paper-card)' }}
                  />
                </div>
                {(dataType === 'capaian' || dataType === 'tugas') && (
                  <>
                    <div>
                      <label className="block text-[0.6875rem] font-bold uppercase text-[var(--ink-muted)]">Mapel</label>
                      <input
                        type="text"
                        placeholder="Misal: Matematika"
                        value={defaultMapel}
                        onChange={(e) => setDefaultMapel(e.target.value)}
                        className="mt-1 w-36 rounded-[8px] px-2.5 py-1 text-[0.8125rem]"
                        style={{ backgroundColor: 'var(--paper-card)' }}
                      />
                    </div>
                    <div>
                      <label className="block text-[0.6875rem] font-bold uppercase text-[var(--ink-muted)]">Materi / Tugas</label>
                      <input
                        type="text"
                        placeholder="Misal: Peluang"
                        value={defaultMateri}
                        onChange={(e) => setDefaultMateri(e.target.value)}
                        className="mt-1 w-40 rounded-[8px] px-2.5 py-1 text-[0.8125rem]"
                        style={{ backgroundColor: 'var(--paper-card)' }}
                      />
                    </div>
                  </>
                )}
                {dataType === 'to' && (
                  <>
                    <div>
                      <label className="block text-[0.6875rem] font-bold uppercase text-[var(--ink-muted)]">Nama Paket TO</label>
                      <input
                        type="text"
                        placeholder="UTBK - TORIN 2"
                        value={defaultPaketTO}
                        onChange={(e) => setDefaultPaketTO(e.target.value)}
                        className="mt-1 w-40 rounded-[8px] px-2.5 py-1 text-[0.8125rem]"
                        style={{ backgroundColor: 'var(--paper-card)' }}
                      />
                    </div>
                    <div>
                      <label className="block text-[0.6875rem] font-bold uppercase text-[var(--ink-muted)]">Jenis</label>
                      <select
                        value={defaultJenisTO}
                        onChange={(e) => setDefaultJenisTO(e.target.value as any)}
                        className="mt-1 rounded-[8px] px-2.5 py-1 text-[0.8125rem]"
                        style={{ backgroundColor: 'var(--paper-card)' }}
                      >
                        <option value="UTBK">UTBK</option>
                        <option value="SKD">SKD</option>
                        <option value="TKA">TKA</option>
                        <option value="Lainnya">Lainnya</option>
                      </select>
                    </div>
                  </>
                )}
                <button
                  type="button"
                  onClick={applyDefaultsToAll}
                  className="rounded-full px-3.5 py-1.5 text-[0.75rem] font-semibold"
                  style={{ backgroundColor: 'var(--brand-50)', color: 'var(--brand-600)' }}
                >
                  Terapkan ke Semua Baris
                </button>
              </div>

              <p className="text-[0.75rem] text-[var(--ink-muted)]">
                Tip: Anda dapat melakukan <strong>Copy (Ctrl+C)</strong> langsung dari Google Sheets / Excel lalu <strong>Paste (Ctrl+V)</strong> di sel tabel mana pun di bawah ini.
              </p>

              {/* Tabel Editable */}
              <div className="overflow-x-auto rounded-[12px]" style={{ backgroundColor: 'var(--paper-tint)' }}>
                <table className="w-full text-left text-[0.8125rem]">
                  <thead>
                    <tr className="paper-dashed border-b text-[0.6875rem] uppercase text-[var(--ink-muted)]">
                      {columns.map((c) => (
                        <th key={c.key} className="px-2.5 py-2" style={{ minWidth: c.width }}>
                          {c.label}
                        </th>
                      ))}
                      <th className="w-9 px-2 py-2"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-dashed" style={{ borderColor: 'var(--paper-line)' }}>
                    {rows.map((row, rIdx) => (
                      <tr key={rIdx}>
                        {columns.map((col, cIdx) => (
                          <td key={col.key} className="p-1.5">
                            <input
                              type="text"
                              value={row[col.key] || ''}
                              onPaste={(e) => handleCellPaste(e, rIdx, cIdx)}
                              onChange={(e) => {
                                const val = e.target.value;
                                setRows((prev) =>
                                  prev.map((item, idx) => (idx === rIdx ? { ...item, [col.key]: val } : item))
                                );
                              }}
                              className="w-full rounded-[8px] px-2 py-1 text-[0.8125rem] text-[var(--ink)] outline-none focus:ring-2 focus:ring-[var(--brand-500)]"
                              style={{ backgroundColor: 'var(--paper-card)' }}
                            />
                          </td>
                        ))}
                        <td className="p-1.5 text-center">
                          <button
                            type="button"
                            onClick={() => setRows((prev) => prev.filter((_, idx) => idx !== rIdx))}
                            className="rounded-full p-1 text-[var(--rose-text)] hover:bg-[var(--rose-bg)]"
                            aria-label="Hapus baris"
                          >
                            <Trash2 size={14} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <button
                type="button"
                onClick={() => setRows((prev) => [...prev, createEmptyRow(dataType, students.length === 1 ? students[0] : undefined)])}
                className="flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[0.78125rem] font-semibold"
                style={{ backgroundColor: 'var(--paper-tint)', color: 'var(--ink-soft)' }}
              >
                <Plus size={14} />
                Tambah Baris
              </button>
            </>
          )}

          {feedback && (
            <div
              className="rounded-[12px] px-3.5 py-2.5 text-[0.8125rem] font-medium"
              style={{
                backgroundColor: feedback.type === 'ok' ? 'var(--sage-bg)' : 'var(--rose-bg)',
                color: feedback.type === 'ok' ? 'var(--sage-text)' : 'var(--rose-text)',
              }}
            >
              {feedback.msg}
            </div>
          )}
        </div>

        {/* Footer Modal */}
        <div className="paper-dashed flex items-center justify-end gap-2.5 border-t px-5 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-full px-4 py-2 text-[0.8125rem] font-semibold text-[var(--ink-soft)] hover:bg-[var(--paper-tint)]"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="flex items-center gap-1.5 rounded-full px-5 py-2 text-[0.8125rem] font-semibold disabled:opacity-60"
            style={{ backgroundColor: 'var(--mango-500)', color: 'var(--ink-on-accent)', boxShadow: 'var(--shadow-cta-mango)' }}
          >
            {saving ? <Loader2 size={15} className="animate-spin" /> : <CheckCircle2 size={15} />}
            {saving ? 'Menyimpan...' : `Simpan (${rows.length} Baris)`}
          </button>
        </div>
      </div>
    </dialog>
  );
}