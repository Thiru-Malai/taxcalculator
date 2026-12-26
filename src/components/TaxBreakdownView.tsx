import React, { useEffect, useId, useMemo, useState } from 'react';
import {
  AnnualCalculationResult,
  FY_MONTH_FULL_NAMES,
  FY_MONTHS,
  RegimeTaxBreakdown,
  TaxRegime,
} from '../engine/types';
import { formatINR, formatPercent } from '../utils/format';

interface TaxBreakdownViewProps {
  result: AnnualCalculationResult;
  initialTab?: ViewTab;
  selectedRegime?: TaxRegime;
  onRegimeChange?: (regime: TaxRegime) => void;
  asOfMonth?: number | null;
  onAsOfMonthChange?: (month: number) => void;
  onEnterActualTds?: () => void;
}

type ViewTab = 'taxinfo' | 'comparison' | 'monthly' | 'visual';
const VIEW_TAB_ORDER: ViewTab[] = ['taxinfo', 'comparison', 'monthly', 'visual'];

function getDefaultAsOfMonth(result: AnnualCalculationResult): number {
  let latestActual = -1;
  for (const m of result.months) {
    if (m.tdsIsActual || m.supplementaryTax > 0) {
      latestActual = m.monthIndex;
    }
  }
  if (latestActual >= 0) return latestActual;
  // Convert calendar month (0 = Jan .. 11 = Dec) to FY month (0 = Apr .. 11 = Mar)
  return (new Date().getMonth() + 9) % 12;
}

export const TaxBreakdownView: React.FC<TaxBreakdownViewProps> = ({
  result,
  initialTab = 'comparison',
  selectedRegime: controlledRegime,
  onRegimeChange,
  asOfMonth: controlledAsOfMonth,
  onAsOfMonthChange,
  onEnterActualTds,
}) => {
  const [activeTab, setActiveTab] = useState<ViewTab>(initialTab);
  const [userSelectedRegime, setUserSelectedRegime] = useState<TaxRegime | null>(null);
  const baseId = useId();

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  const selectedRegime = controlledRegime ?? userSelectedRegime ?? result.recommendedRegime;
  const setRegime = (r: TaxRegime) => {
    if (onRegimeChange) onRegimeChange(r);
    else setUserSelectedRegime(r);
  };

  const tabs: { id: ViewTab; label: string }[] = [
    { id: 'taxinfo', label: 'Tax info' },
    { id: 'comparison', label: 'Breakdown' },
    { id: 'monthly', label: 'Apr–Mar payroll' },
    { id: 'visual', label: 'Rupee split' },
  ];

  const handleTabKeyDown = (e: React.KeyboardEvent, idx: number) => {
    let nextIdx: number | null = null;
    if (e.key === 'ArrowRight') nextIdx = (idx + 1) % VIEW_TAB_ORDER.length;
    else if (e.key === 'ArrowLeft')
      nextIdx = (idx - 1 + VIEW_TAB_ORDER.length) % VIEW_TAB_ORDER.length;
    else if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = VIEW_TAB_ORDER.length - 1;

    if (nextIdx !== null) {
      e.preventDefault();
      const nextTab = VIEW_TAB_ORDER[nextIdx];
      setActiveTab(nextTab);
      document.getElementById(`${baseId}-tab-${nextTab}`)?.focus();
    }
  };

  return (
    <div className="ui-card">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4">
        <div role="tablist" aria-label="Tax breakdown views" className="flex gap-2">
          {tabs.map((t, idx) => {
            const isSelected = activeTab === t.id;
            return (
              <button
                key={t.id}
                id={`${baseId}-tab-${t.id}`}
                type="button"
                role="tab"
                aria-selected={isSelected}
                aria-controls={`${baseId}-panel-${t.id}`}
                tabIndex={isSelected ? 0 : -1}
                onClick={() => setActiveTab(t.id)}
                onKeyDown={(e) => handleTabKeyDown(e, idx)}
                className={`relative px-2.5 py-3 text-[0.9375rem] font-medium transition ${
                  isSelected
                    ? 'text-accent after:absolute after:right-0 after:bottom-0 after:left-0 after:h-[2px] after:bg-accent'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>

        {(activeTab === 'monthly' || activeTab === 'taxinfo') && (
          <div
            role="group"
            aria-label="Tax regime view"
            className="my-2 inline-flex rounded-md border border-line bg-subtle p-0.5"
          >
            {(['new', 'old'] as TaxRegime[]).map((r) => (
              <button
                key={r}
                type="button"
                aria-pressed={selectedRegime === r}
                onClick={() => setRegime(r)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
                  selectedRegime === r ? 'seg-active' : 'text-ink-muted hover:text-ink'
                }`}
              >
                {r === 'new' ? 'New regime' : 'Old regime'}
              </button>
            ))}
          </div>
        )}
      </div>

      <div
        id={`${baseId}-panel-${activeTab}`}
        role="tabpanel"
        aria-labelledby={`${baseId}-tab-${activeTab}`}
        className="p-4 sm:p-5"
      >
        {activeTab === 'taxinfo' && (
          <TaxInfoTab
            result={result}
            regime={selectedRegime}
            asOfMonth={controlledAsOfMonth}
            onAsOfMonthChange={onAsOfMonthChange}
            onEnterActualTds={onEnterActualTds}
          />
        )}
        {activeTab === 'comparison' && <ComparisonTab result={result} />}
        {activeTab === 'monthly' && <MonthlyTableTab result={result} regime={selectedRegime} />}
        {activeTab === 'visual' && <VisualSplitTab result={result} />}
      </div>
    </div>
  );
};

