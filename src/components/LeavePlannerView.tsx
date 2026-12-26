import { AlertTriangle, TrendingUp } from 'lucide-react';
import React, { useMemo } from 'react';
import {
  calculateLeaveEncashmentComparison,
  LATEST_INDIA_CPI_INFLATION,
  LeaveScenarioResult,
} from '../engine/leaveComparison';
import { sumSalaryComponents } from '../engine/monthlyPayroll';
import {
  FY_MONTH_FULL_NAMES,
  LeaveRateBasis,
  TaxProfile,
  TaxRegime,
} from '../engine/types';
import { formatINR, formatPercent } from '../utils/format';
import { NumberField } from './NumberField';

export interface LeavePlannerState {
  days: number;
  rateBasis: LeaveRateBasis;
  customDailyRate: number;
  payoutMonth: number;
  isRetirement: boolean;
  nextYearHikePercent: number;
  expectedReturnPercent: number;
  adjustForInflation: boolean;
  inflationPercent: number;
  includeCurrentExtrasNextYear: boolean;
  excludeExistingLeaves: boolean;
  regimeMode: 'auto' | TaxRegime;
}

interface LeavePlannerViewProps {
  profile: TaxProfile;
  state: LeavePlannerState;
  onStateChange: React.Dispatch<React.SetStateAction<LeavePlannerState>>;
}

