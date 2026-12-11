'use client';

import { useState } from 'react';

const SERIES_COLORS = [
  'var(--brand-500)',
  'var(--mango-500)',
  'var(--sage-dot)',
  'var(--lavender-dot)',
  'var(--rose-dot)',
  'var(--brand-400)',
];

export interface ChartChoiceItem {
  localId: string;
  label: string;
  snbtKuota?: Record<string, number | null> | null;
  snbtSkor?: Record<string, number | null> | null;
  kuota2026?: number | null;
  peminat2025?: number | null;
  sekdinMin?: number | null;
  sekdinMax?: number | null;
}

/** Komponen Grafik Batang Berkelompok (Grouped Bar Chart) berbasis SVG murni */
function GroupedBarChart({
  title,
  subtitle,
  categories,
  series,
  unit = '',
  maxOverride,
}: {
  title: string;
  subtitle?: string;
  categories: string[];
  series: { name: string; color: string; values: (number | null)[] }[];
  unit?: string;
  maxOverride?: number;
}) {
  const allVals = series.flatMap((s) => s.values).filter((v): v is number => v !== null && !isNaN(v));
  const rawMax = maxOverride ?? (allVals.length > 0 ? Math.max(...allVals) : 100);
  const yMax = rawMax <= 0 ? 100 : Math.ceil((rawMax * 1.15) / 10) * 10;

  const width = 640;
  const height = 240;
  const padL = 48;
  const padR = 16;
  const padT = 22;
  const padB = 34;
  const chartW = width - padL - padR;
  const chartH = height - padT - padB;

  const groupW = chartW / Math.max(categories.length, 1);
  const barGap = 4;
  const maxBarW = Math.min(28, (groupW - 18) / Math.max(series.length, 1) - barGap);
  const barW = Math.max(8, maxBarW);

  const ticks = [0, 0.25, 0.5, 0.75, 1];

  return (
    <div className="paper-card p-5 space-y-3">
      <div>
        <h3 className="heading-font text-[0.9375rem] font-bold text-[var(--ink)]">{title}</h3>
        {subtitle && <p className="text-[0.75rem] text-[var(--ink-muted)]">{subtitle}</p>}
      </div>

      {/* Legenda */}
      <div className="flex flex-wrap gap-3 text-[0.75rem]">
        {series.map((s, idx) => (
          <div key={idx} className="flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ backgroundColor: s.color }} />
            <span className="font-medium text-[var(--ink-soft)]">{s.name}</span>
          </div>
        ))}
      </div>

      <div className="overflow-x-auto">
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full min-w-[420px]" role="img" aria-label={title}>
          {/* Gridlines horizontal */}
          {ticks.map((t, idx) => {
            const y = padT + chartH * (1 - t);
            const val = Math.round(yMax * t);
            return (
              <g key={idx}>
                <line
                  x1={padL}
                  y1={y}
                  x2={width - padR}
                  y2={y}
                  stroke="var(--paper-line)"
                  strokeDasharray="3 3"
                />
                <text
                  x={padL - 8}
                  y={y + 3}
                  textAnchor="end"
                  fontSize="10"
                  fill="var(--ink-muted)"
                  className="tabular-nums"
                >
                  {val}{unit}
                </text>
              </g>
            );
          })}

          {/* Bar per kategori */}
          {categories.map((cat, cIdx) => {
            const groupCenterX = padL + groupW * cIdx + groupW / 2;
            const totalBarsW = series.length * barW + (series.length - 1) * barGap;
            const startX = groupCenterX - totalBarsW / 2;

            return (
              <g key={cat}>
                {series.map((s, sIdx) => {
                  const val = s.values[cIdx];
                  if (val === null || val === undefined || isNaN(val)) return null;
                  const barH = Math.max(2, (val / yMax) * chartH);
                  const x = startX + sIdx * (barW + barGap);
                  const y = padT + chartH - barH;
                  return (
                    <g key={sIdx}>
                      <rect
                        x={x}
                        y={y}
                        width={barW}
                        height={barH}
                        rx={4}
                        fill={s.color}
                      />
                      <text
                        x={x + barW / 2}
                        y={y - 4}
                        textAnchor="middle"
                        fontSize="9"
                        fontWeight="600"
                        fill="var(--ink-soft)"
                        className="tabular-nums"
                      >
                        {unit === '%' ? `${val.toFixed(1)}` : Math.round(val)}
                      </text>
                    </g>
                  );
                })}
                <text
                  x={groupCenterX}
                  y={height - 10}
                  textAnchor="middle"
                  fontSize="11"
                  fontWeight="600"
                  fill="var(--ink-soft)"
                  className="tabular-nums"
                >
                  {cat}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}

/** Grafik Perbandingan Skor Akhir/Rata-rata TO Siswa vs Target Pilihan */
export function ScoreTargetComparisonChart({
  title,
  studentScore,
  studentLabel,
  targets,
  maxScale = 1000,
}: {
  title: string;
  studentScore: number | null;
  studentLabel: string;
  targets: { id: string; label: string; score: number | null; extraLabel?: string }[];
  maxScale?: number;
}) {
  return (
    <div className="paper-card p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="heading-font text-[0.9375rem] font-bold text-[var(--ink)]">{title}</h3>
        <div className="flex items-center gap-3 text-[0.75rem]">
          <span className="flex items-center gap-1.5 font-semibold text-[var(--mango-700)]">
            <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ backgroundColor: 'var(--mango-500)' }} />
            {studentLabel}: {studentScore !== null ? studentScore.toFixed(1) : '-'}
          </span>
          <span className="flex items-center gap-1.5 font-semibold text-[var(--brand-600)]">
            <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ backgroundColor: 'var(--brand-500)' }} />
            Target Pilihan
          </span>
        </div>
      </div>

      <div className="space-y-3.5">
        {/* Bar Siswa */}
        {studentScore !== null && (
          <div className="space-y-1">
            <div className="flex justify-between text-[0.78125rem]">
              <span className="font-bold text-[var(--mango-700)]">{studentLabel} (Capaian Saat Ini)</span>
              <span className="tabular-nums font-bold text-[var(--mango-700)]">{studentScore.toFixed(1)}</span>
            </div>
            <div className="h-3.5 w-full overflow-hidden rounded-full" style={{ backgroundColor: 'var(--paper-muted)' }}>
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{ width: `${Math.min(100, (studentScore / maxScale) * 100)}%`, backgroundColor: 'var(--mango-500)' }}
              />
            </div>
          </div>
        )}

        {/* Bar Target Pilihan */}
        {targets.map((t) => {
          const val = t.score ?? 0;
          const gap = studentScore !== null && t.score !== null ? studentScore - t.score : null;
          return (
            <div key={t.id} className="space-y-1">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[0.78125rem]">
                <span className="font-semibold text-[var(--ink)]">{t.label}</span>
                <div className="tabular-nums flex items-center gap-2">
                  <span className="font-bold text-[var(--brand-600)]">
                    {t.score !== null ? t.score.toFixed(1) : '-'}
                    {t.extraLabel ? ` (${t.extraLabel})` : ''}
                  </span>
                  {gap !== null && (
                    <span
                      className="rounded-full px-2 py-0.5 text-[0.6875rem] font-semibold"
                      style={{
                        backgroundColor: gap >= 0 ? 'var(--sage-bg)' : 'var(--rose-bg)',
                        color: gap >= 0 ? 'var(--sage-text)' : 'var(--rose-text)',
                      }}
                    >
                      {gap >= 0 ? `+${gap.toFixed(1)}` : gap.toFixed(1)}
                    </span>
                  )}
                </div>
              </div>
              <div className="h-3 w-full overflow-hidden rounded-full" style={{ backgroundColor: 'var(--paper-muted)' }}>
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{ width: `${Math.min(100, (val / maxScale) * 100)}%`, backgroundColor: 'var(--brand-500)' }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** Paket Lengkap 5 Grafik untuk Tab SNBT */
export function SnbtComparisonCharts({
  choices,
  lastUTBK,
}: {
  choices: ChartChoiceItem[];
  lastUTBK: Record<string, number> | null;
}) {
  const [selectedSubtestTargetId, setSelectedSubtestTargetId] = useState<string>(choices[0]?.localId || '');

  if (choices.length === 0) return null;

  const activeTarget = choices.find((c) => c.localId === selectedSubtestTargetId) || choices[0];
  const studentAvg = lastUTBK?.rata_rata ?? lastUTBK?.average ?? null;

  // 1. Peminat 5 Tahun (2021-2025)
  const years5 = ['2021', '2022', '2023', '2024', '2025'];
  const peminatSeries = choices.map((c, idx) => ({
    name: c.label,
    color: SERIES_COLORS[idx % SERIES_COLORS.length],
    values: years5.map((y) => (c.snbtKuota ? (c.snbtKuota[`peminat_${y}`] ?? null) : null)),
  }));

  // 2. Kuota 6 Tahun (2021-2026)
  const years6 = ['2021', '2022', '2023', '2024', '2025', '2026'];
  const kuotaSeries = choices.map((c, idx) => ({
    name: c.label,
    color: SERIES_COLORS[idx % SERIES_COLORS.length],
    values: years6.map((y) => (c.snbtKuota ? (c.snbtKuota[`kuota_${y}`] ?? null) : null)),
  }));

  // 3. Keketatan 5 Tahun (2021-2025)
  const keketatanSeries = choices.map((c, idx) => ({
    name: c.label,
    color: SERIES_COLORS[idx % SERIES_COLORS.length],
    values: years5.map((y) => {
      const k = c.snbtKuota?.[`kuota_${y}`];
      const p = c.snbtKuota?.[`peminat_${y}`];
      if (!k || !p || p === 0) return null;
      return Number(((k / p) * 100).toFixed(2));
    }),
  }));

  // 5. Subtes Siswa vs Subtes Target (SNBT)
  const subtestKeys = [
    { key: 'pu', label: 'PU' },
    { key: 'ppu', label: 'PPU' },
    { key: 'pbm', label: 'PBM' },
    { key: 'pk', label: 'PK' },
    { key: 'lbi', label: 'LBI' },
    { key: 'lbe', label: 'LBE' },
    { key: 'pm', label: 'PM' },
  ];

  const getTargetLbi = (skor?: Record<string, number | null> | null) => {
    if (!skor) return null;
    const s1 = skor.lbi_saintek;
    const s2 = skor.lbi_soshum;
    if (s1 && s2) return Number(((Number(s1) + Number(s2)) / 2).toFixed(1));
    return s1 ?? s2 ?? null;
  };

  const subtestSeries = [
    {
      name: 'TO Terakhir Siswa',
      color: 'var(--mango-500)',
      values: subtestKeys.map((sk) => (lastUTBK?.[sk.key] !== undefined ? Number(lastUTBK[sk.key]) : null)),
    },
    {
      name: `Target: ${activeTarget.label}`,
      color: 'var(--brand-500)',
      values: subtestKeys.map((sk) => {
        if (!activeTarget.snbtSkor) return null;
        if (sk.key === 'lbi') return getTargetLbi(activeTarget.snbtSkor);
        const v = activeTarget.snbtSkor[sk.key];
        return v !== null && v !== undefined ? Number(v) : null;
      }),
    },
  ];

  return (
    <div className="space-y-5">
      {/* Baris 1: Peminat 5 Tahun & Kuota 6 Tahun */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        <GroupedBarChart
          title="Perbandingan Peminat 5 Tahun (2021–2025)"
          subtitle="Jumlah pendaftar SNBT per tahun pada masing-masing pilihan"
          categories={years5}
          series={peminatSeries}
        />
        <GroupedBarChart
          title="Perbandingan Kuota 6 Tahun (2021–2026)"
          subtitle="Daya tampung prodi dari tahun 2021 hingga 2026"
          categories={years6}
          series={kuotaSeries}
        />
      </div>

      {/* Baris 2: Keketatan 5 Tahun & Skor Akhir Siswa vs Target */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        <GroupedBarChart
          title="Perbandingan Keketatan 5 Tahun (2021–2025)"
          subtitle="Persentase (Kuota ÷ Peminat × 100%) — semakin kecil semakin ketat"
          categories={years5}
          series={keketatanSeries}
          unit="%"
        />
        <ScoreTargetComparisonChart
          title="Skor Rata-rata TO UTBK Siswa vs Target Pilihan"
          studentScore={studentAvg !== null ? Number(studentAvg) : null}
          studentLabel="TO UTBK Siswa"
          targets={choices.map((c) => ({
            id: c.localId,
            label: c.label,
            score: c.snbtSkor?.average ? Number(c.snbtSkor.average) : null,
          }))}
          maxScale={1000}
        />
      </div>

      {/* Baris 3: Perbandingan Skor per Subtes (SNBT) */}
      <div className="space-y-2">
        {choices.length > 1 && (
          <div className="flex flex-wrap items-center gap-2 text-[0.78125rem]">
            <span className="font-semibold text-[var(--ink-soft)]">Bandingkan Subtes Siswa dengan:</span>
            {choices.map((c) => (
              <button
                key={c.localId}
                type="button"
                onClick={() => setSelectedSubtestTargetId(c.localId)}
                className="rounded-full px-3 py-1 font-semibold transition"
                style={{
                  backgroundColor: activeTarget.localId === c.localId ? 'var(--brand-solid)' : 'var(--paper-card)',
                  color: activeTarget.localId === c.localId ? '#FFFFFF' : 'var(--ink-soft)',
                  boxShadow: 'var(--shadow-paper)',
                }}
              >
                {c.label}
              </button>
            ))}
          </div>
        )}
        <GroupedBarChart
          title={`Capaian Skor per Subtes: Siswa vs ${activeTarget.label}`}
          subtitle="Perbandingan langsung 7 subtes UTBK (LBI target menggunakan rata-rata Saintek & Soshum)"
          categories={subtestKeys.map((s) => s.label)}
          series={subtestSeries}
          maxOverride={1000}
        />
      </div>
    </div>
  );
}