'use client';

import { AppShell } from '@/components/AppShell';
import { usePortalData } from '@/components/PortalProvider';
import { DashboardClient } from './DashboardClient';

export default function HomePage() {
  const { ready, userName, userRole, siswaSummary } = usePortalData();

  return (
    <AppShell userName={userName} userRole={userRole}>
      {!ready ? (
        <div className="paper-card p-8 text-center text-[0.875rem] text-[var(--ink-muted)]">
          Menyiapkan data siswa...
        </div>
      ) : (
        <DashboardClient siswaList={siswaSummary} />
      )}
    </AppShell>
  );
}