export const LeavePlannerView: React.FC<LeavePlannerViewProps> = ({
  profile,
  state,
  onStateChange,
}) => {
  const {
    days,
    rateBasis,
    customDailyRate,
    payoutMonth,
    isRetirement,
    nextYearHikePercent,
    expectedReturnPercent,
    adjustForInflation,
    inflationPercent,
    includeCurrentExtrasNextYear,
    excludeExistingLeaves,
    regimeMode,
  } = state;

  const setField = <K extends keyof LeavePlannerState>(key: K, val: LeavePlannerState[K]) =>
    onStateChange((prev) => ({ ...prev, [key]: val }));

  const setDays = (v: number) => setField('days', v);
  const setRateBasis = (v: LeaveRateBasis) => setField('rateBasis', v);
  const setCustomDailyRate = (v: number) => setField('customDailyRate', v);
  const setPayoutMonth = (v: number) => setField('payoutMonth', v);
  const setIsRetirement = (v: boolean) => setField('isRetirement', v);
  const setNextYearHikePercent = (v: number) => setField('nextYearHikePercent', v);
  const setExpectedReturnPercent = (v: number) => setField('expectedReturnPercent', v);
  const setAdjustForInflation = (v: boolean) => setField('adjustForInflation', v);
  const setInflationPercent = (v: number) => setField('inflationPercent', v);
  const setIncludeCurrentExtrasNextYear = (v: boolean) =>
    setField('includeCurrentExtrasNextYear', v);
  const setExcludeExistingLeaves = (v: boolean) => setField('excludeExistingLeaves', v);
  const setRegimeMode = (v: 'auto' | TaxRegime) => setField('regimeMode', v);

  const comparison = useMemo(
    () =>
      calculateLeaveEncashmentComparison(profile, {
        days,
        rateBasis,
        customDailyRate,
        payoutMonth,
        isRetirement,
        nextYearHikePercent,
        expectedReturnPercent,
        adjustForInflation,
        inflationPercent,
        includeCurrentExtrasNextYear,
        excludeExistingLeavesFromBaseline: excludeExistingLeaves,
        regimeMode,
      }),
    [
      profile,
      days,
      rateBasis,
      customDailyRate,
      payoutMonth,
      isRetirement,
      nextYearHikePercent,
      expectedReturnPercent,
      adjustForInflation,
      inflationPercent,
      includeCurrentExtrasNextYear,
      excludeExistingLeaves,
      regimeMode,
    ]
  );

  const {
    thisYear,
    nextYear,
    adjustedProfitNextYear,
    netProfitNextYear,
    primaryProfitNextYear,
    recommended,
  } = comparison;
  const hasReturnAdjustment = expectedReturnPercent > 0;
  const primaryDiff = primaryProfitNextYear;
  const primaryLabel =
    adjustForInflation && hasReturnAdjustment
      ? `Real profit / loss (today's ₹, incl. return)`
      : adjustForInflation
        ? `Real profit / loss (after ${inflationPercent}% inflation)`
        : hasReturnAdjustment
          ? 'Net profit / loss (incl. return)'
          : 'Net profit / loss (Next − Now)';

  const marchGross = sumSalaryComponents(comparison.marchSalary);
  const nextAprilGross = sumSalaryComponents(comparison.nextYearSalary);

  const renderScenarioCard = (title: string, subtitle: string, s: LeaveScenarioResult, isWinner: boolean) => (
    <div
      className={`rounded-2xl border p-4 ${
        isWinner
          ? 'border-positive/50 bg-positive-soft/35'
          : 'border-line bg-canvas/50'
      }`}
    >
      <div className="mb-3 flex items-start justify-between gap-2">
        <div>
          <h3 className="text-[0.9375rem] font-semibold text-ink">{title}</h3>
          <p className="text-xs text-ink-muted">
            {subtitle} · {s.regimeUsed === 'new' ? 'New' : 'Old'} regime
          </p>
        </div>
        {isWinner && (
          <span className="rounded-md bg-positive-soft px-2.5 py-0.5 text-xs font-semibold text-positive">
            Higher net
          </span>
        )}
      </div>

      <dl className="divide-y divide-line text-sm">
        <div className="flex justify-between gap-2 py-1.5">
          <dt className="text-ink-secondary">Daily leave rate</dt>
          <dd className="tabular-nums font-medium text-ink">{formatINR(s.dailyRate)} / day</dd>
        </div>
        <div className="flex justify-between gap-2 py-1.5">
          <dt className="text-ink-secondary">Gross encashment ({days}d)</dt>
          <dd className="tabular-nums font-semibold text-ink">{formatINR(s.grossAmount)}</dd>
        </div>
        <div className="flex justify-between gap-2 py-1.5">
          <dt className="text-ink-secondary">Extra income tax</dt>
          <dd className="tabular-nums font-medium text-danger">
            {s.extraIncomeTax > 0 ? `−${formatINR(s.extraIncomeTax)}` : formatINR(0)}
          </dd>
        </div>
        {s.extraPt > 0 && (
          <div className="flex justify-between gap-2 py-1.5">
            <dt className="text-ink-secondary">Extra TN PT</dt>
            <dd className="tabular-nums font-medium text-warning">−{formatINR(s.extraPt)}</dd>
          </div>
        )}
        <div className="flex justify-between gap-2 py-1.5 text-[0.8125rem]">
          <dt className="text-ink-muted">Effective tax on leave cash</dt>
          <dd className="tabular-nums font-medium text-ink-secondary">
            {formatPercent(s.effectiveTaxPercent)}
          </dd>
        </div>
        <div className="flex justify-between gap-2 py-1.5 text-[0.8125rem]">
          <dt className="text-ink-muted">Annual taxable income</dt>
          <dd className="tabular-nums text-ink-secondary">
            {formatINR(s.taxableIncomeBefore)} → {formatINR(s.taxableIncomeAfter)}
          </dd>
        </div>
        <div className="flex justify-between gap-2 pt-2.5 text-base font-semibold">
          <dt className="text-ink">Net cash in hand</dt>
          <dd className="tabular-nums text-positive">{formatINR(s.netCashInHand)}</dd>
        </div>
      </dl>

      {s.crossed87ACliff && (
        <div className="mt-3 flex items-start gap-2 rounded-[10px] border border-warning-line bg-warning-soft/70 px-3 py-2 text-xs text-warning">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>
            This leave encashment pushes taxable income past the Section 87A rebate limit (
            {s.regimeUsed === 'new' ? '₹12L' : '₹5L'}), increasing tax sharply.
          </span>
        </div>
      )}
    </div>
  );

  return (
    <div className="space-y-5">
      {/* Verdict banner */}
      <div className="ui-card p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <TrendingUp className="h-4 w-4 text-accent" aria-hidden="true" />
              <h2 className="text-[16px] font-semibold text-ink">
                Leave encashment planner: Now vs. Next year
              </h2>
            </div>
            <p className="text-[0.8125rem] text-ink-muted">
              Compares exact marginal tax on encashing leaves this year against saving them for next year after your April hike.
            </p>
          </div>

          <div
            role="group"
            aria-label="Tax regime for comparison"
            className="inline-flex rounded-[10px] border border-line bg-subtle p-0.5 text-[0.8125rem]"
          >
            {(
              [
                { id: 'auto', label: 'Lower tax (auto)' },
                { id: 'new', label: 'New regime' },
                { id: 'old', label: 'Old regime' },
              ] as { id: 'auto' | TaxRegime; label: string }[]
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                aria-pressed={regimeMode === opt.id}
                onClick={() => setRegimeMode(opt.id)}
                className={`rounded-md px-2.5 py-1 font-medium transition ${
                  regimeMode === opt.id
                    ? 'bg-surface text-ink shadow-xs'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 border-t border-line pt-4 sm:grid-cols-3">
          <div className="rounded-[10px] border border-line bg-canvas/60 px-4 py-3">
            <p className="text-xs font-medium text-ink-muted">Recommendation</p>
            <p className="mt-0.5 text-[18px] font-semibold text-ink">
              {recommended === 'later'
                ? 'Save for next year'
                : recommended === 'now'
                  ? 'Encash this year'
                  : 'Break-even'}
            </p>
            <p className="mt-1 text-xs text-ink-muted">
              {thisYear.crossed87ACliff && recommended === 'later'
                ? 'Encashing now triggers the Sec 87A rebate cliff.'
                : recommended === 'later'
                  ? `Next year's ${nextYearHikePercent}% hike outweighs extra tax${adjustForInflation ? ` and ${inflationPercent}% inflation` : ''}.`
                  : recommended === 'now'
                    ? adjustForInflation
                      ? `Higher return or ${inflationPercent}% inflation favors taking cash today.`
                      : 'Taking cash now yields higher net value after tax and return.'
                    : 'Both timing options produce the same net outcome.'}
            </p>
          </div>
          <div className="rounded-[10px] border border-line bg-canvas/60 px-4 py-3">
            <p className="text-xs font-medium text-ink-muted">{primaryLabel}</p>
            <p
              className={`tabular-nums mt-0.5 text-[20px] font-semibold ${
                primaryDiff > 0
                  ? 'text-positive'
                  : primaryDiff < 0
                    ? 'text-danger'
                    : 'text-ink'
              }`}
            >
              {primaryDiff === 0
                ? '₹0'
                : `${primaryDiff > 0 ? '+' : '−'}${formatINR(Math.abs(primaryDiff))}`}
            </p>
          </div>
          <div className="rounded-[10px] border border-line bg-canvas/60 px-4 py-3">
            <p className="text-xs font-medium text-ink-muted">Extra gross from April hike</p>
            <p className="tabular-nums mt-0.5 text-[20px] font-semibold text-accent">
              {comparison.extraGrossFromHike >= 0 ? '+' : '−'}
              {formatINR(Math.abs(comparison.extraGrossFromHike))}
            </p>
          </div>
        </div>
      </div>

      {/* Inputs card */}
      <div className="ui-card space-y-4 p-5">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <NumberField
            label="Leave days to compare"
            prefix=""
            step={1}
            min={0}
            max={365}
            value={days}
            onChange={(v) => setDays(Math.max(0, v))}
          />
          <NumberField
            label="Expected April hike %"
            prefix=""
            suffix="%"
            step={1}
            min={0}
            max={200}
            hint={`${formatINR(marchGross)} → ${formatINR(nextAprilGross)}`}
            value={nextYearHikePercent}
            onChange={(v) => setNextYearHikePercent(Math.max(0, v))}
          />
          <label className="block">
            <span className="mb-1 block text-[0.8125rem] font-medium text-ink-secondary">
              This year payout month
            </span>
            <select
              value={payoutMonth}
              onChange={(e) => setPayoutMonth(Number(e.target.value))}
              className="w-full rounded-[10px] border border-line-strong bg-surface px-3 py-2 text-base text-ink sm:text-sm"
            >
              {FY_MONTH_FULL_NAMES.map((m, idx) => (
                <option key={m} value={idx}>
                  {m}
                </option>
              ))}
            </select>
          </label>
          <NumberField
            label="If taken now: 1-yr return %"
            prefix=""
            suffix="%"
            step={0.5}
            min={0}
            max={30}
            hint="Optional (0% = tax only)"
            value={expectedReturnPercent}
            onChange={(v) => setExpectedReturnPercent(Math.max(0, v))}
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <span className="mb-1 block text-[0.8125rem] font-medium text-ink-secondary">
              Daily leave rate basis
            </span>
            <div
              role="group"
              aria-label="Daily leave rate basis"
              className="grid grid-cols-2 gap-1.5 sm:grid-cols-4"
            >
              {(
                [
                  { id: 'basic30', label: 'Basic/30' },
                  { id: 'basic26', label: 'Basic/26' },
                  { id: 'gross30', label: 'Gross/30' },
                  { id: 'custom', label: 'Custom' },
                ] as { id: LeaveRateBasis; label: string }[]
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={rateBasis === opt.id}
                  onClick={() => setRateBasis(opt.id)}
                  className={`rounded-[10px] border px-2 py-2 text-[0.8125rem] font-medium transition ${
                    rateBasis === opt.id
                      ? 'border-accent bg-accent-soft text-accent'
                      : 'border-line bg-surface text-ink-secondary hover:border-line-strong'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {rateBasis === 'custom' && (
            <NumberField
              label="Current daily rate"
              value={customDailyRate}
              step={100}
              hint={`Next yr: ${formatINR(nextYear.dailyRate)}`}
              onChange={(v) => setCustomDailyRate(Math.max(0, v))}
            />
          )}
        </div>

        <div className="space-y-3 rounded-[10px] border border-line bg-canvas/50 p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="flex cursor-pointer items-center gap-2 text-sm font-medium text-ink">
              <input
                type="checkbox"
                checked={adjustForInflation}
                onChange={(e) => setAdjustForInflation(e.target.checked)}
                className="h-4 w-4 accent-accent"
              />
              Adjust for India CPI inflation ({inflationPercent}%{inflationPercent === LATEST_INDIA_CPI_INFLATION.combinedPercent ? ` · ${LATEST_INDIA_CPI_INFLATION.period}` : inflationPercent === LATEST_INDIA_CPI_INFLATION.urbanPercent ? ` · Urban ${LATEST_INDIA_CPI_INFLATION.period}` : ' · custom'})
            </label>
            <span className="text-xs text-ink-muted">
              {LATEST_INDIA_CPI_INFLATION.source} · Urban {LATEST_INDIA_CPI_INFLATION.urbanPercent}%
            </span>
          </div>

          {adjustForInflation && (
            <div className="flex flex-wrap items-end gap-3 border-t border-line pt-3">
              <div className="w-40">
                <NumberField
                  label="Inflation rate"
                  prefix=""
                  suffix="%"
                  step={0.1}
                  min={0}
                  max={30}
                  value={inflationPercent}
                  onChange={(v) => setInflationPercent(Math.max(0, v))}
                />
              </div>
              <div className="flex flex-wrap gap-1.5 pb-1">
                <button
                  type="button"
                  onClick={() => setInflationPercent(LATEST_INDIA_CPI_INFLATION.combinedPercent)}
                  className={`rounded-md border px-2.5 py-1 text-xs font-medium transition ${
                    inflationPercent === LATEST_INDIA_CPI_INFLATION.combinedPercent
                      ? 'border-accent bg-accent-soft text-accent'
                      : 'border-line bg-surface text-ink-secondary hover:border-line-strong'
                  }`}
                >
                  Combined ({LATEST_INDIA_CPI_INFLATION.combinedPercent}%)
                </button>
                <button
                  type="button"
                  onClick={() => setInflationPercent(LATEST_INDIA_CPI_INFLATION.urbanPercent)}
                  className={`rounded-md border px-2.5 py-1 text-xs font-medium transition ${
                    inflationPercent === LATEST_INDIA_CPI_INFLATION.urbanPercent
                      ? 'border-accent bg-accent-soft text-accent'
                      : 'border-line bg-surface text-ink-secondary hover:border-line-strong'
                  }`}
                >
                  Urban ({LATEST_INDIA_CPI_INFLATION.urbanPercent}%)
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="flex flex-wrap gap-x-5 gap-y-2 border-t border-line pt-3 text-[0.8125rem] text-ink-secondary">
          <label className="flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={includeCurrentExtrasNextYear}
              onChange={(e) => setIncludeCurrentExtrasNextYear(e.target.checked)}
              className="h-3.5 w-3.5 accent-accent"
            />
            Keep current bonuses, STIP &amp; benefits in next year estimate
          </label>
          <label className="flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={isRetirement}
              onChange={(e) => setIsRetirement(e.target.checked)}
              className="h-3.5 w-3.5 accent-accent"
            />
            Retirement payout (Sec 10(10AA) exemption)
          </label>
          {profile.leaveEncashments.length > 0 && (
            <label className="flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={excludeExistingLeaves}
                onChange={(e) => setExcludeExistingLeaves(e.target.checked)}
                className="h-3.5 w-3.5 accent-accent"
              />
              Replace existing Extras leave entry (avoid double-counting)
            </label>
          )}
        </div>
      </div>

      {/* Side-by-side scenario cards */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        {renderScenarioCard(
          `Encash this year (${profile.financialYear})`,
          `Paid in ${FY_MONTH_FULL_NAMES[payoutMonth]}`,
          thisYear,
          recommended === 'now'
        )}
        {renderScenarioCard(
          'Save & encash next year',
          `After +${nextYearHikePercent}% April hike`,
          nextYear,
          recommended === 'later'
        )}
      </div>

      {/* Profit & Loss table */}
      <div className="ui-card p-5">
        <h3 className="mb-3 text-[0.9375rem] font-semibold text-ink">
          Profit &amp; loss breakdown (Next year vs. This year)
        </h3>
        <div role="region" aria-label="Leave encashment profit and loss" tabIndex={0} className="overflow-x-auto">
          <table className="w-full min-w-[520px] text-left text-sm">
            <thead>
              <tr className="border-b border-line text-[0.8125rem] font-semibold text-ink-muted">
                <th scope="col" className="py-2 pr-4 font-medium">
                  Metric
                </th>
                <th scope="col" className="px-3 py-2 text-right font-medium">
                  This year
                </th>
                <th scope="col" className="px-3 py-2 text-right font-medium">
                  Next year
                </th>
                <th scope="col" className="py-2 pl-3 text-right font-medium">
                  Difference (Next − Now)
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              <tr>
                <td className="py-2 pr-4 text-ink-secondary">Daily leave rate</td>
                <td className="tabular-nums px-3 py-2 text-right text-ink">
                  {formatINR(thisYear.dailyRate)}
                </td>
                <td className="tabular-nums px-3 py-2 text-right text-ink">
                  {formatINR(nextYear.dailyRate)}
                </td>
                <td className="tabular-nums py-2 pl-3 text-right text-positive">
                  +{formatINR(nextYear.dailyRate - thisYear.dailyRate)}
                </td>
              </tr>
              <tr>
                <td className="py-2 pr-4 text-ink-secondary">Gross encashment</td>
                <td className="tabular-nums px-3 py-2 text-right font-medium text-ink">
                  {formatINR(thisYear.grossAmount)}
                </td>
                <td className="tabular-nums px-3 py-2 text-right font-medium text-ink">
                  {formatINR(nextYear.grossAmount)}
                </td>
                <td className="tabular-nums py-2 pl-3 text-right font-medium text-positive">
                  {comparison.extraGrossFromHike >= 0 ? '+' : '−'}
                  {formatINR(Math.abs(comparison.extraGrossFromHike))}
                </td>
              </tr>
              <tr>
                <td className="py-2 pr-4 text-ink-secondary">Extra tax + TN PT</td>
                <td className="tabular-nums px-3 py-2 text-right text-danger">
                  −{formatINR(thisYear.totalExtraTax)}
                </td>
                <td className="tabular-nums px-3 py-2 text-right text-danger">
                  −{formatINR(nextYear.totalExtraTax)}
                </td>
                <td
                  className={`tabular-nums py-2 pl-3 text-right font-medium ${
                    comparison.taxDifference > 0
                      ? 'text-danger'
                      : comparison.taxDifference < 0
                        ? 'text-positive'
                        : 'text-ink-muted'
                  }`}
                >
                  {comparison.taxDifference === 0
                    ? '₹0'
                    : `${comparison.taxDifference > 0 ? '+' : '−'}${formatINR(
                        Math.abs(comparison.taxDifference)
                      )}`}
                </td>
              </tr>
              <tr>
                <td className="py-2 pr-4 text-ink-secondary">Effective tax rate on leave</td>
                <td className="tabular-nums px-3 py-2 text-right text-ink-secondary">
                  {formatPercent(thisYear.effectiveTaxPercent)}
                </td>
                <td className="tabular-nums px-3 py-2 text-right text-ink-secondary">
                  {formatPercent(nextYear.effectiveTaxPercent)}
                </td>
                <td className="tabular-nums py-2 pl-3 text-right text-ink-secondary">
                  {(nextYear.effectiveTaxPercent - thisYear.effectiveTaxPercent >= 0 ? '+' : '')}
                  {(nextYear.effectiveTaxPercent - thisYear.effectiveTaxPercent).toFixed(1)}%
                </td>
              </tr>
              <tr className="border-t border-line-strong bg-subtle/60 font-semibold text-ink">
                <td className="py-2.5 pr-4">Net cash in hand</td>
                <td className="tabular-nums px-3 py-2.5 text-right">
                  {formatINR(thisYear.netCashInHand)}
                </td>
                <td className="tabular-nums px-3 py-2.5 text-right">
                  {formatINR(nextYear.netCashInHand)}
                </td>
                <td
                  className={`tabular-nums py-2.5 pl-3 text-right ${
                    netProfitNextYear > 0
                      ? 'text-positive'
                      : netProfitNextYear < 0
                        ? 'text-danger'
                        : 'text-ink-muted'
                  }`}
                >
                  {netProfitNextYear === 0
                    ? '₹0'
                    : `${netProfitNextYear > 0 ? '+' : '−'}${formatINR(
                        Math.abs(netProfitNextYear)
                      )}`}
                </td>
              </tr>
              {hasReturnAdjustment && !adjustForInflation && (
                <tr className="bg-canvas/70 text-[0.8125rem] font-medium text-ink-secondary">
                  <td className="py-2 pr-4">
                    Adjusted for {expectedReturnPercent}% 1-yr investment return
                  </td>
                  <td className="tabular-nums px-3 py-2 text-right">
                    {formatINR(comparison.thisYearFutureValue)}
                  </td>
                  <td className="tabular-nums px-3 py-2 text-right">
                    {formatINR(nextYear.netCashInHand)}
                  </td>
                  <td
                    className={`tabular-nums py-2 pl-3 text-right font-semibold ${
                      adjustedProfitNextYear > 0
                        ? 'text-positive'
                        : adjustedProfitNextYear < 0
                          ? 'text-danger'
                          : 'text-ink-muted'
                    }`}
                  >
                    {adjustedProfitNextYear === 0
                      ? '₹0'
                      : `${adjustedProfitNextYear > 0 ? '+' : '−'}${formatINR(
                          Math.abs(adjustedProfitNextYear)
                        )}`}
                  </td>
                </tr>
              )}
              {adjustForInflation && (
                <tr className="bg-accent-soft/40 text-[0.8125rem] font-medium text-ink">
                  <td className="py-2.5 pr-4">
                    Real value in today&apos;s ₹ ({inflationPercent}% inflation
                    {hasReturnAdjustment ? `, ${expectedReturnPercent}% return` : ''})
                  </td>
                  <td className="tabular-nums px-3 py-2.5 text-right">
                    {formatINR(comparison.thisYearComparisonValue)}
                  </td>
                  <td className="tabular-nums px-3 py-2.5 text-right">
                    {formatINR(comparison.nextYearComparisonValue)}
                  </td>
                  <td
                    className={`tabular-nums py-2.5 pl-3 text-right font-semibold ${
                      primaryProfitNextYear > 0
                        ? 'text-positive'
                        : primaryProfitNextYear < 0
                          ? 'text-danger'
                          : 'text-ink-muted'
                    }`}
                  >
                    {primaryProfitNextYear === 0
                      ? '₹0'
                      : `${primaryProfitNextYear > 0 ? '+' : '−'}${formatINR(
                          Math.abs(primaryProfitNextYear)
                        )}`}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <p className="mt-2.5 text-xs text-ink-muted">
          Next year projects FY 2026–27 slabs starting from your March effective salary plus the expected April hike %. Does not alter your saved salary plan.
        </p>
      </div>
    </div>
  );
};
