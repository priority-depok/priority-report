'use client';

import { AppShell } from '@/components/AppShell';
import { usePortalData } from '@/components/PortalProvider';
import { SettingsClient } from './SettingsClient';

export default function PengaturanPage() {
  const { userName, userEmail, userRole } = usePortalData();

  return (
    <AppShell userName={userName} userRole={userRole}>
      <SettingsClient nama={userName} email={userEmail} role={userRole} />
    </AppShell>
  );
}