import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { AppShell } from '@/components/AppShell';
import { KonsultasiClient } from './KonsultasiClient';

export default async function KonsultasiPage({
  searchParams,
}: {
  searchParams: Promise<{ siswaId?: string }>;
}) {
  const { siswaId } = await searchParams;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const { data: profile } = await supabase
    .from('profiles')
    .select('id, nama, role')
    .eq('id', user.id)
    .single();

  const [
    { data: siswaList },
    { data: ptnList },
    { data: sekdinList },
    { data: jadwalList },
    { data: materiUjian },
  ] = await Promise.all([
    supabase.from('siswa_list').select('id, nama, kelas, program, kurikulum').order('kelas').order('nama'),
    supabase.from('ptn_rows').select('id, nama, akronim, jenis_ptn, provinsi, kota, logo_link').order('nama'),
    supabase.from('sekdin_rows').select('id, nama, akronim, instansi, instansi_akronim, logo_link, persyaratan, seleksi_lanjutan').order('nama'),
    supabase.from('jadwal_seleksi_nasional').select('*').order('tahun', { ascending: false }),
    supabase.from('materi_ujian_rows').select('id, nama_materi'),
  ]);

  return (
    <AppShell
      userName={profile?.nama || user.email || 'Pengguna'}
      userRole={profile?.role || 'wali_kelas'}
    >
      <KonsultasiClient
        waliId={user.id}
        initialSiswaId={siswaId ? Number(siswaId) : null}
        siswaList={siswaList || []}
        ptnList={ptnList || []}
        sekdinList={sekdinList || []}
        jadwalList={jadwalList || []}
        materiUjian={materiUjian || []}
      />
    </AppShell>
  );
}