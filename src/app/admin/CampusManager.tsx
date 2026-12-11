'use client';

import { useMemo, useRef, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { Search, Pencil, Plus, Trash2, X, CheckCircle2, Loader2, ExternalLink } from 'lucide-react';

export interface PtnRow {
  id: string;
  nama: string;
  akronim: string | null;
  univ_code: number | null;
  web: string | null;
  logo_link: string | null;
  jenis_ptn: string | null;
  provinsi: string | null;
  kota: string | null;
}

export interface SekdinRow {
  id: string;
  nama: string;
  akronim: string | null;
  instansi: string | null;
  instansi_akronim: string | null;
  univ_code: number | null;
  web: string | null;
  logo_link: string | null;
  persyaratan: Record<string, unknown> | null;
  seleksi_lanjutan: { sistem?: string; tahap?: string[] } | null;
}

export interface JadwalRow {
  id: string;
  jalur: 'SNBP' | 'SNBT' | 'SEKDIN';
  tahun: number;
  pendaftaran_start: string | null;
  pendaftaran_end: string | null;
  ujian_start: string | null;
  ujian_end: string | null;
  pengumuman: string | null;
  keterangan: string | null;
}

export function CampusManager({
  initialPtn,
  initialSekdin,
  initialJadwal,
}: {
  initialPtn: PtnRow[];
  initialSekdin: SekdinRow[];
  initialJadwal: JadwalRow[];
}) {
  const supabase = createClient();
  const [subTab, setSubTab] = useState<'ptn' | 'sekdin' | 'jadwal'>('ptn');
  const [query, setQuery] = useState('');

  const [ptnList, setPtnList] = useState<PtnRow[]>(initialPtn);
  const [sekdinList, setSekdinList] = useState<SekdinRow[]>(initialSekdin);
  const [jadwalList, setJadwalList] = useState<JadwalRow[]>(initialJadwal);

  // State Modal Edit/Tambah
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const [modalMode, setModalMode] = useState<'ptn' | 'sekdin' | 'jadwal'>('ptn');
  const [isNew, setIsNew] = useState(false);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  // Form States
  const [ptnForm, setPtnForm] = useState<PtnRow>({
    id: '', nama: '', akronim: '', univ_code: null, web: '', logo_link: '', jenis_ptn: 'akademik', provinsi: '', kota: '',
  });
  const [sekdinForm, setSekdinForm] = useState<{
    id: string; nama: string; akronim: string; instansi: string; instansi_akronim: string;
    univ_code: string; web: string; logo_link: string;
    sistem: string; tahapCsv: string; persyaratanText: string;
  }>({
    id: '', nama: '', akronim: '', instansi: '', instansi_akronim: '',
    univ_code: '', web: '', logo_link: '', sistem: 'gugur', tahapCsv: '', persyaratanText: '',
  });
  const [jadwalForm, setJadwalForm] = useState<JadwalRow>({
    id: '', jalur: 'SNBT', tahun: 2027, pendaftaran_start: '', pendaftaran_end: '',
    ujian_start: '', ujian_end: '', pengumuman: '', keterangan: '',
  });

  const filteredPtn = useMemo(() => {
    if (!query.trim()) return ptnList;
    const q = query.toLowerCase();
    return ptnList.filter(
      (p) =>
        p.nama.toLowerCase().includes(q) ||
        (p.akronim || '').toLowerCase().includes(q) ||
        (p.provinsi || '').toLowerCase().includes(q)
    );
  }, [ptnList, query]);

  const filteredSekdin = useMemo(() => {
    if (!query.trim()) return sekdinList;
    const q = query.toLowerCase();
    return sekdinList.filter(
      (s) =>
        s.nama.toLowerCase().includes(q) ||
        (s.akronim || '').toLowerCase().includes(q) ||
        (s.instansi || '').toLowerCase().includes(q)
    );
  }, [sekdinList, query]);

  function openPtnModal(row?: PtnRow) {
    setModalMode('ptn');
    setIsNew(!row);
    setMsg(null);
    setPtnForm(
      row || {
        id: crypto.randomUUID(),
        nama: '',
        akronim: '',
        univ_code: null,
        web: '',
        logo_link: '',
        jenis_ptn: 'akademik',
        provinsi: '',
        kota: '',
      }
    );
    dialogRef.current?.showModal();
  }

  function openSekdinModal(row?: SekdinRow) {
    setModalMode('sekdin');
    setIsNew(!row);
    setMsg(null);
    setSekdinForm({
      id: row?.id || `sekdin-${Date.now().toString(36)}`,
      nama: row?.nama || '',
      akronim: row?.akronim || '',
      instansi: row?.instansi || '',
      instansi_akronim: row?.instansi_akronim || '',
      univ_code: row?.univ_code ? String(row.univ_code) : '',
      web: row?.web || '',
      logo_link: row?.logo_link || '',
      sistem: row?.seleksi_lanjutan?.sistem || 'gugur',
      tahapCsv: Array.isArray(row?.seleksi_lanjutan?.tahap) ? row.seleksi_lanjutan!.tahap.join(', ') : '',
      persyaratanText: row?.persyaratan
        ? typeof (row.persyaratan as any).ringkasan === 'string'
          ? (row.persyaratan as any).ringkasan
          : JSON.stringify(row.persyaratan, null, 2)
        : '',
    });
    dialogRef.current?.showModal();
  }

  function openJadwalModal(row?: JadwalRow) {
    setModalMode('jadwal');
    setIsNew(!row);
    setMsg(null);
    setJadwalForm(
      row || {
        id: crypto.randomUUID(),
        jalur: 'SNBT',
        tahun: 2027,
        pendaftaran_start: '',
        pendaftaran_end: '',
        ujian_start: '',
        ujian_end: '',
        pengumuman: '',
        keterangan: '',
      }
    );
    dialogRef.current?.showModal();
  }

  async function handleSaveModal(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMsg(null);

    try {
      if (modalMode === 'ptn') {
        const payload: PtnRow = {
          ...ptnForm,
          akronim: ptnForm.akronim || null,
          web: ptnForm.web || null,
          logo_link: ptnForm.logo_link || null,
          provinsi: ptnForm.provinsi || null,
          kota: ptnForm.kota || null,
        };
        const { error } = await supabase.from('ptn_rows').upsert(payload, { onConflict: 'id' });
        if (error) throw error;
        setPtnList((prev) =>
          isNew
            ? [...prev, payload].sort((a, b) => a.nama.localeCompare(b.nama))
            : prev.map((x) => (x.id === payload.id ? payload : x))
        );
      } else if (modalMode === 'sekdin') {
        const tahapArr = sekdinForm.tahapCsv
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean);

        let persyaratanJson: Record<string, unknown> | null = null;
        if (sekdinForm.persyaratanText.trim()) {
          try {
            persyaratanJson = JSON.parse(sekdinForm.persyaratanText);
          } catch {
            persyaratanJson = { ringkasan: sekdinForm.persyaratanText.trim() };
          }
        }

        const payload: SekdinRow = {
          id: sekdinForm.id.trim(),
          nama: sekdinForm.nama.trim(),
          akronim: sekdinForm.akronim.trim() || null,
          instansi: sekdinForm.instansi.trim() || null,
          instansi_akronim: sekdinForm.instansi_akronim.trim() || null,
          univ_code: sekdinForm.univ_code ? Number(sekdinForm.univ_code) : null,
          web: sekdinForm.web.trim() || null,
          logo_link: sekdinForm.logo_link.trim() || null,
          persyaratan: persyaratanJson,
          seleksi_lanjutan: { sistem: sekdinForm.sistem, tahap: tahapArr },
        };
        const { error } = await supabase.from('sekdin_rows').upsert(payload, { onConflict: 'id' });
        if (error) throw error;
        setSekdinList((prev) =>
          isNew
            ? [...prev, payload].sort((a, b) => a.nama.localeCompare(b.nama))
            : prev.map((x) => (x.id === payload.id ? payload : x))
        );
      } else if (modalMode === 'jadwal') {
        const payload = {
          ...jadwalForm,
          pendaftaran_start: jadwalForm.pendaftaran_start || null,
          pendaftaran_end: jadwalForm.pendaftaran_end || null,
          ujian_start: jadwalForm.ujian_start || null,
          ujian_end: jadwalForm.ujian_end || null,
          pengumuman: jadwalForm.pengumuman || null,
          keterangan: jadwalForm.keterangan || null,
        };
        const { error } = await supabase.from('jadwal_seleksi_nasional').upsert(payload, { onConflict: 'id' });
        if (error) throw error;
        setJadwalList((prev) =>
          isNew ? [payload, ...prev] : prev.map((x) => (x.id === payload.id ? payload : x))
        );
      }

      dialogRef.current?.close();
    } catch (err: any) {
      setMsg(`Gagal menyimpan: ${err?.message || 'Terjadi kesalahan.'}`);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(table: 'ptn_rows' | 'sekdin_rows' | 'jadwal_seleksi_nasional', id: string) {
    if (!confirm('Yakin ingin menghapus data ini? Data prodi terkait bisa ikut terpengaruh.')) return;
    const { error } = await supabase.from(table).delete().eq('id', id);
    if (error) {
      alert(`Gagal menghapus: ${error.message}`);
      return;
    }
    if (table === 'ptn_rows') setPtnList((prev) => prev.filter((x) => x.id !== id));
    if (table === 'sekdin_rows') setSekdinList((prev) => prev.filter((x) => x.id !== id));
    if (table === 'jadwal_seleksi_nasional') setJadwalList((prev) => prev.filter((x) => x.id !== id));
  }

  return (
    <div className="paper-card p-5 space-y-4">
      {/* Toolbar Sub-Tab & Tombol Tambah */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: 'ptn', label: `Daftar PTN (${ptnList.length})` },
            { id: 'sekdin', label: `Sekolah Kedinasan (${sekdinList.length})` },
            { id: 'jadwal', label: `Jadwal Nasional (${jadwalList.length})` },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setSubTab(t.id as any);
                setQuery('');
              }}
              className="rounded-full px-3.5 py-1.5 text-[0.78125rem] font-semibold transition"
              style={{
                backgroundColor: subTab === t.id ? 'var(--brand-solid)' : 'var(--paper-tint)',
                color: subTab === t.id ? '#FFFFFF' : 'var(--ink-soft)',
              }}
            >
              {t.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => {
            if (subTab === 'ptn') openPtnModal();
            else if (subTab === 'sekdin') openSekdinModal();
            else openJadwalModal();
          }}
          className="flex items-center gap-1.5 rounded-full px-4 py-1.5 text-[0.8125rem] font-semibold"
          style={{ backgroundColor: 'var(--mango-500)', color: 'var(--ink-on-accent)' }}
        >
          <Plus size={15} />
          Tambah {subTab === 'ptn' ? 'PTN' : subTab === 'sekdin' ? 'Sekdin' : 'Jadwal'}
        </button>
      </div>

      {/* Pencarian (untuk PTN & Sekdin) */}
      {subTab !== 'jadwal' && (
        <div className="relative">
          <Search size={15} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-[var(--ink-muted)]" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={subTab === 'ptn' ? 'Cari nama PTN, akronim, atau provinsi...' : 'Cari nama Sekolah Kedinasan atau instansi...'}
            className="w-full rounded-[12px] py-2 pr-4 pl-9 text-[0.84375rem] text-[var(--ink)] outline-none"
            style={{ backgroundColor: 'var(--paper-tint)' }}
          />
        </div>
      )}

      {/* TABEL PTN */}
      {subTab === 'ptn' && (
        <div className="max-h-[520px] overflow-auto">
          <table className="w-full text-left text-[0.8125rem]">
            <thead className="sticky top-0" style={{ backgroundColor: 'var(--paper-card)' }}>
              <tr className="paper-dashed border-b text-[0.6875rem] uppercase text-[var(--ink-muted)]">
                <th scope="col" className="py-2 pr-3">Kode</th>
                <th scope="col" className="py-2 pr-3">Nama PTN & Akronim</th>
                <th scope="col" className="py-2 pr-3">Jenis</th>
                <th scope="col" className="py-2 pr-3">Lokasi</th>
                <th scope="col" className="py-2 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-dashed" style={{ borderColor: 'var(--paper-line)' }}>
              {filteredPtn.map((p) => (
                <tr key={p.id}>
                  <td className="tabular-nums py-2.5 pr-3 text-[var(--ink-muted)]">{p.univ_code ?? '-'}</td>
                  <td className="py-2.5 pr-3">
                    <p className="font-semibold text-[var(--ink)]">
                      {p.nama}{' '}
                      {p.akronim && (
                        <span className="ml-1 rounded-full px-2 py-0.5 text-[0.6875rem]" style={{ backgroundColor: 'var(--brand-50)', color: 'var(--brand-600)' }}>
                          {p.akronim}
                        </span>
                      )}
                    </p>
                    {p.web && (
                      <a href={p.web} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-[0.71875rem] text-[var(--brand-600)] hover:underline">
                        {p.web} <ExternalLink size={11} />
                      </a>
                    )}
                  </td>
                  <td className="py-2.5 pr-3 capitalize text-[var(--ink-soft)]">{p.jenis_ptn || '-'}</td>
                  <td className="py-2.5 pr-3 text-[var(--ink-soft)]">
                    {[p.kota, p.provinsi].filter(Boolean).join(', ') || '-'}
                  </td>
                  <td className="py-2.5 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => openPtnModal(p)}
                      className="mr-1 inline-flex items-center gap-1 rounded-full px-3 py-1 text-[0.75rem] font-semibold"
                      style={{ backgroundColor: 'var(--brand-50)', color: 'var(--brand-600)' }}
                    >
                      <Pencil size={13} /> Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete('ptn_rows', p.id)}
                      className="inline-flex rounded-full p-1.5 text-[var(--rose-text)] hover:bg-[var(--rose-bg)]"
                      aria-label="Hapus PTN"
                    >
                      <Trash2 size={14} />
                    </button>
                  </td>
                </tr>
              ))}
              {filteredPtn.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-[var(--ink-muted)]">
                    Belum ada data PTN. Silakan import dari tab Import Excel / CSV terlebih dahulu.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* TABEL SEKOLAH KEDINASAN */}
      {subTab === 'sekdin' && (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[0.8125rem]">
            <thead>
              <tr className="paper-dashed border-b text-[0.6875rem] uppercase text-[var(--ink-muted)]">
                <th scope="col" className="py-2 pr-3">Sekolah Kedinasan</th>
                <th scope="col" className="py-2 pr-3">Instansi</th>
                <th scope="col" className="py-2 pr-3">Seleksi Lanjutan</th>
                <th scope="col" className="py-2 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-dashed" style={{ borderColor: 'var(--paper-line)' }}>
              {filteredSekdin.map((s) => (
                <tr key={s.id}>
                  <td className="py-2.5 pr-3">
                    <p className="font-semibold text-[var(--ink)]">{s.nama}</p>
                    <span className="text-[0.75rem] font-semibold text-[var(--brand-600)]">{s.akronim}</span>
                  </td>
                  <td className="py-2.5 pr-3 text-[var(--ink-soft)]">
                    {s.instansi || '-'} {s.instansi_akronim ? `(${s.instansi_akronim})` : ''}
                  </td>
                  <td className="py-2.5 pr-3 text-[0.75rem] text-[var(--ink-soft)]">
                    {s.seleksi_lanjutan?.tahap?.length ? (
                      <span>
                        <strong className="uppercase">{s.seleksi_lanjutan.sistem || '-'}:</strong>{' '}
                        {s.seleksi_lanjutan.tahap.join(' → ')}
                      </span>
                    ) : (
                      <span className="text-[var(--ink-muted)]">Belum diisi</span>
                    )}
                  </td>
                  <td className="py-2.5 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => openSekdinModal(s)}
                      className="mr-1 inline-flex items-center gap-1 rounded-full px-3 py-1 text-[0.75rem] font-semibold"
                      style={{ backgroundColor: 'var(--brand-50)', color: 'var(--brand-600)' }}
                    >
                      <Pencil size={13} /> Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete('sekdin_rows', s.id)}
                      className="inline-flex rounded-full p-1.5 text-[var(--rose-text)] hover:bg-[var(--rose-bg)]"
                      aria-label="Hapus Sekdin"
                    >
                      <Trash2 size={14} />
                    </button>
                  </td>
                </tr>
              ))}
              {filteredSekdin.length === 0 && (
                <tr>
                  <td colSpan={4} className="py-8 text-center text-[var(--ink-muted)]">
                    Belum ada data Sekolah Kedinasan.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* TABEL JADWAL NASIONAL */}
      {subTab === 'jadwal' && (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[0.8125rem]">
            <thead>
              <tr className="paper-dashed border-b text-[0.6875rem] uppercase text-[var(--ink-muted)]">
                <th scope="col" className="py-2 pr-3">Jalur & Tahun</th>
                <th scope="col" className="py-2 pr-3">Pendaftaran</th>
                <th scope="col" className="py-2 pr-3">Ujian</th>
                <th scope="col" className="py-2 pr-3">Pengumuman</th>
                <th scope="col" className="py-2 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-dashed" style={{ borderColor: 'var(--paper-line)' }}>
              {jadwalList.map((j) => (
                <tr key={j.id}>
                  <td className="py-2.5 pr-3 font-bold text-[var(--ink)]">{j.jalur} {j.tahun}</td>
                  <td className="tabular-nums py-2.5 pr-3">{j.pendaftaran_start || '-'} s/d {j.pendaftaran_end || '-'}</td>
                  <td className="tabular-nums py-2.5 pr-3">{j.ujian_start || '-'} s/d {j.ujian_end || '-'}</td>
                  <td className="tabular-nums py-2.5 pr-3">{j.pengumuman || '-'}</td>
                  <td className="py-2.5 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => openJadwalModal(j)}
                      className="mr-1 inline-flex items-center gap-1 rounded-full px-3 py-1 text-[0.75rem] font-semibold"
                      style={{ backgroundColor: 'var(--brand-50)', color: 'var(--brand-600)' }}
                    >
                      <Pencil size={13} /> Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete('jadwal_seleksi_nasional', j.id)}
                      className="inline-flex rounded-full p-1.5 text-[var(--rose-text)] hover:bg-[var(--rose-bg)]"
                    >
                      <Trash2 size={14} />
                    </button>
                  </td>
                </tr>
              ))}
              {jadwalList.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-[var(--ink-muted)]">
                    Belum ada jadwal seleksi nasional. Klik Tambah Jadwal untuk menambahkan jadwal SNBP/SNBT/Sekdin.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* NATIVE DIALOG EDIT / TAMBAH */}
      <dialog
        ref={dialogRef}
        onClick={(e) => {
          if (e.target === dialogRef.current) dialogRef.current?.close();
        }}
        className="m-auto w-[calc(100%-1.5rem)] max-w-xl rounded-[20px] p-0 backdrop:bg-black/40"
        style={{ backgroundColor: 'var(--paper-card)', color: 'var(--ink)', boxShadow: 'var(--shadow-nav)' }}
      >
        <form onSubmit={handleSaveModal} className="flex max-h-[86dvh] flex-col">
          <div className="paper-dashed flex items-center justify-between border-b px-5 py-4">
            <h3 className="heading-font text-[1.0625rem] font-bold">
              {isNew ? 'Tambah' : 'Edit'}{' '}
              {modalMode === 'ptn' ? 'Data PTN' : modalMode === 'sekdin' ? 'Sekolah Kedinasan' : 'Jadwal Seleksi'}
            </h3>
            <button
              type="button"
              onClick={() => dialogRef.current?.close()}
              className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--ink-soft)] hover:bg-[var(--paper-tint)]"
            >
              <X size={18} />
            </button>
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto p-5 text-[0.84375rem]">
            {msg && (
              <div className="rounded-[10px] p-3 text-[0.8125rem]" style={{ backgroundColor: 'var(--rose-bg)', color: 'var(--rose-text)' }}>
                {msg}
              </div>
            )}

            {modalMode === 'ptn' && (
              <>
                <div>
                  <label className="block text-[0.75rem] font-semibold text-[var(--ink-soft)]">Nama PTN *</label>
                  <input required value={ptnForm.nama} onChange={(e) => setPtnForm({ ...ptnForm, nama: e.target.value })} className="mt-1 w-full rounded-[10px] px-3 py-2" style={{ backgroundColor: 'var(--paper-tint)' }} />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[0.75rem] font-semibold text-[var(--ink-soft)]">Akronim</label>
                    <input value={ptnForm.akronim || ''} onChange={(e) => setPtnForm({ ...ptnForm, akronim: e.target.value })} className="mt-1 w-full rounded-[10px] px-3 py-2" style={{ backgroundColor: 'var(--paper-tint)' }} />
                  </div>
                  <div>
                    <label className="block text-[0.75rem] font-semibold text-[var(--ink-soft)]">Jenis PTN</label>
                    <select value={ptnForm.jenis_ptn || 'akademik'} onChange={(e) => setPtnForm({ ...ptnForm, jenis_ptn: e.target.value })} className="mt-1 w-full rounded-[10px] px-3 py-2" style={{ backgroundColor: 'var(--paper-tint)' }}>
                      <option value="akademik">Akademik</option>
                      <option value="vokasi">Vokasi</option>
                      <option value="ptkin">PTKIN</option>
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[0.75rem] font-semibold text-[var(--ink-soft)]">Provinsi</label>
                    <input value={ptnForm.provinsi || ''} onChange={(e) => setPtnForm({ ...ptnForm, provinsi: e.target.value })} className="mt-1 w-full rounded-[10px] px-3 py-2" style={{ backgroundColor: 'var(--paper-tint)' }} />
                  </div>
                  <div>
                    <label className="block text-[0.75rem] font-semibold text-[var(--ink-soft)]">Kota / Kabupaten</label>
                    <input value={ptnForm.kota || ''} onChange={(e) => setPtnForm({ ...ptnForm, kota: e.target.value })} className="mt-1 w-full rounded-[10px] px-3 py-2" style={{ backgroundColor: 'var(--paper-tint)' }} />
                  </div>
                </div>
                <div>
                  <label className="block text-[0.75rem] font-semibold text-[var(--ink-soft)]">Website PMB</label>
                  <input value={ptnForm.web || ''} onChange={(e) => setPtnForm({ ...ptnForm, web: e.target.value })} className="mt-1 w-full rounded-[10px] px-3 py-2" style={{ backgroundColor: 'var(--paper-tint)' }} />
                </div>
              </>
            )}

            {modalMode === 'sekdin' && (
              <>
                <div>
                  <label className="block text-[0.75rem] font-semibold text-[var(--ink-soft)]">Nama Sekolah Kedinasan *</label>
                  <input required value={sekdinForm.nama} onChange={(e) => setSekdinForm({ ...sekdinForm, nama: e.target.value })} className="mt-1 w-full rounded-[10px] px-3 py-2" style={{ backgroundColor: 'var(--paper-tint)' }} />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[0.75rem] font-semibold text-[var(--ink-soft)]">Akronim</label>
                    <input value={sekdinForm.akronim} onChange={(e) => setSekdinForm({ ...sekdinForm, akronim: e.target.value })} className="mt-1 w-full rounded-[10px] px-3 py-2" style={{ backgroundColor: 'var(--paper-tint)' }} />
                  </div>
                  <div>
                    <label className="block text-[0.75rem] font-semibold text-[var(--ink-soft)]">Instansi</label>
                    <input value={sekdinForm.instansi} onChange={(e) => setSekdinForm({ ...sekdinForm, instansi: e.target.value })} className="mt-1 w-full rounded-[10px] px-3 py-2" style={{ backgroundColor: 'var(--paper-tint)' }} />
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[0.75rem] font-semibold text-[var(--ink-soft)]">Sistem Seleksi</label>
                    <select value={sekdinForm.sistem} onChange={(e) => setSekdinForm({ ...sekdinForm, sistem: e.target.value })} className="mt-1 w-full rounded-[10px] px-3 py-2" style={{ backgroundColor: 'var(--paper-tint)' }}>
                      <option value="gugur">Sistem Gugur</option>
                      <option value="akumulatif">Akumulatif</option>
                    </select>
                  </div>
                  <div className="col-span-2">
                    <label className="block text-[0.75rem] font-semibold text-[var(--ink-soft)]">Tahap Lanjutan (pisahkan dengan koma)</label>
                    <input placeholder="TPA, TBI, TKK, Psikotes, Wawancara, Pantukhir" value={sekdinForm.tahapCsv} onChange={(e) => setSekdinForm({ ...sekdinForm, tahapCsv: e.target.value })} className="mt-1 w-full rounded-[10px] px-3 py-2" style={{ backgroundColor: 'var(--paper-tint)' }} />
                  </div>
                </div>
                <div>
                  <label className="block text-[0.75rem] font-semibold text-[var(--ink-soft)]">Persyaratan Umum (Teks biasa atau JSON)</label>
                  <textarea rows={3} placeholder="Usia 16-21 tahun, tinggi badan pria min 160 cm..." value={sekdinForm.persyaratanText} onChange={(e) => setSekdinForm({ ...sekdinForm, persyaratanText: e.target.value })} className="mt-1 w-full rounded-[10px] p-3" style={{ backgroundColor: 'var(--paper-tint)' }} />
                </div>
              </>
            )}

            {modalMode === 'jadwal' && (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[0.75rem] font-semibold text-[var(--ink-soft)]">Jalur</label>
                    <select value={jadwalForm.jalur} onChange={(e) => setJadwalForm({ ...jadwalForm, jalur: e.target.value as any })} className="mt-1 w-full rounded-[10px] px-3 py-2" style={{ backgroundColor: 'var(--paper-tint)' }}>
                      <option value="SNBP">SNBP</option>
                      <option value="SNBT">SNBT</option>
                      <option value="SEKDIN">SEKDIN</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[0.75rem] font-semibold text-[var(--ink-soft)]">Tahun</label>
                    <input type="number" required value={jadwalForm.tahun} onChange={(e) => setJadwalForm({ ...jadwalForm, tahun: Number(e.target.value) })} className="mt-1 w-full rounded-[10px] px-3 py-2" style={{ backgroundColor: 'var(--paper-tint)' }} />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[0.75rem] font-semibold text-[var(--ink-soft)]">Mulai Daftar</label>
                    <input type="date" value={jadwalForm.pendaftaran_start || ''} onChange={(e) => setJadwalForm({ ...jadwalForm, pendaftaran_start: e.target.value })} className="mt-1 w-full rounded-[10px] px-3 py-2" style={{ backgroundColor: 'var(--paper-tint)' }} />
                  </div>
                  <div>
                    <label className="block text-[0.75rem] font-semibold text-[var(--ink-soft)]">Akhir Daftar</label>
                    <input type="date" value={jadwalForm.pendaftaran_end || ''} onChange={(e) => setJadwalForm({ ...jadwalForm, pendaftaran_end: e.target.value })} className="mt-1 w-full rounded-[10px] px-3 py-2" style={{ backgroundColor: 'var(--paper-tint)' }} />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[0.75rem] font-semibold text-[var(--ink-soft)]">Mulai Ujian</label>
                    <input type="date" value={jadwalForm.ujian_start || ''} onChange={(e) => setJadwalForm({ ...jadwalForm, ujian_start: e.target.value })} className="mt-1 w-full rounded-[10px] px-3 py-2" style={{ backgroundColor: 'var(--paper-tint)' }} />
                  </div>
                  <div>
                    <label className="block text-[0.75rem] font-semibold text-[var(--ink-soft)]">Akhir Ujian</label>
                    <input type="date" value={jadwalForm.ujian_end || ''} onChange={(e) => setJadwalForm({ ...jadwalForm, ujian_end: e.target.value })} className="mt-1 w-full rounded-[10px] px-3 py-2" style={{ backgroundColor: 'var(--paper-tint)' }} />
                  </div>
                </div>
                <div>
                  <label className="block text-[0.75rem] font-semibold text-[var(--ink-soft)]">Tanggal Pengumuman</label>
                  <input type="date" value={jadwalForm.pengumuman || ''} onChange={(e) => setJadwalForm({ ...jadwalForm, pengumuman: e.target.value })} className="mt-1 w-full rounded-[10px] px-3 py-2" style={{ backgroundColor: 'var(--paper-tint)' }} />
                </div>
              </>
            )}
          </div>

          <div className="paper-dashed flex justify-end gap-2 border-t px-5 py-3.5">
            <button type="button" onClick={() => dialogRef.current?.close()} className="rounded-full px-4 py-2 text-[0.8125rem] font-semibold text-[var(--ink-soft)]">
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex items-center gap-1.5 rounded-full px-5 py-2 text-[0.8125rem] font-semibold disabled:opacity-60"
              style={{ backgroundColor: 'var(--mango-500)', color: 'var(--ink-on-accent)' }}
            >
              {saving ? <Loader2 size={15} className="animate-spin" /> : <CheckCircle2 size={15} />}
              Simpan Perubahan
            </button>
          </div>
        </form>
      </dialog>
    </div>
  );
}