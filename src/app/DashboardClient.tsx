'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { Search, ChevronRight, Folder, FolderOpen, ArrowLeft, Plus, Users, CheckCircle2, BookOpen, Award } from 'lucide-react';
import { InputProgressModal } from '@/components/InputProgressModal';

export interface SiswaSummary {
  id: number;
  nama: string;
  program: string | null;
  kelas: string | null;
  kurikulum: string | null;
  hadirPct: number | null;
  avgCapaian: number | null;
  totalTO: number;
  lastSkorTO: number | null;
}

export function DashboardClient({ siswaList }: { siswaList: SiswaSummary[] }) {
  const [query, setQuery] = useState('');
  const [openFolder, setOpenFolder] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);

  // Kelompokkan siswa berdasarkan kelas seperti folder
  const folders = useMemo(() => {
    const map = new Map<string, SiswaSummary[]>();
    siswaList.forEach((s) => {
      const k = s.kelas || 'Tanpa Kelas';
      const arr = map.get(k) || [];
      arr.push(s);
      map.set(k, arr);
    });
    return Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([kelasName, list]) => {
        const validHadir = list.filter((s) => s.hadirPct !== null);
        const validCapaian = list.filter((s) => s.avgCapaian !== null);
        return {
          kelas: kelasName,
          students: list,
          avgHadir: validHadir.length
            ? Math.round(validHadir.reduce((a, b) => a + (b.hadirPct || 0), 0) / validHadir.length)
            : 0,
          avgCapaian: validCapaian.length
            ? (validCapaian.reduce((a, b) => a + (b.avgCapaian || 0), 0) / validCapaian.length).toFixed(1)
            : '-',
        };
      });
  }, [siswaList]);

  // Siswa yang sedang ditampilkan (jika sedang mencari global, atau sedang membuka folder kelas)
  const activeStudents = useMemo(() => {
    const base = openFolder
      ? siswaList.filter((s) => (s.kelas || 'Tanpa Kelas') === openFolder)
      : siswaList;

    if (!query.trim()) return base;
    const q = query.toLowerCase();
    return base.filter(
      (s) =>
        s.nama.toLowerCase().includes(q) ||
        String(s.id).includes(q) ||
        (s.program || '').toLowerCase().includes(q)
    );
  }, [siswaList, openFolder, query]);

  const showStudentList = Boolean(openFolder || query.trim());

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          {openFolder && (
            <button
              type="button"
              onClick={() => setOpenFolder(null)}
              className="paper-nav flex h-9 w-9 items-center justify-center rounded-full text-[var(--ink-soft)] hover:text-[var(--ink)]"
              aria-label="Kembali ke semua folder kelas"
            >
              <ArrowLeft size={18} />
            </button>
          )}
          <div>
            <p className="text-[0.65625rem] font-bold tracking-[0.12em] uppercase text-[var(--ink-muted)]">
              {openFolder ? `Folder Kelas • ${openFolder}` : 'Ringkasan Ampuan'}
            </p>
            <h1 className="heading-font text-[1.375rem] font-bold text-[var(--ink)]">
              {openFolder ? `Kelas ${openFolder} (${activeStudents.length} Siswa)` : 'Daftar Kelas & Progress Siswa'}
            </h1>
          </div>
        </div>

        {openFolder && (
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="flex items-center gap-1.5 rounded-full px-4 py-2 text-[0.8125rem] font-semibold transition"
            style={{
              backgroundColor: 'var(--mango-500)',
              color: 'var(--ink-on-accent)',
              boxShadow: 'var(--shadow-cta-mango)',
            }}
          >
            <Plus size={16} />
            Input Data Kelas {openFolder}
          </button>
        )}
      </div>

      {/* Search Bar */}
      <div className="paper-card p-3.5">
        <div className="relative">
          <Search size={16} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-[var(--ink-muted)]" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={openFolder ? `Cari siswa di kelas ${openFolder}...` : 'Cari nama siswa, ID, atau program di semua kelas...'}
            className="w-full rounded-[12px] py-2.5 pr-4 pl-10 text-[0.875rem] text-[var(--ink)] outline-none"
            style={{ backgroundColor: 'var(--paper-tint)' }}
          />
        </div>
      </div>

      {/* TAMPILAN FOLDER KELAS (jika tidak sedang membuka folder & tidak sedang mengetik pencarian) */}
      {!showStudentList && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {folders.map((f) => (
            <button
              key={f.kelas}
              type="button"
              onClick={() => setOpenFolder(f.kelas)}
              className="paper-card group flex flex-col justify-between p-5 text-left transition hover:-translate-y-0.5"
            >
              <div className="flex items-start justify-between">
                <div
                  className="flex h-11 w-11 items-center justify-center rounded-[12px]"
                  style={{ backgroundColor: 'var(--brand-50)', color: 'var(--brand-600)' }}
                >
                  <Folder size={22} className="group-hover:hidden" />
                  <FolderOpen size={22} className="hidden group-hover:block" />
                </div>
                <span
                  className="tabular-nums rounded-full px-2.5 py-0.5 text-[0.75rem] font-semibold"
                  style={{ backgroundColor: 'var(--paper-tint)', color: 'var(--ink-soft)' }}
                >
                  {f.students.length} Siswa
                </span>
              </div>

              <div className="mt-4">
                <h2 className="heading-font text-[1.125rem] font-bold text-[var(--ink)]">
                  Kelas {f.kelas}
                </h2>
                <p className="mt-0.5 text-[0.78125rem] text-[var(--ink-muted)]">
                  Klik untuk lihat siswa & input data batch
                </p>
              </div>

              <div className="paper-dashed mt-4 flex items-center justify-between border-t pt-3 text-[0.75rem]">
                <span className="tabular-nums text-[var(--ink-soft)]">
                  Hadir: <strong>{f.avgHadir}%</strong>
                </span>
                <span className="tabular-nums text-[var(--ink-soft)]">
                  Capaian: <strong>{f.avgCapaian}</strong>
                </span>
              </div>
            </button>
          ))}
        </div>
      )}

      {/* TAMPILAN DAFTAR SISWA (Saat Folder Dibuka atau Saat Mencari) */}
      {showStudentList && (
        <div className="paper-card overflow-hidden">
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-left text-[0.84375rem]">
              <thead>
                <tr className="text-[0.71875rem] uppercase text-[var(--ink-muted)]" style={{ backgroundColor: 'var(--paper-tint)' }}>
                  <th scope="col" className="px-5 py-3">Siswa</th>
                  <th scope="col" className="px-4 py-3">Kelas & Program</th>
                  <th scope="col" className="px-4 py-3">Kehadiran</th>
                  <th scope="col" className="px-4 py-3">Rata-rata Capaian</th>
                  <th scope="col" className="px-4 py-3">Try Out</th>
                  <th scope="col" className="px-5 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-dashed" style={{ borderColor: 'var(--paper-line)' }}>
                {activeStudents.map((s) => (
                  <tr key={s.id} className="transition hover:bg-[var(--paper-tint)]/50">
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-[var(--ink)]">{s.nama}</p>
                      <p className="tabular-nums text-[0.75rem] text-[var(--ink-muted)]">ID: {s.id}</p>
                    </td>
                    <td className="px-4 py-3.5">
                      <span className="inline-block rounded-full px-2.5 py-0.5 text-[0.71875rem] font-semibold" style={{ backgroundColor: 'var(--brand-50)', color: 'var(--brand-600)' }}>
                        {s.kelas || '-'}
                      </span>
                      <p className="mt-1 text-[0.78125rem] text-[var(--ink-soft)]">{s.program || '-'}</p>
                    </td>
                    <td className="tabular-nums px-4 py-3.5">
                      {s.hadirPct !== null ? `${s.hadirPct}%` : '-'}
                    </td>
                    <td className="tabular-nums px-4 py-3.5 font-semibold text-[var(--ink)]">
                      {s.avgCapaian !== null ? s.avgCapaian.toFixed(1) : '-'}
                    </td>
                    <td className="tabular-nums px-4 py-3.5 text-[var(--ink-soft)]">
                      {s.totalTO > 0 ? `${s.totalTO} paket` : '-'}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <Link
                        href={`/siswa/${s.id}`}
                        className="inline-flex items-center gap-1 rounded-full px-3.5 py-1.5 text-[0.78125rem] font-semibold"
                        style={{ backgroundColor: 'var(--brand-50)', color: 'var(--brand-600)' }}
                      >
                        Detail <ChevronRight size={14} />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="divide-y divide-dashed md:hidden" style={{ borderColor: 'var(--paper-line)' }}>
            {activeStudents.map((s) => (
              <Link key={s.id} href={`/siswa/${s.id}`} className="block p-4">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="font-semibold text-[var(--ink)]">{s.nama}</p>
                    <p className="text-[0.75rem] text-[var(--ink-muted)]">{s.kelas || '-'} • {s.program || '-'}</p>
                  </div>
                  <ChevronRight size={18} className="text-[var(--ink-muted)]" />
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* Modal Input Data 1 Kelas */}
      {openFolder && (
        <InputProgressModal
          isOpen={modalOpen}
          onClose={() => setModalOpen(false)}
          title={`Input Data Kelas ${openFolder}`}
          kelas={openFolder}
          students={activeStudents.map((s) => ({ id: s.id, nama: s.nama, kelas: s.kelas }))}
        />
      )}
    </div>
  );
}