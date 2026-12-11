'use client';

import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import type { SiswaSummary } from '@/app/DashboardClient';

export interface PortalData {
  ready: boolean;
  userId: string;
  userName: string;
  userEmail: string;
  userRole: string;
  siswaSummary: SiswaSummary[];
  ptnList: any[];
  sekdinList: any[];
  jadwalList: any[];
  materiUjian: { id: string; nama_materi: string }[];
  refreshSiswa: () => Promise<void>;
}

const PortalContext = createContext<PortalData | null>(null);

export function PortalProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const supabase = createClient();

  const [ready, setReady] = useState(false);
  const [userId, setUserId] = useState('');
  const [userName, setUserName] = useState('Pengguna');
  const [userEmail, setUserEmail] = useState('');
  const [userRole, setUserRole] = useState('wali_kelas');

  const [siswaSummary, setSiswaSummary] = useState<SiswaSummary[]>([]);
  const [ptnList, setPtnList] = useState<any[]>([]);
  const [sekdinList, setSekdinList] = useState<any[]>([]);
  const [jadwalList, setJadwalList] = useState<any[]>([]);
  const [materiUjian, setMateriUjian] = useState<{ id: string; nama_materi: string }[]>([]);

  const mapSummary = (rows: any[]): SiswaSummary[] =>
    rows.map((r) => ({
      id: r.id,
      nama: r.nama,
      program: r.program,
      kelas: r.kelas,
      kurikulum: r.kurikulum,
      hadirPct: r.hadir_pct ?? null,
      avgCapaian: r.avg_capaian ?? null,
      totalTO: r.total_to ?? 0,
      lastSkorTO: r.last_skor_to ?? null,
    }));

  const refreshSiswa = useCallback(async () => {
    const { data } = await supabase
      .from('v_siswa_summary')
      .select('*')
      .order('kelas')
      .order('nama');
    if (data) setSiswaSummary(mapSummary(data));
  }, [supabase]);

  useEffect(() => {
    let cancelled = false;

    async function bootstrap() {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session?.user) {
        router.replace('/login');
        return;
      }

      const uid = session.user.id;
      setUserId(uid);
      setUserEmail(session.user.email || '');

      // Tarik semua data inti SEKALI SAJA secara paralel langsung dari Browser -> Supabase
      const [
        { data: profile },
        { data: summaryRows },
        { data: ptns },
        { data: sekins },
        { data: jadwals },
        { data: materis },
      ] = await Promise.all([
        supabase.from('profiles').select('nama, role').eq('id', uid).single(),
        supabase.from('v_siswa_summary').select('*').order('kelas').order('nama'),
        supabase.from('ptn_rows').select('id, nama, akronim, jenis_ptn, provinsi, kota, logo_link').order('nama'),
        supabase.from('sekdin_rows').select('id, nama, akronim, instansi, instansi_akronim, logo_link, persyaratan, seleksi_lanjutan').order('nama'),
        supabase.from('jadwal_seleksi_nasional').select('*').order('tahun', { ascending: false }),
        supabase.from('materi_ujian_rows').select('id, nama_materi'),
      ]);

      if (cancelled) return;

      setUserName(profile?.nama || session.user.email || 'Pengguna');
      setUserRole(profile?.role || 'wali_kelas');
      setSiswaSummary(mapSummary(summaryRows || []));
      setPtnList(ptns || []);
      setSekdinList(sekins || []);
      setJadwalList(jadwals || []);
      setMateriUjian(materis || []);
      setReady(true);
    }

    bootstrap();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <PortalContext.Provider
      value={{
        ready,
        userId,
        userName,
        userEmail,
        userRole,
        siswaSummary,
        ptnList,
        sekdinList,
        jadwalList,
        materiUjian,
        refreshSiswa,
      }}
    >
      {children}
    </PortalContext.Provider>
  );
}

export function usePortalData() {
  const ctx = useContext(PortalContext);
  if (!ctx) throw new Error('usePortalData harus dipakai di dalam PortalProvider');
  return ctx;
}