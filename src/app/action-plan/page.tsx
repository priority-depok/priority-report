'use client';

import { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { AppShell } from '@/components/AppShell';
import { usePortalData } from '@/components/PortalProvider';
import { ActionPlanClient } from './ActionPlanClient';

function ActionPlanContent() {
  const searchParams = useSearchParams();
  const siswaIdParam = searchParams.get('siswaId');
  const { ready, userId, userName, userRole, siswaSummary } = usePortalData();

  return (
    <AppShell userName={userName} userRole={userRole}>
      {!ready ? (
        <div className="paper-card p-8 text-center text-[0.875rem] text-[var(--ink-muted)]">
          Menyiapkan data Action Plan...
        </div>
      ) : (
        <ActionPlanClient
          waliId={userId}
          initialSiswaId={siswaIdParam ? Number(siswaIdParam) : null}
          siswaList={siswaSummary}
        />
      )}
    </AppShell>
  );
}

export default function ActionPlanPage() {
  return (
    <Suspense fallback={null}>
      <ActionPlanContent />
    </Suspense>
  );
}