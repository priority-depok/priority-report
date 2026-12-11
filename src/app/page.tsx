import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { AppShell } from '@/components/AppShell';
import { DashboardClient, type SiswaSummary } from './DashboardClient';

export default async function HomePage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const { data: profile } = await supabase
    .from('profiles')
    .select('nama, role')
    .eq('id', user.id)
    .single();

  const [
    { data: siswaRows },
    { data: presensiRows },
    { data: capaianRows },
    { data: toRows },
  ] = await Promise.all([
    supabase.from('siswa_list').select('id, nama, program, kelas, kurikulum').order('kelas').order('nama'),
    supabase.from('siswa_presensi').select('id_siswa, status'),
    supabase.from('siswa_capaian').select('id_siswa, nilai'),
    supabase.from('riwayat_to').select('id_siswa, skor, tanggal_to').not('id_siswa', 'is', null),
  ]);

  // Agregasi ringkasan per siswa
  const presensiMap = new Map<number, { total: number; hadir: number }>();
  (presensiRows || []).forEach((p) => {
    const curr = presensiMap.get(p.id_siswa) || { total: 0, hadir: 0 };
    curr.total += 1;
    if (String(p.status).toLowerCase() === 'hadir') curr.hadir += 1;
    presensiMap.set(p.id_siswa, curr);
  });

  const capaianMap = new Map<number, { sum: number; count: number }>();
  (capaianRows || []).forEach((c) => {
    if (c.nilai === null) return;
    const curr = capaianMap.get(c.id_siswa) || { sum: 0, count: 0 };
    curr.sum += Number(c.nilai);
    curr.count += 1;
    capaianMap.set(c.id_siswa, curr);
  });

  const toMap = new Map<number, { count: number; lastSkor: number | null }>();
  (toRows || []).forEach((t) => {
    if (!t.id_siswa) return;
    const curr = toMap.get(t.id_siswa) || { count: 0, lastSkor: null };
    curr.count += 1;
    const skorObj = t.skor as Record<string, number> | null;
    const avg = skorObj?.rata_rata ?? skorObj?.average ?? skorObj?.total ?? null;
    if (avg !== null) curr.lastSkor = Math.round(Number(avg));
    toMap.set(t.id_siswa, curr);
  });

  const summaries: SiswaSummary[] = (siswaRows || []).map((s) => {
    const p = presensiMap.get(s.id);
    const c = capaianMap.get(s.id);
    const t = toMap.get(s.id);
    return {
      ...s,
      hadirPct: p && p.total > 0 ? Math.round((p.hadir / p.total) * 100) : null,
      avgCapaian: c && c.count > 0 ? c.sum / c.count : null,
      totalTO: t?.count || 0,
      lastSkorTO: t?.lastSkor ?? null,
    };
  });

  return (
    <AppShell
      userName={profile?.nama || user.email || 'Pengguna'}
      userRole={profile?.role || 'wali_kelas'}
    >
      <DashboardClient siswaList={summaries} />
    </AppShell>
  );
}