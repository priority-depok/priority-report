'use client';

export function SiswaDetailSkeleton({ studentName }: { studentName?: string }) {
  return (
    <div role="status" aria-busy="true" aria-label="Memuat detail siswa" className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="h-9 w-9 animate-pulse rounded-full" style={{ backgroundColor: 'var(--paper-muted)' }} />
          <div className="space-y-2">
            {studentName ? (
              <h1 className="heading-font text-[1.3125rem] font-bold text-[var(--ink)]">
                {studentName}
              </h1>
            ) : (
              <div className="h-6 w-48 animate-pulse rounded-full" style={{ backgroundColor: 'var(--paper-muted)' }} />
            )}
            <div className="h-3.5 w-64 animate-pulse rounded-full" style={{ backgroundColor: 'var(--paper-tint)' }} />
          </div>
        </div>
        <div className="flex gap-2">
          <div className="h-9 w-28 animate-pulse rounded-full" style={{ backgroundColor: 'var(--paper-muted)' }} />
          <div className="h-9 w-36 animate-pulse rounded-full" style={{ backgroundColor: 'var(--mango-100)' }} />
        </div>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        {[1, 2, 3, 4].map((n) => (
          <div key={n} className="paper-card space-y-2.5 p-4">
            <div className="h-3 w-20 animate-pulse rounded-full" style={{ backgroundColor: 'var(--paper-muted)' }} />
            <div className="h-7 w-16 animate-pulse rounded-full" style={{ backgroundColor: 'var(--paper-tint)' }} />
            <div className="h-3 w-28 animate-pulse rounded-full" style={{ backgroundColor: 'var(--paper-tint)' }} />
          </div>
        ))}
      </div>

      {/* Sub-Tabs */}
      <div className="flex gap-2">
        {[1, 2, 3, 4].map((n) => (
          <div key={n} className="h-9 w-32 animate-pulse rounded-full" style={{ backgroundColor: 'var(--paper-card)' }} />
        ))}
      </div>

      {/* Content Cards */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="paper-card space-y-3 p-5 lg:col-span-5">
          <div className="h-4 w-36 animate-pulse rounded-full" style={{ backgroundColor: 'var(--paper-muted)' }} />
          <div className="h-16 w-full animate-pulse rounded-[12px]" style={{ backgroundColor: 'var(--paper-tint)' }} />
          <div className="h-16 w-full animate-pulse rounded-[12px]" style={{ backgroundColor: 'var(--paper-tint)' }} />
        </div>
        <div className="paper-card space-y-3 p-5 lg:col-span-7">
          <div className="h-4 w-44 animate-pulse rounded-full" style={{ backgroundColor: 'var(--paper-muted)' }} />
          <div className="h-24 w-full animate-pulse rounded-[12px]" style={{ backgroundColor: 'var(--paper-tint)' }} />
          <div className="h-24 w-full animate-pulse rounded-[12px]" style={{ backgroundColor: 'var(--paper-tint)' }} />
        </div>
      </div>
    </div>
  );
}