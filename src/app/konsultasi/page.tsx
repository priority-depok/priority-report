'use client';

import { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { AppShell } from '@/components/AppShell';
import { usePortalData } from '@/components/PortalProvider';
import { KonsultasiClient } from './KonsultasiClient';

function KonsultasiContent() {
  const searchParams = useSearchParams();
  const siswaIdParam = searchParams.get('siswaId');
  const { ready, userId, userName, userRole, siswaSummary, ptnList, sekdinList, jadwalList, materiUjian } =
    usePortalData();

  return (
    <AppShell userName={userName} userRole={userRole}>
      {!ready ? (
        <div className="paper-card p-8 text-center text-[0.875rem] text-[var(--ink-muted)]">
          Menyiapkan data konsultasi...
        </div>
      ) : (
        <KonsultasiClient
          waliId={userId}
          initialSiswaId={siswaIdParam ? Number(siswaIdParam) : null}
          siswaList={siswaSummary}
          ptnList={ptnList}
          sekdinList={sekdinList}
          jadwalList={jadwalList}
          materiUjian={materiUjian}
        />
      )}
    </AppShell>
  );
}

export default function KonsultasiPage() {
  return (
    <Suspense fallback={null}>
      <KonsultasiContent />
    </Suspense>
  );
}