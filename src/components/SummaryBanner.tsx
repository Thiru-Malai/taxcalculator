import { ArrowDownRight, ArrowUpRight } from 'lucide-react';
import React from 'react';
import { AnnualCalculationResult } from '../engine/types';
import { formatINR, formatPercent } from '../utils/format';
import { Sparkline } from './Charts';

interface SummaryBannerProps {
  result: AnnualCalculationResult;
}

export const SummaryBanner: React.FC<SummaryBannerProps> = ({ result }) => {
  const { newRegime, oldRegime, recommendedRegime, taxSavings, totals, months } = result;
  const isTie = taxSavings === 0;
  const recommendedTakeHome =
    recommendedRegime === 'new' ? totals.totalNetInHandNew : totals.totalNetInHandOld;

  const grossSeries = months.map((m) => m.totalGross);
  const netSeries = months.map((m) =>
    recommendedRegime === 'old' ? m.netInHandOld : m.netInHandNew
  );
  const newTaxSeries = months.map((m) => m.estimatedTdsNew + m.professionalTax);
  const oldTaxSeries = months.map((m) => m.estimatedTdsOld + m.professionalTax);

  return (
    <section
      aria-label="Annual tax summary"
      className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
    >
      <div className="ui-card flex flex-col justify-between p-5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-sm font-medium text-ink-muted">Annual gross pay</p>
            <p className="tabular-nums mt-1.5 text-[1.75rem] leading-tight font-semibold tracking-[-0.02em] text-ink">
              {formatINR(totals.totalGross)}
            </p>
          </div>
          <Sparkline values={grossSeries} color="var(--accent-primary)" />
        </div>
        <div className="mt-3 flex items-center justify-between gap-2 text-[0.8125rem]">
          <span className="inline-flex items-center gap-1 rounded-full bg-accent-soft px-2 py-0.5 font-medium text-accent">
            12 months
          </span>
          <span className="tabular-nums text-ink-muted">
            TN PT {formatINR(totals.totalProfessionalTax)}
          </span>
        </div>
      </div>

      <div className="ui-card flex flex-col justify-between p-5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-sm font-medium text-ink-muted">
              Monthly net ({isTie ? 'either' : recommendedRegime})
            </p>
            <p className="tabular-nums mt-1.5 text-[1.75rem] leading-tight font-semibold tracking-[-0.02em] text-ink">
              {formatINR(recommendedTakeHome / 12)}
            </p>
          </div>
          <Sparkline values={netSeries} color="var(--color-pos)" />
        </div>
        <div className="mt-3 flex items-center justify-between gap-2 text-[0.8125rem]">
          <span className="inline-flex items-center gap-1 rounded-full bg-positive-soft px-2 py-0.5 font-medium text-positive">
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            {isTie ? 'Equal tax' : `Saves ${formatINR(taxSavings)}`}
          </span>
          <span className="tabular-nums text-ink-muted">per year</span>
        </div>
      </div>

      <div className="ui-card flex flex-col justify-between p-5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-sm font-medium text-ink-muted">New regime tax</p>
            <p className="tabular-nums mt-1.5 text-[1.75rem] leading-tight font-semibold tracking-[-0.02em] text-ink">
              {formatINR(newRegime.totalTax)}
            </p>
            <p className="tabular-nums mt-0.5 text-[0.8125rem] font-medium text-ink-secondary">
              {formatINR(newRegime.totalTax / 12)} / mo
            </p>
          </div>
          <Sparkline
            values={newTaxSeries}
            color={!isTie && recommendedRegime === 'new' ? 'var(--color-pos)' : 'var(--accent-peach)'}
          />
        </div>
        <div className="mt-3 flex items-center justify-between gap-2 text-[0.8125rem]">
          {!isTie && recommendedRegime === 'new' ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-positive-soft px-2 py-0.5 font-medium text-positive">
              <ArrowDownRight className="h-3.5 w-3.5" aria-hidden="true" />
              Lower tax
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-full bg-danger-soft px-2 py-0.5 font-medium text-danger">
              {formatPercent(newRegime.effectiveTaxRate)} eff.
            </span>
          )}
          <span className="tabular-nums text-ink-muted">
            {formatPercent(newRegime.effectiveTaxRate)} rate
          </span>
        </div>
      </div>

      <div className="ui-card flex flex-col justify-between p-5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-sm font-medium text-ink-muted">Old regime tax</p>
            <p className="tabular-nums mt-1.5 text-[1.75rem] leading-tight font-semibold tracking-[-0.02em] text-ink">
              {formatINR(oldRegime.totalTax)}
            </p>
            <p className="tabular-nums mt-0.5 text-[0.8125rem] font-medium text-ink-secondary">
              {formatINR(oldRegime.totalTax / 12)} / mo
            </p>
          </div>
          <Sparkline
            values={oldTaxSeries}
            color={!isTie && recommendedRegime === 'old' ? 'var(--color-pos)' : 'var(--accent-peach)'}
          />
        </div>
        <div className="mt-3 flex items-center justify-between gap-2 text-[0.8125rem]">
          {!isTie && recommendedRegime === 'old' ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-positive-soft px-2 py-0.5 font-medium text-positive">
              <ArrowDownRight className="h-3.5 w-3.5" aria-hidden="true" />
              Lower tax
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-full bg-danger-soft px-2 py-0.5 font-medium text-danger">
              {formatPercent(oldRegime.effectiveTaxRate)} eff.
            </span>
          )}
          <span className="tabular-nums text-ink-muted">
            {formatPercent(oldRegime.effectiveTaxRate)} rate
          </span>
        </div>
      </div>
    </section>
  );
};