const TaxInfoTab: React.FC<{
  result: AnnualCalculationResult;
  regime: TaxRegime;
  asOfMonth?: number | null;
  onAsOfMonthChange?: (month: number) => void;
  onEnterActualTds?: () => void;
}> = ({
  result,
  regime,
  asOfMonth: controlledAsOf,
  onAsOfMonthChange,
  onEnterActualTds,
}) => {
  const defaultAsOf = useMemo(() => getDefaultAsOfMonth(result), [result]);
  const [userAsOfMonth, setUserAsOfMonth] = useState<number | null>(null);
  const asOfMonth = controlledAsOf ?? userAsOfMonth ?? defaultAsOf;
  const setAsOf = (m: number) => {
    if (onAsOfMonthChange) onAsOfMonthChange(m);
    else setUserAsOfMonth(m);
  };

  const { months, totals } = result;
  const breakdown = regime === 'new' ? result.newRegime : result.oldRegime;
  const annualTax = breakdown.totalTax;
  const annualPt = totals.totalProfessionalTax;

  let paidSoFar = 0;
  let paidActualRegular = 0;
  let paidSupp = 0;
  let paidEstimated = 0;
  let ptPaidSoFar = 0;

  for (const m of months) {
    if (m.monthIndex <= asOfMonth) {
      const mTds = regime === 'new' ? m.estimatedTdsNew : m.estimatedTdsOld;
      const mRegular = Math.max(0, mTds - m.supplementaryTax);
      paidSoFar += mTds;
      paidSupp += m.supplementaryTax;
      if (m.tdsIsActual) {
        paidActualRegular += mRegular;
      } else {
        paidEstimated += mRegular;
      }
      ptPaidSoFar += m.professionalTax;
    }
  }

  const remainingMonthsCount = 11 - asOfMonth;
  const yetToPay = Math.max(0, annualTax - paidSoFar);
  const refundable = Math.max(0, paidSoFar - annualTax);
  const perRemainingMonth =
    remainingMonthsCount > 0 ? Math.round(yetToPay / remainingMonthsCount) : 0;
  const ptYetToPay = Math.max(0, annualPt - ptPaidSoFar);

  const paidPct =
    annualTax > 0 ? Math.min(100, (paidSoFar / annualTax) * 100) : paidSoFar > 0 ? 100 : 0;

  const paidPeriodLabel =
    asOfMonth === 0 ? 'Apr' : `Apr–${FY_MONTHS[asOfMonth]}`;
  const remainingPeriodLabel =
    remainingMonthsCount === 0
      ? 'Year complete'
      : remainingMonthsCount === 1
        ? 'Mar'
        : `${FY_MONTHS[asOfMonth + 1]}–Mar`;

  const totalAnnualTaxes = annualTax + annualPt;
  const totalNet = regime === 'new' ? totals.totalNetInHandNew : totals.totalNetInHandOld;

  const paidParts: string[] = [];
  if (paidActualRegular > 0) paidParts.push(`Actual ${formatINR(paidActualRegular)}`);
  if (paidSupp > 0) paidParts.push(`Supp. ${formatINR(paidSupp)}`);
  if (paidEstimated > 0) paidParts.push(`Est. ${formatINR(paidEstimated)}`);

  return (
    <div className="space-y-5">
      {/* As-of selector */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-line bg-canvas p-3.5">
        <div>
          <p className="text-sm font-semibold text-ink">Tax status as of {FY_MONTH_FULL_NAMES[asOfMonth]}</p>
          <p className="text-[0.8125rem] text-ink-muted">
            {totals.actualTdsMonthsCount > 0
              ? `Using ${totals.actualTdsMonthsCount} credited month(s) from your payslips and projecting the rest.`
              : 'No actual TDS entered yet. Showing estimated monthly schedule through March.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {onEnterActualTds && (
            <button
              type="button"
              onClick={onEnterActualTds}
              className="rounded-[10px] border border-line-strong bg-surface px-3 py-1.5 text-xs font-semibold text-accent transition hover:border-accent hover:bg-accent-soft"
            >
              Enter actual TDS
            </button>
          )}
          <label className="flex items-center gap-2 text-[0.8125rem] font-medium text-ink-secondary">
            <span>As of month</span>
            <select
              value={asOfMonth}
              onChange={(e) => setAsOf(Number(e.target.value))}
              className="rounded-[10px] border border-line-strong bg-surface px-2.5 py-2 text-base font-medium text-ink sm:py-1.5 sm:text-sm"
            >
            {FY_MONTH_FULL_NAMES.map((m, idx) => (
              <option key={m} value={idx}>
                {m}
              </option>
            ))}
          </select>
        </label>
        </div>
      </div>

      {/* 4 KPI cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 2xl:grid-cols-4">
        <div className="rounded-[10px] border border-line bg-canvas/60 p-4">
          <p className="text-[0.8125rem] font-medium text-ink-muted">
            Annual income tax ({regime === 'new' ? 'New' : 'Old'})
          </p>
          <p className="tabular-nums mt-1 text-2xl font-semibold tracking-[-0.02em] text-ink">
            {formatINR(annualTax)}
          </p>
          <p className="tabular-nums mt-0.5 text-xs text-ink-muted">
            {formatINR(annualTax / 12)} / mo avg · {formatPercent(breakdown.effectiveTaxRate)} eff.
          </p>
        </div>

        <div className="rounded-[10px] border border-positive/30 bg-positive-soft/40 p-4">
          <p className="text-[0.8125rem] font-medium text-positive">Paid so far ({paidPeriodLabel})</p>
          <p className="tabular-nums mt-1 text-2xl font-semibold tracking-[-0.02em] text-ink">
            {formatINR(paidSoFar)}
          </p>
          <p className="tabular-nums mt-0.5 text-xs text-ink-secondary">
            {paidParts.length > 0 ? paidParts.join(' · ') : '₹0 deducted'}
          </p>
        </div>

        <div className="rounded-[10px] border border-warning-line bg-warning-soft/40 p-4">
          <p className="text-[0.8125rem] font-medium text-warning">
            Yet to pay ({remainingPeriodLabel})
          </p>
          <p className="tabular-nums mt-1 text-2xl font-semibold tracking-[-0.02em] text-ink">
            {formatINR(yetToPay)}
          </p>
          <p className="tabular-nums mt-0.5 text-xs text-ink-secondary">
            {refundable > 0 ? (
              <span className="font-semibold text-positive">
                Refundable excess: {formatINR(refundable)}
              </span>
            ) : (
              `${formatPercent(Math.max(0, 100 - paidPct))} of annual tax left`
            )}
          </p>
        </div>

        <div className="rounded-[10px] border border-line bg-canvas/60 p-4">
          <p className="text-[0.8125rem] font-medium text-ink-muted">Per remaining month</p>
          <p className="tabular-nums mt-1 text-2xl font-semibold tracking-[-0.02em] text-ink">
            {remainingMonthsCount > 0 ? formatINR(perRemainingMonth) : '—'}
          </p>
          <p className="tabular-nums mt-0.5 text-xs text-ink-muted">
            {remainingMonthsCount > 0
              ? `Across ${remainingMonthsCount} month${remainingMonthsCount === 1 ? '' : 's'}`
              : yetToPay > 0
                ? `Balance due: ${formatINR(yetToPay)}`
                : 'No months left in FY'}
          </p>
        </div>
      </div>

      {/* Progress bar */}
      <div className="space-y-1.5">
        <div className="flex items-baseline justify-between text-[0.8125rem]">
          <span className="font-medium text-ink-secondary">Annual tax progress</span>
          <span className="tabular-nums font-medium text-ink">
            {formatINR(paidSoFar)} / {formatINR(annualTax)} ({formatPercent(paidPct)})
          </span>
        </div>
        <div
          role="progressbar"
          aria-label="Annual income tax paid progress"
          aria-valuenow={Math.round(paidPct)}
          aria-valuemin={0}
          aria-valuemax={100}
          className="h-2.5 w-full overflow-hidden rounded-full bg-subtle"
        >
          <div
            className="h-full rounded-full bg-positive transition-all duration-300"
            style={{ width: `${paidPct}%` }}
          />
        </div>
      </div>

      {/* Two-column tax summary: Income tax computation + Total taxes & PT */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <div className="rounded-[10px] border border-line bg-canvas/40 p-4">
          <h3 className="mb-2.5 text-sm font-semibold text-ink">
            {regime === 'new' ? 'New' : 'Old'} regime tax calculation
          </h3>
          <dl className="divide-y divide-line text-sm">
            <div className="flex justify-between gap-2 py-1.5">
              <dt className="text-ink-secondary">Gross annual earnings</dt>
              <dd className="tabular-nums font-medium text-ink">
                {formatINR(breakdown.grossEarnings)}
              </dd>
            </div>
            <div className="flex justify-between gap-2 py-1.5">
              <dt className="text-ink-secondary">Deductions &amp; exemptions</dt>
              <dd className="tabular-nums text-ink-secondary">
                −{formatINR(breakdown.totalDeductionsAndExemptions)}
              </dd>
            </div>
            <div className="flex justify-between gap-2 py-1.5 font-semibold">
              <dt className="text-ink">Taxable income</dt>
              <dd className="tabular-nums text-ink">{formatINR(breakdown.taxableIncome)}</dd>
            </div>
            <div className="flex justify-between gap-2 py-1.5">
              <dt className="text-ink-secondary">Tax before rebate</dt>
              <dd className="tabular-nums text-ink-secondary">
                {formatINR(breakdown.taxBeforeRebate)}
              </dd>
            </div>
            {(breakdown.rebate87A > 0 || breakdown.marginalRelief87A > 0) && (
              <div className="flex justify-between gap-2 py-1.5">
                <dt className="text-ink-secondary">Rebate &amp; relief (87A)</dt>
                <dd className="tabular-nums text-positive">
                  −{formatINR(breakdown.rebate87A + breakdown.marginalRelief87A)}
                </dd>
              </div>
            )}
            {breakdown.surcharge > 0 && (
              <div className="flex justify-between gap-2 py-1.5">
                <dt className="text-ink-secondary">Surcharge</dt>
                <dd className="tabular-nums text-ink-secondary">
                  {formatINR(breakdown.surcharge)}
                </dd>
              </div>
            )}
            <div className="flex justify-between gap-2 py-1.5">
              <dt className="text-ink-secondary">Health and education cess (4%)</dt>
              <dd className="tabular-nums text-ink-secondary">{formatINR(breakdown.cess)}</dd>
            </div>
            <div className="flex justify-between gap-2 pt-2 font-semibold">
              <dt className="text-ink">Total income tax</dt>
              <dd className="tabular-nums text-danger">{formatINR(annualTax)}</dd>
            </div>
          </dl>
        </div>

        <div className="rounded-[10px] border border-line bg-canvas/40 p-4">
          <h3 className="mb-2.5 text-sm font-semibold text-ink">
            All taxes &amp; annual take-home
          </h3>
          <dl className="divide-y divide-line text-sm">
            <div className="flex justify-between gap-2 py-1.5">
              <dt className="text-ink-secondary">Income tax (TDS + supp.)</dt>
              <dd className="tabular-nums font-medium text-ink">{formatINR(annualTax)}</dd>
            </div>
            <div className="flex justify-between gap-2 py-1.5">
              <dt className="text-ink-secondary">Tamil Nadu PT (H1 + H2)</dt>
              <dd className="tabular-nums font-medium text-warning">{formatINR(annualPt)}</dd>
            </div>
            <div className="flex justify-between gap-2 py-1.5 text-[0.8125rem]">
              <dt className="text-ink-muted">TN PT paid / yet to pay</dt>
              <dd className="tabular-nums text-ink-secondary">
                {formatINR(ptPaidSoFar)} paid · {formatINR(ptYetToPay)} left
              </dd>
            </div>
            <div className="flex justify-between gap-2 py-1.5 font-semibold">
              <dt className="text-ink">Total taxes (IT + TN PT)</dt>
              <dd className="tabular-nums text-danger">{formatINR(totalAnnualTaxes)}</dd>
            </div>
            <div className="flex justify-between gap-2 py-1.5">
              <dt className="text-ink-secondary">Employee PF</dt>
              <dd className="tabular-nums text-ink-secondary">
                {formatINR(totals.totalEmployeePf)}
              </dd>
            </div>
            <div className="flex justify-between gap-2 pt-2 font-semibold">
              <dt className="text-ink">Annual take-home</dt>
              <dd className="tabular-nums text-positive">{formatINR(totalNet)}</dd>
            </div>
            <div className="flex justify-between gap-2 pt-1 text-[0.8125rem]">
              <dt className="text-ink-muted">Average monthly take-home</dt>
              <dd className="tabular-nums font-medium text-ink-secondary">
                {formatINR(totalNet / 12)} / mo
              </dd>
            </div>
          </dl>
        </div>
      </div>

      {/* Month-by-month tax schedule */}
      <div
        role="region"
        aria-label="Monthly tax paid and remaining schedule"
        tabIndex={0}
        className="overflow-x-auto"
      >
        <table className="w-full min-w-[540px] text-left text-sm">
          <thead>
            <tr className="border-b border-line text-[0.8125rem] font-semibold text-ink-muted">
              <th scope="col" className="py-2 pr-3 font-medium">
                Month
              </th>
              <th scope="col" className="px-2 py-2 text-right font-medium">
                Regular TDS
              </th>
              <th scope="col" className="px-2 py-2 text-right font-medium">
                Supp. tax
              </th>
              <th scope="col" className="px-2 py-2 text-right font-medium">
                Total TDS
              </th>
              <th scope="col" className="px-2 py-2 text-right font-medium">
                TN PT
              </th>
              <th scope="col" className="py-2 pl-3 font-medium">
                Status
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {months.map((m) => {
              const totalTds = regime === 'new' ? m.estimatedTdsNew : m.estimatedTdsOld;
              const regularTds = Math.max(0, totalTds - m.supplementaryTax);
              const isPast = m.monthIndex <= asOfMonth;

              return (
                <tr
                  key={m.monthIndex}
                  className={`transition-colors hover:bg-canvas ${
                    m.monthIndex === asOfMonth ? 'bg-subtle/40' : ''
                  }`}
                >
                  <td className="py-2 pr-3 font-medium text-ink">{m.monthFullName}</td>
                  <td className="tabular-nums px-2 py-2 text-right text-ink-secondary">
                    {regularTds > 0 ? formatINR(regularTds) : '—'}
                  </td>
                  <td className="tabular-nums px-2 py-2 text-right text-ink-secondary">
                    {m.supplementaryTax > 0 ? formatINR(m.supplementaryTax) : '—'}
                  </td>
                  <td className="tabular-nums px-2 py-2 text-right font-semibold text-danger">
                    {totalTds > 0 ? formatINR(totalTds) : '—'}
                  </td>
                  <td className="tabular-nums px-2 py-2 text-right text-warning">
                    {m.professionalTax > 0 ? formatINR(m.professionalTax) : '—'}
                  </td>
                  <td className="py-2 pl-3">
                    {m.tdsIsActual ? (
                      <span className="rounded-md bg-positive-soft px-2 py-0.5 text-xs font-medium text-positive">
                        Paid · Actual
                      </span>
                    ) : isPast ? (
                      <span className="rounded-md bg-accent-soft px-2 py-0.5 text-xs font-medium text-accent">
                        Paid · Est.
                      </span>
                    ) : (
                      <span className="rounded-md bg-warning-soft px-2 py-0.5 text-xs font-medium text-warning">
                        Yet to pay
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr className="border-t border-line-strong bg-subtle/60 font-semibold text-ink">
              <td className="py-2.5 pr-3">Total</td>
              <td className="tabular-nums px-2 py-2.5 text-right">
                {formatINR(
                  months.reduce(
                    (s, m) =>
                      s +
                      Math.max(
                        0,
                        (regime === 'new' ? m.estimatedTdsNew : m.estimatedTdsOld) -
                          m.supplementaryTax
                      ),
                    0
                  )
                )}
              </td>
              <td className="tabular-nums px-2 py-2.5 text-right">
                {formatINR(totals.totalSupplementaryTax)}
              </td>
              <td className="tabular-nums px-2 py-2.5 text-right text-danger">
                {formatINR(
                  months.reduce(
                    (s, m) => s + (regime === 'new' ? m.estimatedTdsNew : m.estimatedTdsOld),
                    0
                  )
                )}
              </td>
              <td className="tabular-nums px-2 py-2.5 text-right text-warning">
                {formatINR(annualPt)}
              </td>
              <td className="py-2.5 pl-3 text-xs font-medium text-ink-muted">
                {formatINR(paidSoFar)} paid · {formatINR(yetToPay)} left
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
};

const ComparisonTab: React.FC<{ result: AnnualCalculationResult }> = ({ result }) => {
  const { newRegime, oldRegime, taxSavings, recommendedRegime } = result;
  const isTie = taxSavings === 0;

  const rows: {
    label: string;
    newVal: number;
    oldVal: number;
    isBold?: boolean;
    isNegative?: boolean;
    highlight?: boolean;
    sectionTopBorder?: boolean;
  }[] = [
    { label: 'Gross earnings', newVal: newRegime.grossEarnings, oldVal: oldRegime.grossEarnings, isBold: true },
    { label: 'Exempt bonus, leave and benefits', newVal: newRegime.exemptIncome, oldVal: oldRegime.exemptIncome, isNegative: true },
    { label: 'HRA exemption', newVal: newRegime.hraExemption, oldVal: oldRegime.hraExemption, isNegative: true },
    { label: 'LTA and exempt allowances', newVal: newRegime.otherSalaryExemptions, oldVal: oldRegime.otherSalaryExemptions, isNegative: true },
    { label: 'Standard deduction', newVal: newRegime.standardDeduction, oldVal: oldRegime.standardDeduction, isNegative: true },
    { label: 'Professional tax (TN)', newVal: newRegime.professionalTaxDeduction, oldVal: oldRegime.professionalTaxDeduction, isNegative: true },
    { label: 'Employer NPS', newVal: newRegime.employerNpsDeduction, oldVal: oldRegime.employerNpsDeduction, isNegative: true },
    { label: 'Deductions (80C, 80D, NPS)', newVal: newRegime.chapterVIADeductions, oldVal: oldRegime.chapterVIADeductions, isNegative: true },
    { label: 'Home loan interest (24b)', newVal: newRegime.homeLoanInterestDeduction, oldVal: oldRegime.homeLoanInterestDeduction, isNegative: true },
    { label: 'Taxable income', newVal: newRegime.taxableIncome, oldVal: oldRegime.taxableIncome, isBold: true, sectionTopBorder: true },
    { label: 'Tax before rebate', newVal: newRegime.taxBeforeRebate, oldVal: oldRegime.taxBeforeRebate },
    { label: 'Rebate (87A)', newVal: newRegime.rebate87A, oldVal: oldRegime.rebate87A, isNegative: true },
    { label: 'Marginal relief (87A)', newVal: newRegime.marginalRelief87A, oldVal: oldRegime.marginalRelief87A, isNegative: true },
    { label: 'Surcharge', newVal: newRegime.surcharge, oldVal: oldRegime.surcharge },
    { label: 'Cess (4%)', newVal: newRegime.cess, oldVal: oldRegime.cess },
    { label: 'Total tax', newVal: newRegime.totalTax, oldVal: oldRegime.totalTax, isBold: true, highlight: true, sectionTopBorder: true },
    { label: 'Monthly income tax (÷ 12)', newVal: Math.round(newRegime.totalTax / 12), oldVal: Math.round(oldRegime.totalTax / 12) },
  ];

  return (
    <div className="space-y-6">
      <div
        role="region"
        aria-label="New vs old regime comparison"
        tabIndex={0}
        className="overflow-x-auto"
      >
        <table className="w-full min-w-[480px] text-left text-[0.9375rem]">
          <thead>
            <tr className="border-b border-line text-[0.8125rem] font-semibold text-ink-muted">
              <th scope="col" className="py-2 pr-4 font-medium">
                Item
              </th>
              <th scope="col" className="px-3 py-2 text-right font-medium">
                New regime
                {!isTie && recommendedRegime === 'new' && (
                  <span className="ml-1.5 rounded-md bg-positive-soft px-1.5 py-0.5 text-xs font-medium text-positive">
                    Lower tax
                  </span>
                )}
              </th>
              <th scope="col" className="py-2 pl-3 text-right font-medium">
                Old regime
                {!isTie && recommendedRegime === 'old' && (
                  <span className="ml-1.5 rounded-md bg-positive-soft px-1.5 py-0.5 text-xs font-medium text-positive">
                    Lower tax
                  </span>
                )}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((r) => {
              if (!r.isBold && r.newVal === 0 && r.oldVal === 0) return null;
              return (
                <tr
                  key={r.label}
                  className={`transition-colors hover:bg-canvas ${
                    r.sectionTopBorder ? 'border-t border-line-strong' : ''
                  } ${
                    r.highlight
                      ? 'bg-subtle/60 font-semibold text-ink'
                      : r.isBold
                        ? 'font-semibold text-ink'
                        : 'text-ink-secondary'
                  }`}
                >
                  <td className="py-2.5 pr-4">{r.label}</td>
                  <td className="tabular-nums px-3 py-2.5 text-right">
                    {r.isNegative && r.newVal > 0 ? `−${formatINR(r.newVal)}` : formatINR(r.newVal)}
                  </td>
                  <td className="tabular-nums py-2.5 pl-3 text-right">
                    {r.isNegative && r.oldVal > 0 ? `−${formatINR(r.oldVal)}` : formatINR(r.oldVal)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <SlabTable title="New regime slabs" breakdown={newRegime} />
        <SlabTable title="Old regime slabs" breakdown={oldRegime} />
      </div>
    </div>
  );
};

const SlabTable: React.FC<{ title: string; breakdown: RegimeTaxBreakdown }> = ({
  title,
  breakdown,
}) => (
  <div className="rounded-md border border-line bg-canvas/50 p-3.5">
    <div className="mb-2 flex items-baseline justify-between gap-2">
      <h3 className="text-sm font-semibold text-ink">{title}</h3>
      <span className="tabular-nums text-xs text-ink-muted">
        Before rebate: {formatINR(breakdown.taxBeforeRebate)}
      </span>
    </div>
    <table className="w-full text-[0.8125rem]">
      <thead>
        <tr className="border-b border-line text-left text-xs font-medium text-ink-muted">
          <th scope="col" className="pb-1.5 font-medium">
            Slab
          </th>
          <th scope="col" className="pb-1.5 text-right font-medium">
            Rate
          </th>
          <th scope="col" className="pb-1.5 text-right font-medium">
            Taxable
          </th>
          <th scope="col" className="pb-1.5 text-right font-medium">
            Tax
          </th>
        </tr>
      </thead>
      <tbody className="divide-y divide-line">
        {breakdown.slabBreakdown.map((s) => (
          <tr key={s.label}>
            <td className="py-1.5 text-ink-secondary">{s.label}</td>
            <td className="tabular-nums py-1.5 text-right text-ink-muted">
              {Math.round(s.rate * 100)}%
            </td>
            <td className="tabular-nums py-1.5 text-right text-ink-secondary">
              {formatINR(s.taxableInSlab)}
            </td>
            <td className="tabular-nums py-1.5 text-right font-medium text-ink">
              {formatINR(s.tax)}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);

const MonthlyTableTab: React.FC<{
  result: AnnualCalculationResult;
  regime: TaxRegime;
}> = ({ result, regime }) => {
  const { months, totals } = result;
  const annualTaxLiability = regime === 'new' ? result.newRegime.totalTax : result.oldRegime.totalTax;
  const totalTds = months.reduce(
    (s, m) => s + (regime === 'new' ? m.estimatedTdsNew : m.estimatedTdsOld),
    0
  );
  const tdsRefundable = Math.max(0, totalTds - annualTaxLiability);
  const tdsBalanceDue = Math.max(0, annualTaxLiability - totalTds);
  const projectedMonthsCount = 12 - totals.actualTdsMonthsCount;
  const totalNet = regime === 'new' ? totals.totalNetInHandNew : totals.totalNetInHandOld;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-warning-line bg-warning-soft/50 px-3 py-2 text-[0.8125rem] text-warning">
        <span>
          <strong>Tamil Nadu PT:</strong> H1 {formatINR(totals.h1Gross)} →{' '}
          <strong>{formatINR(totals.h1Pt)}</strong> · H2 {formatINR(totals.h2Gross)} →{' '}
          <strong>{formatINR(totals.h2Pt)}</strong>
        </span>
        <span className="tabular-nums font-semibold">
          Total {formatINR(totals.totalProfessionalTax)}
        </span>
      </div>

      <div
        role="region"
        aria-label="Apr–Mar payroll schedule"
        tabIndex={0}
        className="overflow-x-auto"
      >
        <table className="w-full min-w-[740px] text-left text-sm">
          <thead>
            <tr className="border-b border-line text-[0.8125rem] font-semibold text-ink-muted">
              <th scope="col" className="sticky left-0 z-10 bg-surface py-2 pr-2 font-medium">
                Month
              </th>
              <th scope="col" className="px-2 py-2 text-right font-medium">
                Fixed
              </th>
              <th scope="col" className="px-2 py-2 text-right font-medium">
                Extras
              </th>
              <th scope="col" className="px-2 py-2 text-right font-medium">
                Gross
              </th>
              <th scope="col" className="px-2 py-2 text-right font-medium">
                PF
              </th>
              <th scope="col" className="px-2 py-2 text-right font-medium">
                TN PT
              </th>
              <th scope="col" className="px-2 py-2 text-right font-medium">
                TDS
              </th>
              <th scope="col" className="py-2 pl-2 text-right font-medium">
                Take-home
              </th>
              <th scope="col" className="py-2 pl-3 font-medium">
                Notes
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {months.map((m) => {
              const extras =
                m.bonusGross + m.stipGross + m.leaveEncashmentGross + m.miscBenefitGross;
              const tds = regime === 'new' ? m.estimatedTdsNew : m.estimatedTdsOld;
              const net = regime === 'new' ? m.netInHandNew : m.netInHandOld;

              return (
                <tr key={m.monthIndex} className="group transition-colors hover:bg-canvas">
                  <td className="sticky left-0 z-10 bg-surface py-2 pr-2 font-medium text-ink group-hover:bg-canvas">
                    {m.monthLabel}
                  </td>
                  <td className="tabular-nums px-2 py-2 text-right text-ink-secondary">
                    {formatINR(m.baseGross)}
                  </td>
                  <td className="tabular-nums px-2 py-2 text-right text-ink-secondary">
                    {extras > 0 ? formatINR(extras) : '—'}
                  </td>
                  <td className="tabular-nums px-2 py-2 text-right font-medium text-ink">
                    {formatINR(m.totalGross)}
                  </td>
                  <td className="tabular-nums px-2 py-2 text-right text-ink-muted">
                    {m.employeePf > 0 ? formatINR(m.employeePf) : '—'}
                  </td>
                  <td className="tabular-nums px-2 py-2 text-right">
                    {m.professionalTax > 0 ? (
                      <span className="rounded-md bg-warning-soft px-1.5 py-0.5 font-medium text-warning">
                        {formatINR(m.professionalTax)}
                      </span>
                    ) : (
                      <span className="text-ink-muted">—</span>
                    )}
                  </td>
                  <td
                    className={`tabular-nums px-2 py-2 text-right text-danger ${
                      m.tdsIsActual ? 'font-semibold' : ''
                    }`}
                    title={
                      m.tdsIsActual
                        ? 'Actual TDS entered from payslip'
                        : 'Projected remaining monthly TDS'
                    }
                  >
                    {tds > 0 ? formatINR(tds) : '—'}
                    {!m.tdsIsActual && totals.actualTdsMonthsCount > 0 && tds > 0 && (
                      <span className="ml-0.5 text-xs font-normal text-ink-muted" aria-label="projected">
                        *
                      </span>
                    )}
                  </td>
                  <td className="tabular-nums py-2 pl-2 text-right font-semibold text-positive">
                    {formatINR(net)}
                  </td>
                  <td className="py-2 pl-3">
                    <div className="flex flex-wrap gap-1">
                      {m.events.map((ev, idx) => (
                        <span
                          key={`${ev}-${idx}`}
                          title={ev}
                          className={`rounded-md px-2 py-0.5 text-xs font-medium ${
                            ev.startsWith('TN PT')
                              ? 'bg-warning-soft text-warning'
                              : ev.startsWith('Revision:')
                                ? 'bg-accent-2/15 text-accent-2'
                                : ev.startsWith('Bonus') || ev === 'STIP'
                                  ? 'bg-accent-soft text-accent'
                                  : ev.startsWith('LOP') || ev.startsWith('Supp. tax:')
                                    ? 'bg-danger-soft text-danger'
                                    : 'bg-subtle text-ink-secondary'
                          }`}
                        >
                          {ev.startsWith('Revision:') ? ev.replace(/^Revision:\s*/, '') : ev}
                        </span>
                      ))}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr className="border-t border-line-strong bg-subtle/60 font-semibold text-ink">
              <td className="sticky left-0 z-10 bg-subtle/60 py-2.5 pr-2">Total</td>
              <td className="tabular-nums px-2 py-2.5 text-right">{formatINR(totals.baseGross)}</td>
              <td className="tabular-nums px-2 py-2.5 text-right">
                {formatINR(
                  totals.bonusGross +
                    totals.stipGross +
                    totals.leaveEncashmentGross +
                    totals.miscBenefitGross
                )}
              </td>
              <td className="tabular-nums px-2 py-2.5 text-right">{formatINR(totals.totalGross)}</td>
              <td className="tabular-nums px-2 py-2.5 text-right">
                {formatINR(totals.totalEmployeePf)}
              </td>
              <td className="tabular-nums px-2 py-2.5 text-right text-warning">
                {formatINR(totals.totalProfessionalTax)}
              </td>
              <td className="tabular-nums px-2 py-2.5 text-right text-danger">
                {formatINR(totalTds)}
              </td>
              <td className="tabular-nums py-2.5 pl-2 text-right text-positive">
                {formatINR(totalNet)}
              </td>
              <td />
            </tr>
          </tfoot>
        </table>
      </div>
      <p className="text-xs text-ink-muted">
        {totals.actualTdsMonthsCount > 0 ? (
          <>
            <strong className="font-medium text-ink">
              {totals.actualTdsMonthsCount} credited
            </strong>{' '}
            month(s) locked from your payslips
            {projectedMonthsCount > 0 && (
              <>
                {' '}
                · <strong className="font-medium text-ink">{projectedMonthsCount} projected*</strong>{' '}
                future month(s) share the remaining annual tax
              </>
            )}
            .
          </>
        ) : (
          'TDS is split evenly across 12 months with rounding adjusted in March.'
        )}
        {totals.totalSupplementaryTax > 0 && (
          <>
            {' '}
            Includes{' '}
            <strong className="font-medium text-ink">
              {formatINR(totals.totalSupplementaryTax)}
            </strong>{' '}
            supplementary tax.
          </>
        )}
        {tdsRefundable > 0 && (
          <span className="font-medium text-positive">
            {' '}
            Excess TDS over annual tax: {formatINR(tdsRefundable)} refundable.
          </span>
        )}
        {projectedMonthsCount === 0 && tdsBalanceDue > 0 && (
          <span className="font-medium text-warning">
            {' '}
            Remaining tax balance due: {formatINR(tdsBalanceDue)}.
          </span>
        )}
      </p>
    </div>
  );
};

const VisualSplitTab: React.FC<{ result: AnnualCalculationResult }> = ({ result }) => {
  const { totals, newRegime, oldRegime } = result;
  const gross = Math.max(1, totals.totalGross);

  const renderBar = (label: string, tax: number, net: number) => {
    const items = [
      { name: 'Take-home', val: net, color: 'bg-positive' },
      { name: 'Income tax', val: tax, color: 'bg-danger' },
      { name: 'Employee PF', val: totals.totalEmployeePf, color: 'bg-accent' },
      { name: 'TN PT', val: totals.totalProfessionalTax, color: 'bg-warning' },
    ];

    const summaryAria = items
      .map((item) => `${item.name} ${formatPercent((item.val / gross) * 100)}`)
      .join(', ');

    return (
      <div className="space-y-3 rounded-md border border-line bg-canvas/50 p-4">
        <div className="flex items-baseline justify-between">
          <h3 className="text-sm font-semibold text-ink">{label}</h3>
          <span className="tabular-nums text-[0.8125rem] text-ink-muted">
            Gross: {formatINR(totals.totalGross)}
          </span>
        </div>
        <div
          role="img"
          aria-label={`${label}: ${summaryAria}`}
          className="flex h-6 w-full overflow-hidden rounded-md bg-subtle"
        >
          {items.map((item) => {
            const pct = (item.val / gross) * 100;
            if (pct <= 0) return null;
            return (
              <div
                key={item.name}
                style={{ width: `${pct}%` }}
                className={`${item.color} transition-all duration-300`}
              />
            );
          })}
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {items.map((item) => (
            <div key={item.name}>
              <div className="flex items-center gap-1.5">
                <span aria-hidden="true" className={`h-2 w-2 rounded-full ${item.color}`} />
                <span className="text-[0.8125rem] text-ink-secondary">{item.name}</span>
              </div>
              <p className="tabular-nums mt-0.5 text-base font-semibold text-ink">
                {formatINR(item.val)}
              </p>
              <p className="tabular-nums text-xs text-ink-muted">
                {formatPercent((item.val / gross) * 100)}
              </p>
            </div>
          ))}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {renderBar('New regime', newRegime.totalTax, totals.totalNetInHandNew)}
      {renderBar('Old regime', oldRegime.totalTax, totals.totalNetInHandOld)}
    </div>
  );
};
