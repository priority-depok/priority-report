import { notFound, redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { AppShell } from '@/components/AppShell';
import {SiswaDetailClient} from './SiswaDetailClient';

export default async function SiswaDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const siswaId = Number(id);
  if (isNaN(siswaId)) notFound();

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const { data: profile } = await supabase
    .from('profiles')
    .select('nama, role')
    .eq('id', user.id)
    .single();

  const { data: siswa } = await supabase
    .from('siswa_list')
    .select('id, nama, program, kelas, kurikulum, email, tanggal_masuk')
    .eq('id', siswaId)
    .single();

  if (!siswa) notFound();

  const [
    { data: capaian },
    { data: tugas },
    { data: sikap },
    { data: catatan },
    { data: presensi },
    { data: riwayatTO },
  ] = await Promise.all([
    supabase.from('siswa_capaian').select('*').eq('id_siswa', siswaId).order('periode', { ascending: false }),
    supabase.from('siswa_tugas').select('*').eq('id_siswa', siswaId).order('tanggal_akhir', { ascending: false }),
    supabase.from('siswa_sikap_aktif').select('*').eq('id_siswa', siswaId).order('periode', { ascending: false }),
    supabase.from('siswa_catatan').select('*').eq('id_siswa', siswaId).order('periode', { ascending: false }),
    supabase.from('siswa_presensi').select('*').eq('id_siswa', siswaId).order('tanggal', { ascending: false }),
    supabase.from('riwayat_to').select('*').eq('id_siswa', siswaId).order('tanggal_to', { ascending: false }),
  ]);

  const paketList = Array.from(new Set((riwayatTO || []).map((r) => r.paket_to)));
  const { data: soalList } = paketList.length
    ? await supabase.from('soal_id').select('id, paket, subtes, subtes_akronim, materi').in('paket', paketList)
    : { data: [] };

  return (
    <AppShell
      userName={profile?.nama || user.email || 'Pengguna'}
      userRole={profile?.role || 'wali_kelas'}
    >
      <SiswaDetailClient
        siswa={siswa}
        capaian={capaian || []}
        tugas={tugas || []}
        sikap={sikap || []}
        catatan={catatan || []}
        presensi={presensi || []}
        riwayatTO={riwayatTO || []}
        soalList={soalList || []}
      />
    </AppShell>
  );
}