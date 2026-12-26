import React, { useId, useState } from 'react';
import { SECTION_24B_CAP, SECTION_80C_CAP, SECTION_80CCD1B_CAP } from '../engine/taxRules';
import { AnnualCalculationResult, TaxProfile, TaxRegime } from '../engine/types';
import { formatINR, formatPercent } from '../utils/format';

/** Build smooth cubic Bezier path through points (Catmull-Rom -> cubic) */
function buildSmoothPath(points: { x: number; y: number }[]): string {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  if (points.length === 2) {
    return `M ${points[0].x} ${points[0].y} L ${points[1].x} ${points[1].y}`;
  }

  let d = `M ${points[0].x.toFixed(2)} ${points[0].y.toFixed(2)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(points.length - 1, i + 2)];

    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;

    d += ` C ${cp1x.toFixed(2)} ${cp1y.toFixed(2)}, ${cp2x.toFixed(2)} ${cp2y.toFixed(2)}, ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`;
  }
  return d;
}

function formatCompactINR(amount: number): string {
  if (amount >= 100000) {
    const lakhs = amount / 100000;
    return `₹${lakhs >= 10 ? lakhs.toFixed(0) : lakhs.toFixed(1)}L`;
  }
  if (amount >= 1000) {
    return `₹${Math.round(amount / 1000)}k`;
  }
  return `₹${Math.round(amount)}`;
}

/* ---------------- Sparkline ---------------- */

interface SparklineProps {
  values: number[];
  color: string;
  height?: number;
  width?: number;
  ariaLabel?: string;
}

export const Sparkline: React.FC<SparklineProps> = ({
  values,
  color,
  height = 46,
  width = 112,
  ariaLabel,
}) => {
  const gradId = useId();
  const safeVals = values.length > 0 ? values : [0, 0];
  const min = Math.min(...safeVals);
  const max = Math.max(...safeVals);
  const pad = 4;
  const span = max - min;

  const points = safeVals.map((v, i) => {
    const x =
      safeVals.length === 1
        ? width / 2
        : pad + (i / (safeVals.length - 1)) * (width - pad * 2);
    const norm = span === 0 ? 0.5 : (v - min) / span;
    const y = height - pad - norm * (height - pad * 2 - 4);
    return { x, y };
  });

  const linePath = buildSmoothPath(points);
  const areaPath = `${linePath} L ${points[points.length - 1].x.toFixed(2)} ${height} L ${points[0].x.toFixed(2)} ${height} Z`;

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className="shrink-0 overflow-visible"
      role={ariaLabel ? 'img' : undefined}
      aria-label={ariaLabel}
      aria-hidden={ariaLabel ? undefined : true}
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.28" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={areaPath} fill={`url(#${gradId})`} />
      <path
        d={linePath}
        fill="none"
        stroke={color}
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
};

/* ---------------- Spectra Monthly Bar Report Card ---------------- */

type BarMode = 'net' | 'gross' | 'tax';

interface MonthlyBarReportChartProps {
  result: AnnualCalculationResult;
  regime?: TaxRegime;
}

export const MonthlyBarReportChart: React.FC<MonthlyBarReportChartProps> = ({
  result,
  regime: controlledRegime,
}) => {
  const [mode, setMode] = useState<BarMode>('net');
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const { months } = result;
  const activeRegime = controlledRegime ?? result.recommendedRegime;
  const values = months.map((m) => {
    if (mode === 'gross') return m.totalGross;
    if (mode === 'tax') {
      const tds = activeRegime === 'old' ? m.estimatedTdsOld : m.estimatedTdsNew;
      return tds + m.professionalTax;
    }
    return activeRegime === 'old' ? m.netInHandOld : m.netInHandNew;
  });

  const maxVal = Math.max(1, ...values);
  const peakIdx = values.indexOf(maxVal);
  const activeIdx = hoverIdx ?? peakIdx;

  const svgW = 420;
  const svgH = 200;
  const padL = 50;
  const padR = 8;
  const padT = 14;
  const padB = 28;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;
  const chartMax = Math.ceil((maxVal * 1.12) / 10000) * 10000 || 10000;

  const yTicks = [0, 0.33, 0.66, 1].map((f) => ({
    val: chartMax * f,
    y: padT + (1 - f) * plotH,
  }));

  const step = plotW / 12;
  const barW = Math.max(10, Math.min(18, step * 0.46));

  return (
    <div className="ui-card flex h-full flex-col p-5">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-ink">Monthly report</h2>
          <p className="tabular-nums text-xs text-ink-muted">
            {months[activeIdx].monthFullName}
            {activeIdx === peakIdx ? ' (peak)' : ''}:{' '}
            <strong className="font-semibold text-ink">{formatINR(values[activeIdx])}</strong>
          </p>
        </div>

        <div
          role="group"
          aria-label="Bar chart metric"
          className="inline-flex rounded-[10px] bg-subtle p-0.5 text-xs"
        >
          {(
            [
              { id: 'net', label: 'Net' },
              { id: 'gross', label: 'Gross' },
              { id: 'tax', label: 'Tax' },
            ] as { id: BarMode; label: string }[]
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              aria-pressed={mode === opt.id}
              onClick={() => setMode(opt.id)}
              className={`rounded-md px-2 py-1 font-medium transition ${
                mode === opt.id ? 'seg-active' : 'text-ink-muted hover:text-ink'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-auto w-full">
        <svg
          viewBox={`0 0 ${svgW} ${svgH}`}
          className="h-auto w-full select-none"
          role="img"
          aria-label={`Monthly ${mode} bar chart from April to March`}
          onMouseLeave={() => setHoverIdx(null)}
        >
          {yTicks.map((t, idx) => (
            <text
              key={idx}
              x={padL - 8}
              y={t.y + 4}
              textAnchor="end"
              fontSize="12"
              fontWeight="500"
              fill="var(--text-muted)"
              className="tabular-nums"
            >
              {formatCompactINR(t.val)}
            </text>
          ))}

          {values.map((v, i) => {
            const x = padL + i * step + (step - barW) / 2;
            const h = Math.max(4, (v / chartMax) * plotH);
            const y = padT + plotH - h;
            const isHighlighted = i === activeIdx;

            return (
              <g
                key={months[i].monthIndex}
                onMouseEnter={() => setHoverIdx(i)}
                className="cursor-pointer"
              >
                <rect
                  x={x}
                  y={y}
                  width={barW}
                  height={h}
                  rx={barW / 2}
                  ry={barW / 2}
                  fill={isHighlighted ? 'var(--accent-peach)' : 'var(--bar-muted)'}
                  className="transition-colors duration-150"
                />
                <text
                  x={padL + i * step + step / 2}
                  y={svgH - 6}
                  textAnchor="middle"
                  fontSize="11"
                  fontWeight={isHighlighted ? '600' : '500'}
                  fill={isHighlighted ? 'var(--text-ink)' : 'var(--text-muted)'}
                >
                  {months[i].monthLabel}
                </text>
                <rect
                  x={padL + i * step}
                  y={padT}
                  width={step}
                  height={plotH + 22}
                  fill="transparent"
                  tabIndex={0}
                  role="button"
                  aria-label={`${months[i].monthFullName} ${mode}: ${formatINR(v)}${i === peakIdx ? ' (peak)' : ''}`}
                  onFocus={() => setHoverIdx(i)}
                  onBlur={() => setHoverIdx(null)}
                />
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
};

/* ---------------- Monthly Cashflow Area Chart ---------------- */

type SeriesMode = 'takehome-new' | 'takehome-old' | 'gross';

interface MonthlyCashflowChartProps {
  result: AnnualCalculationResult;
  regime?: TaxRegime;
  onRegimeChange?: (regime: TaxRegime) => void;
}

export const MonthlyCashflowChart: React.FC<MonthlyCashflowChartProps> = ({
  result,
  regime: controlledRegime,
  onRegimeChange,
}) => {
  const [showGross, setShowGross] = useState(false);
  const [localRegime, setLocalRegime] = useState<TaxRegime | null>(null);
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const gradId = useId();

  const activeRegime = controlledRegime ?? localRegime ?? result.recommendedRegime;
  const mode: SeriesMode = showGross
    ? 'gross'
    : activeRegime === 'old'
      ? 'takehome-old'
      : 'takehome-new';

  const handleModeClick = (next: SeriesMode) => {
    if (next === 'gross') {
      setShowGross(true);
      return;
    }
    setShowGross(false);
    const r: TaxRegime = next === 'takehome-old' ? 'old' : 'new';
    if (onRegimeChange) onRegimeChange(r);
    else setLocalRegime(r);
  };

  const { months } = result;
  const seriesValues = months.map((m) =>
    mode === 'gross'
      ? m.totalGross
      : mode === 'takehome-old'
        ? m.netInHandOld
        : m.netInHandNew
  );

  const svgW = 720;
  const svgH = 240;
  const padL = 54;
  const padR = 16;
  const padT = 18;
  const padB = 30;
  const plotW = svgW - padL - padR;
  const plotH = svgH - padT - padB;

  const rawMax = Math.max(1, ...seriesValues);
  const rawMin = Math.min(...seriesValues);
  const chartMin = Math.max(0, Math.floor((rawMin * 0.85) / 10000) * 10000);
  const chartMax = Math.ceil((rawMax * 1.1) / 10000) * 10000 || 10000;
  const range = Math.max(1, chartMax - chartMin);

  const points = seriesValues.map((v, i) => ({
    x: padL + (i / 11) * plotW,
    y: padT + (1 - (v - chartMin) / range) * plotH,
    v,
  }));

  const linePath = buildSmoothPath(points);
  const areaPath = `${linePath} L ${points[points.length - 1].x.toFixed(2)} ${(padT + plotH).toFixed(2)} L ${points[0].x.toFixed(2)} ${(padT + plotH).toFixed(2)} Z`;

  const gridTicks = 4;
  const yTicks = Array.from({ length: gridTicks + 1 }, (_, i) => {
    const frac = i / gridTicks;
    const val = chartMin + frac * range;
    const y = padT + (1 - frac) * plotH;
    return { val, y };
  });

  const activeColor =
    mode === 'gross'
      ? 'var(--accent-violet)'
      : mode === 'takehome-old'
        ? 'var(--color-pos)'
        : 'var(--accent-primary)';

  const activeMonth = hoverIdx !== null ? months[hoverIdx] : null;
  const activePoint = hoverIdx !== null ? points[hoverIdx] : null;

  return (
    <div className="ui-card flex h-full flex-col p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-ink">Monthly cashflow (Apr–Mar)</h2>
          <p className="text-[0.8125rem] text-ink-muted">
            Hover any month to inspect gross, PT, TDS, and net pay
          </p>
        </div>

        <div
          role="group"
          aria-label="Chart series"
          className="inline-flex rounded-[10px] bg-subtle p-0.5 text-[0.8125rem]"
        >
          {(
            [
              { id: 'takehome-new', label: 'New net' },
              { id: 'takehome-old', label: 'Old net' },
              { id: 'gross', label: 'Gross' },
            ] as { id: SeriesMode; label: string }[]
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              aria-pressed={mode === opt.id}
              onClick={() => handleModeClick(opt.id)}
              className={`rounded-md px-2.5 py-1 font-medium transition ${
                mode === opt.id ? 'seg-active' : 'text-ink-muted hover:text-ink'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <div className="relative w-full">
        <svg
          viewBox={`0 0 ${svgW} ${svgH}`}
          className="h-auto w-full select-none"
          role="img"
          aria-label={`Monthly ${mode} chart from April to March`}
          onMouseLeave={() => setHoverIdx(null)}
        >
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={activeColor} stopOpacity="0.28" />
              <stop offset="100%" stopColor={activeColor} stopOpacity="0.01" />
            </linearGradient>
          </defs>

          {yTicks.map((t) => (
            <g key={t.val}>
              <line
                x1={padL}
                y1={t.y}
                x2={svgW - padR}
                y2={t.y}
                stroke="var(--border-line)"
                strokeDasharray="4 4"
                strokeWidth="1"
              />
              <text
                x={padL - 8}
                y={t.y + 4}
                textAnchor="end"
                fontSize="12" fontWeight="500"
                fill="var(--text-muted)"
                className="tabular-nums"
              >
                {formatCompactINR(t.val)}
              </text>
            </g>
          ))}

          <path d={areaPath} fill={`url(#${gradId})`} />
          <path
            d={linePath}
            fill="none"
            stroke={activeColor}
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {activePoint && (
            <line
              x1={activePoint.x}
              y1={padT}
              x2={activePoint.x}
              y2={padT + plotH}
              stroke={activeColor}
              strokeOpacity="0.35"
              strokeDasharray="3 3"
              strokeWidth="1.5"
            />
          )}

          {points.map((p, i) => {
            const isHovered = hoverIdx === i;
            const hasPt = months[i].professionalTax > 0;
            return (
              <g key={months[i].monthLabel}>
                <circle
                  cx={p.x}
                  cy={p.y}
                  r={isHovered ? 5.5 : hasPt ? 3.8 : 2.5}
                  fill={isHovered ? activeColor : hasPt ? 'var(--accent-peach)' : 'var(--bg-surface)'}
                  stroke={hasPt && !isHovered ? 'var(--color-warn)' : activeColor}
                  strokeWidth={isHovered ? 2.5 : 2}
                />
                <text
                  x={p.x}
                  y={svgH - 8}
                  textAnchor="middle"
                  fontSize="12"
                  fontWeight={isHovered ? '600' : '500'}
                  fill={isHovered ? 'var(--text-ink)' : 'var(--text-muted)'}
                >
                  {months[i].monthLabel}
                </text>
                <rect
                  x={p.x - plotW / 24}
                  y={padT}
                  width={plotW / 12}
                  height={plotH + 22}
                  fill="transparent"
                  className="cursor-pointer"
                  tabIndex={0}
                  role="button"
                  aria-label={`${months[i].monthFullName}: gross ${formatINR(months[i].totalGross)}, net ${formatINR(
                    mode === 'takehome-old' ? months[i].netInHandOld : months[i].netInHandNew
                  )}${hasPt ? `, Tamil Nadu PT ${formatINR(months[i].professionalTax)}` : ''}`}
                  onMouseEnter={() => setHoverIdx(i)}
                  onFocus={() => setHoverIdx(i)}
                  onBlur={() => setHoverIdx(null)}
                />
              </g>
            );
          })}
        </svg>

        {activeMonth && activePoint && (
          <div
            className="pointer-events-none absolute top-2 z-10 w-48 rounded-[10px] border border-line bg-surface p-2.5 text-[0.8125rem] shadow-lg"
            style={{
              left: `clamp(8px, ${(activePoint.x / svgW) * 100 - 12}%, calc(100% - 200px))`,
            }}
          >
            <p className="font-semibold text-ink">{activeMonth.monthFullName}</p>
            <div className="mt-1 space-y-0.5 text-xs">
              <div className="flex justify-between text-ink-secondary">
                <span>Gross</span>
                <span className="tabular-nums font-medium">{formatINR(activeMonth.totalGross)}</span>
              </div>
              <div className="flex justify-between text-ink-secondary">
                <span>PF</span>
                <span className="tabular-nums">{formatINR(activeMonth.employeePf)}</span>
              </div>
              {activeMonth.professionalTax > 0 && (
                <div className="flex justify-between text-warning">
                  <span>TN PT</span>
                  <span className="tabular-nums font-semibold">
                    {formatINR(activeMonth.professionalTax)}
                  </span>
                </div>
              )}
              <div className="flex justify-between text-danger">
                <span>TDS ({mode === 'takehome-old' ? 'old' : 'new'})</span>
                <span className="tabular-nums">
                  {formatINR(
                    mode === 'takehome-old'
                      ? activeMonth.estimatedTdsOld
                      : activeMonth.estimatedTdsNew
                  )}
                </span>
              </div>
              <div className="mt-1 flex justify-between border-t border-line pt-1 font-semibold text-positive">
                <span>Net pay</span>
                <span className="tabular-nums">
                  {formatINR(
                    mode === 'takehome-old'
                      ? activeMonth.netInHandOld
                      : activeMonth.netInHandNew
                  )}
                </span>
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-4 text-xs text-ink-muted">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: activeColor }} />
          {mode === 'gross'
            ? 'Gross earnings'
            : mode === 'takehome-old'
              ? 'Old regime net take-home'
              : 'New regime net take-home'}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full border border-warning bg-warning" />
          Tamil Nadu PT deduction month
        </span>
      </div>
    </div>
  );
};

/* ---------------- Rupee Split Donut Chart ---------------- */

interface RupeeSplitDonutProps {
  result: AnnualCalculationResult;
  regime?: TaxRegime;
  onRegimeChange?: (regime: TaxRegime) => void;
}

export const RupeeSplitDonut: React.FC<RupeeSplitDonutProps> = ({
  result,
  regime: controlledRegime,
  onRegimeChange,
}) => {
  const [localRegime, setLocalRegime] = useState<TaxRegime | null>(null);
  const regime = controlledRegime ?? localRegime ?? result.recommendedRegime;
  const setRegime = (r: TaxRegime) => {
    if (onRegimeChange) onRegimeChange(r);
    else setLocalRegime(r);
  };
  const { totals, newRegime, oldRegime } = result;

  const tax = regime === 'new' ? newRegime.totalTax : oldRegime.totalTax;
  const net = regime === 'new' ? totals.totalNetInHandNew : totals.totalNetInHandOld;
  const gross = Math.max(1, totals.totalGross);

  const slices = [
    { name: 'Take-home', val: Math.max(0, net), color: 'var(--donut-neutral)' },
    { name: 'Income tax', val: Math.max(0, tax), color: 'var(--accent-peach)' },
    { name: 'Employee PF', val: Math.max(0, totals.totalEmployeePf), color: 'var(--accent-primary)' },
    { name: 'TN prof. tax', val: Math.max(0, totals.totalProfessionalTax), color: 'var(--donut-copper)' },
  ];

  const radius = 56;
  const circumference = 2 * Math.PI * radius;
  let cumulative = 0;

  const summaryAria = slices
    .map((s) => `${s.name} ${formatPercent((s.val / gross) * 100)}`)
    .join(', ');

  return (
    <div className="ui-card flex h-full flex-col p-5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="text-base font-semibold text-ink">Rupee split</h2>
        <div role="group" aria-label="Donut regime" className="inline-flex rounded-[10px] bg-subtle p-0.5 text-xs">
          {(['new', 'old'] as TaxRegime[]).map((r) => (
            <button
              key={r}
              type="button"
              aria-pressed={regime === r}
              onClick={() => setRegime(r)}
              className={`rounded-md px-2.5 py-0.5 font-medium transition ${
                regime === r ? 'bg-surface text-ink' : 'text-ink-muted hover:text-ink'
              }`}
            >
              {r === 'new' ? 'New' : 'Old'}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-1 flex-col items-center justify-center gap-5">
        <div className="relative h-44 w-44 shrink-0" role="img" aria-label={`${regime} regime split: ${summaryAria}`}>
          <svg viewBox="0 0 140 140" className="h-full w-full -rotate-90">
            <circle
              cx="70"
              cy="70"
              r={radius}
              fill="none"
              stroke="var(--bg-subtle)"
              strokeWidth="12"
            />
            {slices.map((s) => {
              const frac = s.val / gross;
              if (frac <= 0) return null;
              const dash = Math.max(0, frac * circumference - 3);
              const offset = -cumulative * circumference;
              cumulative += frac;
              return (
                <circle
                  key={s.name}
                  cx="70"
                  cy="70"
                  r={radius}
                  fill="none"
                  stroke={s.color}
                  strokeWidth="12"
                  strokeLinecap="round"
                  strokeDasharray={`${dash.toFixed(2)} ${(circumference - dash).toFixed(2)}`}
                  strokeDashoffset={offset.toFixed(2)}
                />
              );
            })}
          </svg>
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="tabular-nums text-xl font-bold tracking-[-0.02em] text-ink">
              {formatPercent((net / gross) * 100)}
            </span>
            <span className="text-xs font-medium text-ink-muted">Take-home</span>
          </div>
        </div>

        <ul className="grid w-full grid-cols-2 gap-x-4 gap-y-2.5 text-xs">
          {slices.map((s) => (
            <li key={s.name} className="flex items-center justify-between gap-2">
              <span className="inline-flex min-w-0 items-center gap-1.5 text-ink-secondary">
                <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: s.color }} />
                <span className="truncate">{s.name}</span>
              </span>
              <span className="tabular-nums shrink-0 font-semibold text-ink">
                {formatCompactINR(s.val)}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
};

/* ---------------- Deduction Caps Progress Bars ---------------- */

interface DeductionCapsCardProps {
  profile: TaxProfile;
  result: AnnualCalculationResult;
  onJumpToDeductions?: () => void;
}

export const DeductionCapsCard: React.FC<DeductionCapsCardProps> = ({
  profile,
  result,
  onJumpToDeductions,
}) => {
  const d = profile.deductions;
  const pfIncluded = d.includeEmployeePfIn80C ? result.totals.totalEmployeePf : 0;
  const raw80C = d.section80C + pfIncluded;
  const self80DCap = d.section80DSelfSenior ? 50000 : 25000;
  const parents80DCap = d.section80DParentsSenior ? 50000 : 25000;
  const total80DCap = self80DCap + parents80DCap;
  const used80D =
    Math.min(d.section80DSelf, self80DCap) + Math.min(d.section80DParents, parents80DCap);

  const items = [
    {
      label: 'Section 80C',
      used: Math.min(raw80C, SECTION_80C_CAP),
      cap: SECTION_80C_CAP,
      color: 'var(--accent-primary)',
    },
    {
      label: 'NPS 80CCD(1B)',
      used: Math.min(d.section80CCD1B, SECTION_80CCD1B_CAP),
      cap: SECTION_80CCD1B_CAP,
      color: 'var(--accent-peach)',
    },
    {
      label: 'Health 80D',
      used: used80D,
      cap: total80DCap,
      color: 'var(--color-pos)',
    },
    {
      label: 'Home loan 24(b)',
      used: Math.min(d.homeLoanInterest24b, SECTION_24B_CAP),
      cap: SECTION_24B_CAP,
      color: 'var(--cap-home-loan)',
    },
  ];

  return (
    <div className="ui-card flex h-full flex-col p-5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="text-base font-semibold text-ink">Old regime deduction caps</h2>
        {onJumpToDeductions && (
          <button
            type="button"
            onClick={onJumpToDeductions}
            className="text-[0.8125rem] font-medium text-accent hover:underline"
          >
            Edit deductions
          </button>
        )}
      </div>

      <div className="flex flex-1 flex-col justify-center space-y-3.5">
        {items.map((item) => {
          const pct = Math.min(100, (item.used / item.cap) * 100);
          return (
            <div key={item.label}>
              <div className="mb-1 flex items-baseline justify-between gap-2 text-sm">
                <span className="font-medium text-ink-secondary">{item.label}</span>
                <span className="tabular-nums text-[0.8125rem] text-ink-muted">
                  <strong className="font-semibold text-ink">{formatINR(item.used)}</strong> /{' '}
                  {formatINR(item.cap)}
                </span>
              </div>
              <div
                role="progressbar"
                aria-label={`${item.label} used`}
                aria-valuenow={item.used}
                aria-valuemin={0}
                aria-valuemax={item.cap}
                className="h-2 w-full overflow-hidden rounded-full bg-subtle"
              >
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{ width: `${pct}%`, backgroundColor: item.color }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

/* ---------------- 12-Month Calendar Pill Strip ---------------- */

interface MonthEventStripProps {
  result: AnnualCalculationResult;
  onSelectMonth?: () => void;
}

export const MonthEventStrip: React.FC<MonthEventStripProps> = ({ result, onSelectMonth }) => {
  return (
    <div className="ui-card p-5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="text-base font-semibold text-ink">FY calendar</h2>
        {onSelectMonth && (
          <button
            type="button"
            onClick={onSelectMonth}
            className="text-[0.8125rem] font-medium text-accent hover:underline"
          >
            Full table
          </button>
        )}
      </div>

      <div className="grid grid-cols-6 gap-2">
        {result.months.map((m) => {
          const hasPt = m.professionalTax > 0;
          const hasBonus = m.bonusGross > 0 || m.stipGross > 0;
          const hasLeave = m.leaveEncashmentGross > 0;
          const hasLop = m.lopDeduction > 0;
          const hasRevision = Boolean(m.salaryRevisionApplied);

          const borderClass = hasPt
            ? 'border-warning-line bg-warning-soft text-warning'
            : hasRevision
              ? 'border-accent-2/40 bg-accent-2/15 text-accent-2'
              : hasBonus
                ? 'border-accent/40 bg-accent-soft text-accent'
                : hasLeave
                  ? 'border-positive/40 bg-positive-soft text-positive'
                  : hasLop
                    ? 'border-danger/40 bg-danger-soft text-danger'
                    : 'border-line bg-subtle text-ink-secondary';

          const labelText =
            m.events.length > 0
              ? `${m.monthFullName}: ${m.events.join(', ')}`
              : `${m.monthFullName}: Regular payroll`;

          return (
            <button
              key={m.monthIndex}
              type="button"
              onClick={onSelectMonth}
              aria-label={labelText}
              title={labelText}
              className={`flex flex-col items-center justify-center rounded-[10px] border py-2 text-xs font-semibold transition hover:opacity-85 ${borderClass}`}
            >
              <span>{m.monthLabel}</span>
              <div className="mt-1 flex gap-1">
                {hasPt && <span className="h-1.5 w-1.5 rounded-full bg-warning" />}
                {hasRevision && <span className="h-1.5 w-1.5 rounded-full bg-accent-2" />}
                {hasBonus && <span className="h-1.5 w-1.5 rounded-full bg-accent" />}
                {hasLeave && <span className="h-1.5 w-1.5 rounded-full bg-positive" />}
                {hasLop && <span className="h-1.5 w-1.5 rounded-full bg-danger" />}
                {!hasPt && !hasRevision && !hasBonus && !hasLeave && !hasLop && (
                  <span className="h-1.5 w-1.5 rounded-full bg-transparent" />
                )}
              </div>
            </button>
          );
        })}
      </div>

      <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-xs text-ink-muted">
        <span className="inline-flex items-center gap-1">
          <span className="h-2 w-2 rounded-full bg-warning" /> TN PT
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="h-2 w-2 rounded-full bg-accent-2" /> Hike
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="h-2 w-2 rounded-full bg-accent" /> Bonus
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="h-2 w-2 rounded-full bg-positive" /> Leave
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="h-2 w-2 rounded-full bg-danger" /> Unpaid leave (LOP)
        </span>
      </div>
    </div>
  );
};
