'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { AppShell } from '@/components/AppShell';
import { usePortalData, type StudentDetailBundle } from '@/components/PortalProvider';
import { SiswaDetailSkeleton } from '@/components/LoadingSkeleton';
import { SiswaDetailClient } from './SiswaDetailClient';

export default function SiswaDetailPage() {
  const params = useParams();
  const siswaId = Number(params?.id);
  const supabase = createClient();

  const {
    userName,
    userRole,
    siswaSummary,
    getStudentDetail,
    setStudentDetail,
  } = usePortalData();

  const cached = !isNaN(siswaId) ? getStudentDetail(siswaId) : undefined;
  const quickSummary = siswaSummary.find((s) => s.id === siswaId);

  const [bundle, setBundle] = useState<StudentDetailBundle | null>(cached || null);
  const [loading, setLoading] = useState<boolean>(!cached);
  const [notFoundErr, setNotFoundErr] = useState(false);

  useEffect(() => {
    if (isNaN(siswaId)) {
      setNotFoundErr(true);
      setLoading(false);
      return;
    }

    const existing = getStudentDetail(siswaId);
    if (existing) {
      setBundle(existing);
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setNotFoundErr(false);

    async function loadDetail() {
      const [
        { data: siswa },
        { data: capaian },
        { data: tugas },
        { data: sikap },
        { data: catatan },
        { data: presensi },
        { data: riwayatTO },
      ] = await Promise.all([
        supabase
          .from('siswa_list')
          .select('id, nama, program, kelas, kurikulum, email, tanggal_masuk')
          .eq('id', siswaId)
          .single(),
        supabase.from('siswa_capaian').select('*').eq('id_siswa', siswaId).order('periode', { ascending: false }),
        supabase.from('siswa_tugas').select('*').eq('id_siswa', siswaId).order('tanggal_akhir', { ascending: false }),
        supabase.from('siswa_sikap_aktif').select('*').eq('id_siswa', siswaId).order('periode', { ascending: false }),
        supabase.from('siswa_catatan').select('*').eq('id_siswa', siswaId).order('periode', { ascending: false }),
        supabase.from('siswa_presensi').select('*').eq('id_siswa', siswaId).order('tanggal', { ascending: false }),
        supabase.from('riwayat_to').select('*').eq('id_siswa', siswaId).order('tanggal_to', { ascending: false }),
      ]);

      if (cancelled) return;

      if (!siswa) {
        setNotFoundErr(true);
        setLoading(false);
        return;
      }

      const paketList = Array.from(new Set((riwayatTO || []).map((r) => r.paket_to)));
      const { data: soalList } = paketList.length
        ? await supabase
            .from('soal_id')
            .select('id, paket, subtes, subtes_akronim, materi')
            .in('paket', paketList)
        : { data: [] };

      if (cancelled) return;

      const fullData: StudentDetailBundle = {
        siswa,
        capaian: capaian || [],
        tugas: tugas || [],
        sikap: sikap || [],
        catatan: catatan || [],
        presensi: presensi || [],
        riwayatTO: riwayatTO || [],
        soalList: soalList || [],
      };

      setStudentDetail(siswaId, fullData);
      setBundle(fullData);
      setLoading(false);
    }

    loadDetail();
    return () => {
      cancelled = true;
    };
  }, [siswaId]);

  return (
    <AppShell userName={userName} userRole={userRole}>
      {loading && <SiswaDetailSkeleton studentName={quickSummary?.nama} />}

      {!loading && notFoundErr && (
        <div className="paper-card p-8 text-center space-y-3">
          <p className="text-[0.9375rem] font-semibold text-[var(--ink)]">
            Data siswa tidak ditemukan atau Anda tidak memiliki akses.
          </p>
          <Link
            href="/"
            className="inline-block rounded-full px-4 py-2 text-[0.8125rem] font-semibold"
            style={{ backgroundColor: 'var(--brand-50)', color: 'var(--brand-600)' }}
          >
            Kembali ke Daftar Siswa
          </Link>
        </div>
      )}

      {!loading && bundle && (
        <SiswaDetailClient
          siswa={bundle.siswa}
          capaian={bundle.capaian}
          tugas={bundle.tugas}
          sikap={bundle.sikap}
          catatan={bundle.catatan}
          presensi={bundle.presensi}
          riwayatTO={bundle.riwayatTO}
          soalList={bundle.soalList}
        />
      )}
    </AppShell>
  );
}