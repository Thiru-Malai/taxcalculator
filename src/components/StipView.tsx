import { ArrowRight, Calculator, RotateCcw } from 'lucide-react';
import React, { useId, useState } from 'react';
import {
  calculateForwardStip,
  calculateReverseStip,
  calculateTargetBonusPercent,
  resolveStipAnnualBasePay,
} from '../engine/stip';
import {
  AnnualCalculationResult,
  FY_MONTH_FULL_NAMES,
  StipBaseBasis,
  StipConfig,
  StipFormulaMode,
  TaxProfile,
} from '../engine/types';
import { formatINR } from '../utils/format';
import { NumberField } from './NumberField';

interface StipViewProps {
  profile: TaxProfile;
  result: AnnualCalculationResult;
  onChange: (updater: (prev: TaxProfile) => TaxProfile) => void;
}

type StipTab = 'forward' | 'reverse';

export const StipView: React.FC<StipViewProps> = ({ profile, result, onChange }) => {
  const [tab, setTab] = useState<StipTab>('forward');
  const baseId = useId();

  const handleStipTabKeyDown = (e: React.KeyboardEvent, idx: number) => {
    const order: StipTab[] = ['forward', 'reverse'];
    let nextIdx: number | null = null;
    if (e.key === 'ArrowRight') nextIdx = (idx + 1) % order.length;
    else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + order.length) % order.length;
    else if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = order.length - 1;
    if (nextIdx !== null) {
      e.preventDefault();
      const nextTab = order[nextIdx];
      setTab(nextTab);
      document.getElementById(`${baseId}-tab-${nextTab}`)?.focus();
    }
  };

  const stip = profile.stip;
  const updateStip = (updater: (prev: StipConfig) => StipConfig) =>
    onChange((prev) => ({ ...prev, stip: updater(prev.stip) }));

  const autoBasePay = resolveStipAnnualBasePay(
    stip.baseBasis,
    result.months,
    stip.manualAnnualBasePay
  );
  const forward = calculateForwardStip(stip, autoBasePay);
  const effectiveGrossStip = stip.useManualAmount
    ? Math.max(0, Math.round(stip.manualGrossAmount || 0))
    : forward.grossStipAmount;

  const targetHelperPct = calculateTargetBonusPercent(
    stip.targetHelper.initialStipAmount,
    stip.targetHelper.initialAnnualBasePay
  );

  const reverse = calculateReverseStip(stip.reverse);
  const payoutMonthName = FY_MONTH_FULL_NAMES[stip.payoutMonth] ?? 'March';

  const weightMismatch =
    stip.formulaMode === 'weighted' && Math.abs(forward.weightSumPercent - 100) > 0.01;

  return (
    <div className="space-y-5">
      {/* Top control & live result banner */}
      <div className="ui-card p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-base font-semibold text-ink">
                Short-term incentive plan (STIP)
              </h2>
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                  stip.enabled
                    ? 'bg-positive-soft text-positive'
                    : 'bg-subtle text-ink-muted'
                }`}
              >
                {stip.enabled ? `Included in ${payoutMonthName}` : 'Not added to salary'}
              </span>
            </div>
            <p className="text-[0.8125rem] text-ink-muted">
              Once-a-year taxable variable pay (defaults to March). Flows into gross pay, TN PT, TDS, and Tax info when enabled.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 text-[0.8125rem] font-medium text-ink-secondary">
              <span>Payout month</span>
              <select
                value={stip.payoutMonth}
                onChange={(e) =>
                  updateStip((s) => ({ ...s, payoutMonth: Number(e.target.value) }))
                }
                className="rounded-[10px] border border-line-strong bg-surface px-2.5 py-2 text-base font-medium text-ink sm:py-1.5 sm:text-sm"
              >
                {FY_MONTH_FULL_NAMES.map((m, idx) => (
                  <option key={m} value={idx}>
                    {m}
                    {idx === 11 ? ' (default)' : ''}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex cursor-pointer items-center gap-2 rounded-[10px] border border-line bg-subtle/60 px-3 py-1.5 text-sm font-medium text-ink">
              <input
                type="checkbox"
                checked={stip.enabled}
                onChange={(e) => updateStip((s) => ({ ...s, enabled: e.target.checked }))}
                className="h-4 w-4 accent-accent"
              />
              Add to salary &amp; tax
            </label>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 border-t border-line pt-4 sm:grid-cols-3">
          <div className="rounded-[10px] border border-line bg-canvas/60 px-4 py-3">
            <p className="text-xs font-medium text-ink-muted">Annual base pay</p>
            <p className="tabular-nums mt-0.5 text-[20px] font-semibold text-ink">
              {formatINR(forward.annualBasePay)}
            </p>
          </div>
          <div className="rounded-[10px] border border-line bg-canvas/60 px-4 py-3">
            <p className="text-xs font-medium text-ink-muted">
              {stip.useManualAmount ? 'Effective STIP %' : 'Final STIP %'}
            </p>
            <p className="tabular-nums mt-0.5 text-[20px] font-semibold text-accent">
              {stip.useManualAmount
                ? forward.annualBasePay > 0
                  ? `${((effectiveGrossStip / forward.annualBasePay) * 100).toFixed(2)}%`
                  : '—'
                : `${forward.finalStipPercent.toFixed(2)}%`}
            </p>
          </div>
          <div className="rounded-[10px] border border-accent/30 bg-accent-soft/60 px-4 py-3">
            <p className="text-xs font-medium text-accent">
              Gross STIP payout ({payoutMonthName})
            </p>
            <p className="tabular-nums mt-0.5 text-[20px] font-semibold text-ink">
              {formatINR(effectiveGrossStip)}
            </p>
          </div>
        </div>
      </div>

      {/* Mode tabs */}
      <div className="ui-card">
        <div
          role="tablist"
          aria-label="STIP calculation modes"
          className="flex gap-2 border-b border-line px-4"
        >
          {(
            [
              { id: 'forward', label: 'Forward calculator (estimate)', icon: <Calculator className="h-3.5 w-3.5" aria-hidden="true" /> },
              { id: 'reverse', label: 'Reverse calculator (past payouts)', icon: <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" /> },
            ] as { id: StipTab; label: string; icon: React.ReactNode }[]
          ).map((t, idx) => {
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                id={`${baseId}-tab-${t.id}`}
                type="button"
                role="tab"
                aria-selected={active}
                aria-controls={`${baseId}-panel-${t.id}`}
                tabIndex={active ? 0 : -1}
                onClick={() => setTab(t.id)}
                onKeyDown={(e) => handleStipTabKeyDown(e, idx)}
                className={`relative inline-flex items-center gap-1.5 px-2.5 py-3 text-[0.9375rem] font-medium transition ${
                  active
                    ? 'text-accent after:absolute after:right-0 after:bottom-0 after:left-0 after:h-[2px] after:bg-accent'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                {t.icon}
                {t.label}
              </button>
            );
          })}
        </div>

        <div
          id={`${baseId}-panel-${tab}`}
          role="tabpanel"
          aria-labelledby={`${baseId}-tab-${tab}`}
          className="p-5"
        >
          {tab === 'forward' ? (
            <div className="space-y-6">
              {/* Auto vs Manual gross switch */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div
                  role="group"
                  aria-label="STIP entry mode"
                  className="inline-flex rounded-[10px] border border-line bg-subtle p-0.5 text-[0.8125rem]"
                >
                  <button
                    type="button"
                    aria-pressed={!stip.useManualAmount}
                    onClick={() => updateStip((s) => ({ ...s, useManualAmount: false }))}
                    className={`rounded-md px-3 py-1.5 font-medium transition ${
                      !stip.useManualAmount
                        ? 'bg-surface text-ink shadow-xs'
                        : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    Automatic formula
                  </button>
                  <button
                    type="button"
                    aria-pressed={stip.useManualAmount}
                    onClick={() =>
                      updateStip((s) => ({
                        ...s,
                        useManualAmount: true,
                        manualGrossAmount:
                          s.manualGrossAmount > 0
                            ? s.manualGrossAmount
                            : forward.grossStipAmount,
                      }))
                    }
                    className={`rounded-md px-3 py-1.5 font-medium transition ${
                      stip.useManualAmount
                        ? 'bg-surface text-ink shadow-xs'
                        : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    Manual gross amount
                  </button>
                </div>

                {!stip.useManualAmount && (
                  <div
                    role="group"
                    aria-label="STIP formula mode"
                    className="inline-flex rounded-[10px] border border-line bg-subtle p-0.5 text-[0.8125rem]"
                  >
                    {(
                      [
                        { id: 'multiplicative', label: 'Standard (multiplicative)' },
                        { id: 'weighted', label: 'Weighted (company + individual)' },
                      ] as { id: StipFormulaMode; label: string }[]
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        aria-pressed={stip.formulaMode === opt.id}
                        onClick={() => updateStip((s) => ({ ...s, formulaMode: opt.id }))}
                        className={`rounded-md px-3 py-1.5 font-medium transition ${
                          stip.formulaMode === opt.id
                            ? 'bg-surface text-ink shadow-xs'
                            : 'text-ink-muted hover:text-ink'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {stip.useManualAmount ? (
                <div className="max-w-sm space-y-2 rounded-[10px] border border-line bg-canvas/60 p-4">
                  <NumberField
                    label="Manual gross STIP amount"
                    value={stip.manualGrossAmount}
                    step={1000}
                    hint={`Taxable in ${payoutMonthName}`}
                    onChange={(v) =>
                      updateStip((s) => ({ ...s, manualGrossAmount: Math.max(0, v) }))
                    }
                  />
                  <p className="text-xs text-ink-muted">
                    Use this if HR already gave you the exact gross STIP payout figure.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
                  {/* Inputs */}
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <label className="block">
                        <span className="mb-1 block text-[0.8125rem] font-medium text-ink-secondary">
                          Annual base pay source
                        </span>
                        <select
                          value={stip.baseBasis}
                          onChange={(e) =>
                            updateStip((s) => ({
                              ...s,
                              baseBasis: e.target.value as StipBaseBasis,
                            }))
                          }
                          className="w-full rounded-[10px] border border-line-strong bg-surface px-3 py-2 text-base text-ink sm:text-sm"
                        >
                          <option value="basicSpecial">Salary: Basic + Special (cheat sheet)</option>
                          <option value="basicSpecialCoreConv">
                            Salary: Basic + Special + Core + Conv.
                          </option>
                          <option value="fullFixed">Salary: Full fixed gross (all 7)</option>
                          <option value="manual">Manual annual base pay</option>
                        </select>
                      </label>

                      {stip.baseBasis === 'manual' ? (
                        <NumberField
                          label="Manual annual base pay"
                          value={stip.manualAnnualBasePay}
                          step={10000}
                          onChange={(v) =>
                            updateStip((s) => ({ ...s, manualAnnualBasePay: Math.max(0, v) }))
                          }
                        />
                      ) : (
                        <div className="rounded-[10px] border border-line bg-canvas/70 px-3 py-2">
                          <p className="text-xs font-medium text-ink-muted">
                            Computed annual base pay (incl. hikes/LOP)
                          </p>
                          <p className="tabular-nums text-base font-semibold text-ink">
                            {formatINR(autoBasePay)}
                          </p>
                        </div>
                      )}
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <NumberField
                        label="Target bonus %"
                        prefix=""
                        suffix="%"
                        step={0.5}
                        min={0}
                        max={200}
                        value={stip.targetBonusPercent}
                        onChange={(v) =>
                          updateStip((s) => ({
                            ...s,
                            targetBonusPercent: Math.max(0, v),
                          }))
                        }
                      />
                      <NumberField
                        label="STIP factor"
                        prefix=""
                        step={0.05}
                        min={0}
                        max={5}
                        hint={`= ${(stip.stipFactor * 100).toFixed(0)}%`}
                        value={stip.stipFactor}
                        onChange={(v) =>
                          updateStip((s) => ({ ...s, stipFactor: Math.max(0, v) }))
                        }
                      />
                      <NumberField
                        label="Individual multiplier"
                        prefix=""
                        step={0.05}
                        min={0}
                        max={5}
                        hint={`= ${(stip.individualMultiplier * 100).toFixed(0)}%`}
                        value={stip.individualMultiplier}
                        onChange={(v) =>
                          updateStip((s) => ({ ...s, individualMultiplier: Math.max(0, v) }))
                        }
                      />
                    </div>

                    {stip.formulaMode === 'weighted' && (
                      <div className="space-y-2 rounded-[10px] border border-line bg-canvas/50 p-3.5">
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                          <NumberField
                            label="Company weight"
                            prefix=""
                            suffix="%"
                            step={5}
                            min={0}
                            max={100}
                            value={stip.companyWeightPercent}
                            onChange={(v) =>
                              updateStip((s) => ({
                                ...s,
                                companyWeightPercent: Math.max(0, v),
                              }))
                            }
                          />
                          <NumberField
                            label="Individual weight"
                            prefix=""
                            suffix="%"
                            step={5}
                            min={0}
                            max={100}
                            value={stip.individualWeightPercent}
                            onChange={(v) =>
                              updateStip((s) => ({
                                ...s,
                                individualWeightPercent: Math.max(0, v),
                              }))
                            }
                          />
                        </div>
                        {weightMismatch && (
                          <p className="text-xs font-medium text-warning">
                            Weights currently sum to {forward.weightSumPercent.toFixed(0)}% (usually 100%).
                          </p>
                        )}
                      </div>
                    )}

                    <div className="flex flex-wrap items-end gap-4 rounded-[10px] border border-line bg-canvas/50 p-3.5">
                      <label className="flex cursor-pointer items-center gap-2 text-sm font-medium text-ink">
                        <input
                          type="checkbox"
                          checked={stip.fullYearWorked}
                          onChange={(e) =>
                            updateStip((s) => ({ ...s, fullYearWorked: e.target.checked }))
                          }
                          className="h-4 w-4 accent-accent"
                        />
                        Full year worked (Proration = 1.0)
                      </label>

                      {!stip.fullYearWorked && (
                        <div className="w-44">
                          <NumberField
                            label="Active days worked"
                            prefix=""
                            suffix="/ 365"
                            step={1}
                            min={0}
                            max={365}
                            value={stip.activeDaysWorked}
                            onChange={(v) =>
                              updateStip((s) => ({
                                ...s,
                                activeDaysWorked: Math.min(365, Math.max(0, Math.round(v))),
                              }))
                            }
                          />
                        </div>
                      )}

                      <span className="tabular-nums ml-auto text-[0.8125rem] text-ink-muted">
                        Proration factor:{' '}
                        <strong className="font-semibold text-ink">
                          {forward.prorationFactor.toFixed(4)}
                        </strong>
                      </span>
                    </div>
                  </div>

                  {/* Live step-by-step calculation card */}
                  <div className="space-y-3 rounded-[10px] border border-line bg-canvas/60 p-4">
                    <h3 className="text-sm font-semibold text-ink">Step-by-step calculation</h3>

                    <div className="space-y-1 text-[0.8125rem] text-ink-secondary">
                      <p className="font-medium text-ink">Step 1 · Final STIP %</p>
                      {stip.formulaMode === 'multiplicative' ? (
                        <p className="tabular-nums leading-relaxed">
                          {stip.targetBonusPercent.toFixed(2)}% × {stip.stipFactor.toFixed(2)} ×{' '}
                          {stip.individualMultiplier.toFixed(2)} ×{' '}
                          {forward.prorationFactor.toFixed(4)}
                        </p>
                      ) : (
                        <p className="tabular-nums leading-relaxed">
                          {stip.targetBonusPercent.toFixed(2)}% × [({(stip.companyWeightPercent / 100).toFixed(2)} × {stip.stipFactor.toFixed(2)}) + ({(stip.individualWeightPercent / 100).toFixed(2)} × {stip.individualMultiplier.toFixed(2)})] × {forward.prorationFactor.toFixed(4)}
                        </p>
                      )}
                      <p className="tabular-nums text-base font-semibold text-accent">
                        = {forward.finalStipPercent.toFixed(2)}%
                      </p>
                    </div>

                    <div className="space-y-1 border-t border-line pt-3 text-[0.8125rem] text-ink-secondary">
                      <p className="font-medium text-ink">Step 2 · Gross STIP payout</p>
                      <p className="tabular-nums leading-relaxed">
                        {formatINR(forward.annualBasePay)} × ({forward.finalStipPercent.toFixed(2)}% ÷ 100)
                      </p>
                      <p className="tabular-nums text-2xl font-bold text-ink">
                        = {formatINR(forward.grossStipAmount)}
                      </p>
                      <p className="text-xs text-ink-muted">
                        Combined performance factor: {forward.performanceFactor.toFixed(4)} (
                        {(forward.performanceFactor * 100).toFixed(1)}%)
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* Target Bonus % helper */}
              <div className="rounded-[10px] border border-line bg-canvas/40 p-4">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-ink">
                      Target Bonus % calculator
                    </h3>
                    <p className="text-xs text-ink-muted">
                      (Initial STIP Amount ÷ Initial Annual Base Pay) × 100
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={targetHelperPct <= 0}
                    onClick={() =>
                      updateStip((s) => ({
                        ...s,
                        targetBonusPercent: Number(targetHelperPct.toFixed(2)),
                      }))
                    }
                    className="inline-flex items-center gap-1 rounded-[10px] bg-accent px-3 py-1.5 text-[0.8125rem] font-medium text-white transition hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Use {targetHelperPct.toFixed(2)}% as Target
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <NumberField
                    label="Initial STIP Amount"
                    value={stip.targetHelper.initialStipAmount}
                    step={1000}
                    onChange={(v) =>
                      updateStip((s) => ({
                        ...s,
                        targetHelper: { ...s.targetHelper, initialStipAmount: Math.max(0, v) },
                      }))
                    }
                  />
                  <NumberField
                    label="Initial Annual Base Pay"
                    value={stip.targetHelper.initialAnnualBasePay}
                    step={10000}
                    onChange={(v) =>
                      updateStip((s) => ({
                        ...s,
                        targetHelper: {
                          ...s.targetHelper,
                          initialAnnualBasePay: Math.max(0, v),
                        },
                      }))
                    }
                  />
                  <div className="rounded-[10px] border border-line bg-surface px-3 py-2">
                    <p className="text-xs font-medium text-ink-muted">Target Bonus %</p>
                    <p className="tabular-nums text-[18px] font-semibold text-ink">
                      {targetHelperPct.toFixed(2)}%
                    </p>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            /* REVERSE CALCULATOR */
            <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
              <div className="space-y-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <NumberField
                    label="Gross STIP received"
                    value={stip.reverse.grossStipReceived}
                    step={1000}
                    onChange={(v) =>
                      updateStip((s) => ({
                        ...s,
                        reverse: { ...s.reverse, grossStipReceived: Math.max(0, v) },
                      }))
                    }
                  />
                  <div>
                    <NumberField
                      label="Annual base pay"
                      value={stip.reverse.annualBasePay}
                      step={10000}
                      onChange={(v) =>
                        updateStip((s) => ({
                          ...s,
                          reverse: { ...s.reverse, annualBasePay: Math.max(0, v) },
                        }))
                      }
                    />
                    <button
                      type="button"
                      onClick={() =>
                        updateStip((s) => ({
                          ...s,
                          reverse: { ...s.reverse, annualBasePay: forward.annualBasePay },
                        }))
                      }
                      className="mt-1 text-xs font-medium text-accent hover:underline"
                    >
                      Use current ({formatINR(forward.annualBasePay)})
                    </button>
                  </div>
                  <div>
                    <NumberField
                      label="Target Bonus %"
                      prefix=""
                      suffix="%"
                      step={0.5}
                      value={stip.reverse.targetBonusPercent}
                      onChange={(v) =>
                        updateStip((s) => ({
                          ...s,
                          reverse: { ...s.reverse, targetBonusPercent: Math.max(0, v) },
                        }))
                      }
                    />
                    <button
                      type="button"
                      onClick={() =>
                        updateStip((s) => ({
                          ...s,
                          reverse: {
                            ...s.reverse,
                            targetBonusPercent: s.targetBonusPercent,
                          },
                        }))
                      }
                      className="mt-1 text-xs font-medium text-accent hover:underline"
                    >
                      Use current ({stip.targetBonusPercent.toFixed(2)}%)
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap items-end gap-4 rounded-[10px] border border-line bg-canvas/50 p-3.5">
                  <label className="flex cursor-pointer items-center gap-2 text-sm font-medium text-ink">
                    <input
                      type="checkbox"
                      checked={stip.reverse.fullYearWorked}
                      onChange={(e) =>
                        updateStip((s) => ({
                          ...s,
                          reverse: { ...s.reverse, fullYearWorked: e.target.checked },
                        }))
                      }
                      className="h-4 w-4 accent-accent"
                    />
                    Full year worked (1.0)
                  </label>
                  {!stip.reverse.fullYearWorked && (
                    <div className="w-44">
                      <NumberField
                        label="Active days worked"
                        prefix=""
                        suffix="/ 365"
                        step={1}
                        min={0}
                        max={365}
                        value={stip.reverse.activeDaysWorked}
                        onChange={(v) =>
                          updateStip((s) => ({
                            ...s,
                            reverse: {
                              ...s.reverse,
                              activeDaysWorked: Math.min(365, Math.max(0, Math.round(v))),
                            },
                          }))
                        }
                      />
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-3 rounded-[10px] border border-line bg-canvas/50 p-3.5 sm:grid-cols-2">
                  <label className="block">
                    <span className="mb-1 block text-[0.8125rem] font-medium text-ink-secondary">
                      Which factor do you know?
                    </span>
                    <select
                      value={stip.reverse.knownFactorType}
                      onChange={(e) =>
                        updateStip((s) => ({
                          ...s,
                          reverse: {
                            ...s.reverse,
                            knownFactorType: e.target.value as
                              | 'stipFactor'
                              | 'individualMultiplier',
                          },
                        }))
                      }
                      className="w-full rounded-[10px] border border-line-strong bg-surface px-3 py-2 text-base text-ink sm:text-sm"
                    >
                      <option value="stipFactor">STIP Factor (find Individual Multiplier)</option>
                      <option value="individualMultiplier">
                        Individual Multiplier (find STIP Factor)
                      </option>
                    </select>
                  </label>
                  <NumberField
                    label={
                      stip.reverse.knownFactorType === 'stipFactor'
                        ? 'Known STIP Factor'
                        : 'Known Individual Multiplier'
                    }
                    prefix=""
                    step={0.05}
                    min={0}
                    max={5}
                    hint={`= ${(stip.reverse.knownFactorValue * 100).toFixed(0)}%`}
                    value={stip.reverse.knownFactorValue}
                    onChange={(v) =>
                      updateStip((s) => ({
                        ...s,
                        reverse: { ...s.reverse, knownFactorValue: Math.max(0, v) },
                      }))
                    }
                  />
                </div>
              </div>

              <div className="space-y-3 rounded-[10px] border border-line bg-canvas/60 p-4">
                <h3 className="text-sm font-semibold text-ink">Reverse breakdown</h3>

                <div className="space-y-0.5 text-[0.8125rem] text-ink-secondary">
                  <p className="font-medium text-ink">1. Final STIP % paid</p>
                  <p className="tabular-nums text-[16px] font-semibold text-accent">
                    {reverse.finalStipPercentPaid.toFixed(2)}%
                  </p>
                </div>

                <div className="space-y-0.5 border-t border-line pt-2.5 text-[0.8125rem] text-ink-secondary">
                  <p className="font-medium text-ink">2. Combined performance factor</p>
                  <p className="tabular-nums text-[16px] font-semibold text-ink">
                    {reverse.combinedFactor !== null
                      ? `${reverse.combinedFactor.toFixed(4)} (${(reverse.combinedFactor * 100).toFixed(1)}%)`
                      : '—'}
                  </p>
                </div>

                <div className="space-y-0.5 border-t border-line pt-2.5 text-[0.8125rem] text-ink-secondary">
                  <p className="font-medium text-ink">
                    3. Implied{' '}
                    {reverse.unknownFactorType === 'stipFactor'
                      ? 'STIP factor'
                      : 'individual multiplier'}
                  </p>
                  <p className="tabular-nums text-[20px] font-bold text-positive">
                    {reverse.unknownFactor !== null
                      ? `${reverse.unknownFactor.toFixed(4)} (${(reverse.unknownFactor * 100).toFixed(1)}%)`
                      : '—'}
                  </p>
                  {(reverse.combinedFactor === null || reverse.unknownFactor === null) && (
                    <p className="pt-1 text-xs text-ink-muted">
                      Enter annual base pay, target bonus %, and known factor above 0 to calculate.
                    </p>
                  )}
                </div>

                {reverse.unknownFactor !== null && (
                  <button
                    type="button"
                    onClick={() => {
                      const implied = Number(reverse.unknownFactor!.toFixed(4));
                      const known = stip.reverse.knownFactorValue;
                      updateStip((s) => ({
                        ...s,
                        formulaMode: 'multiplicative',
                        useManualAmount: false,
                        stipFactor:
                          reverse.unknownFactorType === 'stipFactor' ? implied : known,
                        individualMultiplier:
                          reverse.unknownFactorType === 'individualMultiplier'
                            ? implied
                            : known,
                      }));
                      setTab('forward');
                    }}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-[10px] bg-accent px-3 py-2 text-[0.8125rem] font-medium text-white transition hover:bg-accent-hover"
                  >
                    Apply factors to forward calculator
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Quick notes from cheat sheet */}
      <div className="ui-card p-4 text-[0.8125rem] text-ink-secondary">
        <p className="mb-1.5 font-semibold text-ink">Quick notes</p>
        <ul className="list-disc space-y-1 pl-5">
          <li>
            Use decimals for factors and multipliers (for example: <strong>100% = 1.0</strong>,{' '}
            <strong>90% = 0.90</strong>, <strong>115% = 1.15</strong>).
          </li>
          <li>
            Exclude <strong>PF on STIP</strong> and statutory <strong>Bonus</strong> when calculating your STIP Target %.
          </li>
          <li>
            All results represent your <strong>gross payout</strong>; income tax / TDS is calculated automatically per your tax slab when STIP is enabled.
          </li>
        </ul>
      </div>
    </div>
  );
};
