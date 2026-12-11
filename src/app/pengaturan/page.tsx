import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { AppShell } from '@/components/AppShell';
import { SettingsClient } from './SettingsClient';

export default async function PengaturanPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const { data: profile } = await supabase
    .from('profiles')
    .select('nama, email, role')
    .eq('id', user.id)
    .single();

  return (
    <AppShell
      userName={profile?.nama || user.email || 'Pengguna'}
      userRole={profile?.role || 'wali_kelas'}
    >
      <SettingsClient
        nama={profile?.nama || 'Pengguna'}
        email={profile?.email || user.email || ''}
        role={profile?.role || 'wali_kelas'}
      />
    </AppShell>
  );
}