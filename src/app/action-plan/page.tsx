import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { AppShell } from '@/components/AppShell';
import { ActionPlanClient } from './ActionPlanClient';

export default async function ActionPlanPage({
  searchParams,
}: {
  searchParams: Promise<{ siswaId?: string }>;
}) {
  const { siswaId } = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const { data: profile } = await supabase
    .from('profiles')
    .select('id, nama, role')
    .eq('id', user.id)
    .single();

  const { data: siswaList } = await supabase
    .from('siswa_list')
    .select('id, nama, kelas, program, kurikulum')
    .order('kelas')
    .order('nama');

  return (
    <AppShell
      userName={profile?.nama || user.email || 'Pengguna'}
      userRole={profile?.role || 'wali_kelas'}
    >
      <ActionPlanClient
        waliId={user.id}
        initialSiswaId={siswaId ? Number(siswaId) : null}
        siswaList={siswaList || []}
      />
    </AppShell>
  );
}