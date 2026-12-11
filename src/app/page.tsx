import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { AppShell } from '@/components/AppShell';
import { DashboardClient, type SiswaSummary } from './DashboardClient';

export default async function HomePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const [{ data: profile }, { data: rows }] = await Promise.all([
    supabase.from('profiles').select('nama, role').eq('id', user.id).single(),
    supabase.from('v_siswa_summary').select('*').order('kelas').order('nama'),
  ]);

  const summaries: SiswaSummary[] = (rows || []).map((r: any) => ({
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

  return (
    <AppShell
      userName={profile?.nama || user.email || 'Pengguna'}
      userRole={profile?.role || 'wali_kelas'}
    >
      <DashboardClient siswaList={summaries} />
    </AppShell>
  );
}