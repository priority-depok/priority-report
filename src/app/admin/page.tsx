import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { AppShell } from '@/components/AppShell';
import { AdminClient } from './AdminClient';

export default async function AdminPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const { data: profile } = await supabase
    .from('profiles')
    .select('nama, role')
    .eq('id', user.id)
    .single();

  if (profile?.role !== 'admin') {
    redirect('/');
  }

  const [
    { data: siswa },
    { data: wali },
    { data: ptn },
    { data: sekdin },
    { data: jadwal },
  ] = await Promise.all([
    supabase.from('siswa_list').select('id, nama, program, kelas, wali_kelas_id').order('kelas').order('nama'),
    supabase.from('profiles').select('id, nama, email, role').in('role', ['admin', 'wali_kelas']).order('nama'),
    supabase.from('ptn_rows').select('*').order('nama'),
    supabase.from('sekdin_rows').select('*').order('nama'),
    supabase.from('jadwal_seleksi_nasional').select('*').order('tahun', { ascending: false }),
  ]);

  return (
    <AppShell userName={profile.nama} userRole={profile.role}>
      <AdminClient
        initialSiswa={siswa || []}
        waliList={wali || []}
        initialPtn={ptn || []}
        initialSekdin={sekdin || []}
        initialJadwal={jadwal || []}
      />
    </AppShell>
  );
}