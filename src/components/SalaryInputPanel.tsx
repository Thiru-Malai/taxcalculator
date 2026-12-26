import { ChevronDown, ChevronUp, Plus, Trash2 } from 'lucide-react';
import React, { useId, useState } from 'react';
import { calculateLeaveEncashment } from '../engine/leaveEncashment';
import {
  applyHikePercent,
  computeEmployeePf,
  getEffectiveBaseSalaryForMonth,
  sumSalaryComponents,
} from '../engine/monthlyPayroll';
import { calculateForwardStip, resolveStipAnnualBasePay } from '../engine/stip';
import { TAMIL_NADU_DEFAULT_SLABS } from '../engine/stateTaxRules/tamilNadu';
import { SECTION_24B_CAP, SECTION_80C_CAP, SECTION_80CCD1B_CAP } from '../engine/taxRules';
import {
  AgeGroup,
  BonusItem,
  FY_MONTH_FULL_NAMES,
  FY_MONTHS,
  LeaveEncashmentItem,
  LeaveRateBasis,
  MiscBenefitItem,
  PfMode,
  SalaryRevision,
  SupplementaryTaxItem,
  TaxProfile,
} from '../engine/types';
import { formatINR } from '../utils/format';
import { NumberField } from './NumberField';

interface SalaryInputPanelProps {
  profile: TaxProfile;
  onChange: (updater: (prev: TaxProfile) => TaxProfile) => void;
  onNotifyUndo?: (label: string, snapshot: TaxProfile) => void;
  onOpenStip?: () => void;
  initialTab?: InputTab;
}

type InputTab = 'salary' | 'state' | 'extras' | 'deductions';
const INPUT_TAB_ORDER: InputTab[] = ['salary', 'state', 'extras', 'deductions'];

export const SalaryInputPanel: React.FC<SalaryInputPanelProps> = ({
  profile,
  onChange,
  onNotifyUndo,
  onOpenStip,
  initialTab = 'salary',
}) => {
  const [activeTab, setActiveTab] = useState<InputTab>(initialTab);
  const baseId = useId();

  const actualTdsCount = Object.values(profile.monthlyOverrides).filter(
    (ov) => typeof ov?.tdsActual === 'number' && Number.isFinite(ov.tdsActual)
  ).length;
  const extraCount =
    profile.bonuses.length +
    profile.leaveEncashments.length +
    profile.miscBenefits.length +
    (profile.supplementaryTaxes?.length ?? 0) +
    actualTdsCount;

  const tabs: { id: InputTab; label: string }[] = [
    { id: 'salary', label: 'Salary' },
    { id: 'state', label: 'TN tax' },
    { id: 'extras', label: extraCount > 0 ? `Extras (${extraCount})` : 'Extras' },
    { id: 'deductions', label: 'Deductions' },
  ];

  const handleTabKeyDown = (e: React.KeyboardEvent, idx: number) => {
    let nextIdx: number | null = null;
    if (e.key === 'ArrowRight') nextIdx = (idx + 1) % INPUT_TAB_ORDER.length;
    else if (e.key === 'ArrowLeft')
      nextIdx = (idx - 1 + INPUT_TAB_ORDER.length) % INPUT_TAB_ORDER.length;
    else if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = INPUT_TAB_ORDER.length - 1;

    if (nextIdx !== null) {
      e.preventDefault();
      const nextTab = INPUT_TAB_ORDER[nextIdx];
      setActiveTab(nextTab);
      document.getElementById(`${baseId}-tab-${nextTab}`)?.focus();
    }
  };

  return (
    <div className="ui-card">
      <div
        role="tablist"
        aria-label="Salary and tax inputs"
        className="flex gap-0.5 overflow-x-auto border-b border-line px-2"
      >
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
              className={`relative flex-1 px-2 py-2.5 text-sm font-medium whitespace-nowrap transition ${
                isSelected
                  ? 'text-accent after:absolute after:right-1 after:bottom-0 after:left-1 after:h-[2px] after:bg-accent'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      <div
        id={`${baseId}-panel-${activeTab}`}
        role="tabpanel"
        aria-labelledby={`${baseId}-tab-${activeTab}`}
        className="p-4"
      >
        {activeTab === 'salary' && (
          <SalaryTab
            profile={profile}
            onChange={onChange}
            onNotifyUndo={onNotifyUndo}
            onOpenStip={onOpenStip}
          />
        )}
        {activeTab === 'state' && <StateTaxTab profile={profile} onChange={onChange} />}
        {activeTab === 'extras' && (
          <ExtrasTab profile={profile} onChange={onChange} onNotifyUndo={onNotifyUndo} />
        )}
        {activeTab === 'deductions' && <DeductionsTab profile={profile} onChange={onChange} />}
      </div>
    </div>
  );
};

const SalaryTab: React.FC<SalaryInputPanelProps> = ({
  profile,
  onChange,
  onNotifyUndo,
  onOpenStip,
}) => {
  const [showOverrides, setShowOverrides] = useState(false);

  const revisions = profile.salaryRevisions ?? [];
  const monthlyGross = sumSalaryComponents(profile.salary);
  const marchEffective = getEffectiveBaseSalaryForMonth(profile, 11);
  const marchGross = sumSalaryComponents(marchEffective.salary);

  const updateSalary = (key: keyof TaxProfile['salary'], val: number) =>
    onChange((prev) => ({
      ...prev,
      salary: { ...prev.salary, [key]: Math.max(0, val) },
    }));

  const addRevision = () => {
    const usedMonths = revisions.map((r) => r.effectiveMonth);
    const defaultMonth =
      usedMonths.length === 0 ? 6 : Math.min(11, Math.max(...usedMonths) + 1);
    const baseBefore =
      defaultMonth === 0
        ? profile.salary
        : getEffectiveBaseSalaryForMonth(profile, defaultMonth - 1).salary;

    const item: SalaryRevision = {
      id: crypto.randomUUID(),
      label: 'Promotion',
      effectiveMonth: defaultMonth,
      salary: { ...baseBefore },
    };
    onChange((prev) => ({
      ...prev,
      salaryRevisions: [...(prev.salaryRevisions ?? []), item],
    }));
  };

  const updateRevision = (
    id: string,
    updater: (rev: SalaryRevision) => SalaryRevision
  ) =>
    onChange((prev) => ({
      ...prev,
      salaryRevisions: (prev.salaryRevisions ?? []).map((r) =>
        r.id === id ? updater(r) : r
      ),
    }));

  const revisionCount = revisions.length;
  const latestRevision =
    revisionCount > 0
      ? [...revisions].sort((a, b) => a.effectiveMonth - b.effectiveMonth)[revisionCount - 1]
      : undefined;

  const stipAutoBase = resolveStipAnnualBasePay(
    profile.stip.baseBasis,
    FY_MONTHS.map((_, idx) => {
      const eff = getEffectiveBaseSalaryForMonth(profile, idx).salary;
      const ov = profile.monthlyOverrides[idx] || {};
      const totalDays = ov.totalDaysInMonth && ov.totalDaysInMonth > 0 ? ov.totalDaysInMonth : 30;
      const lopDays = Math.min(Math.max(0, ov.lopDays || 0), totalDays);
      const ratio = (totalDays - lopDays) / totalDays;
      return {
        basic: Math.round((ov.basic ?? eff.basic) * ratio),
        hra: Math.round((ov.hra ?? eff.hra) * ratio),
        specialAllowance: Math.round((ov.specialAllowance ?? eff.specialAllowance) * ratio),
        coreAllowance: Math.round((ov.coreAllowance ?? eff.coreAllowance) * ratio),
        conveyanceAllowance: Math.round(
          (ov.conveyanceAllowance ?? eff.conveyanceAllowance) * ratio
        ),
        da: Math.round((ov.da ?? eff.da) * ratio),
        otherFixed: Math.round((ov.otherFixed ?? eff.otherFixed) * ratio),
      };
    }),
    profile.stip.manualAnnualBasePay
  );
  const stipForward = calculateForwardStip(profile.stip, stipAutoBase);
  const stipAmount = profile.stip.useManualAmount
    ? Math.max(0, Math.round(profile.stip.manualGrossAmount || 0))
    : stipForward.grossStipAmount;
  const stipMonthName = FY_MONTH_FULL_NAMES[profile.stip.payoutMonth] ?? 'March';

  return (
    <div className="space-y-4">
      <div className="flex items-baseline justify-between gap-2 border-b border-line pb-3">
        <div>
          <span className="text-[0.8125rem] font-medium text-ink-muted">
            {revisionCount > 0 ? 'Base monthly gross (Apr)' : 'Monthly gross'}
          </span>
          {latestRevision && marchGross !== monthlyGross && (
            <p className="tabular-nums text-xs font-medium text-accent-2">
              From {FY_MONTHS[latestRevision.effectiveMonth]}: {formatINR(marchGross)} / mo
            </p>
          )}
        </div>
        <span className="tabular-nums text-[18px] font-semibold tracking-[-0.01em] text-ink">
          {formatINR(monthlyGross)}
          <span className="text-[0.8125rem] font-normal text-ink-muted"> / mo</span>
        </span>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <NumberField
          label="Basic"
          value={profile.salary.basic}
          onChange={(v) => updateSalary('basic', v)}
          step={500}
        />
        <NumberField
          label="HRA"
          value={profile.salary.hra}
          onChange={(v) => updateSalary('hra', v)}
          step={500}
        />
        <NumberField
          label="Special allowance"
          value={profile.salary.specialAllowance}
          onChange={(v) => updateSalary('specialAllowance', v)}
          step={500}
        />
        <NumberField
          label="Core allowance"
          value={profile.salary.coreAllowance}
          onChange={(v) => updateSalary('coreAllowance', v)}
          step={500}
        />
        <NumberField
          label="Conveyance allowance"
          value={profile.salary.conveyanceAllowance}
          onChange={(v) => updateSalary('conveyanceAllowance', v)}
          step={500}
        />
        <NumberField
          label="DA"
          value={profile.salary.da}
          onChange={(v) => updateSalary('da', v)}
          step={500}
        />
        <div className="sm:col-span-2">
          <NumberField
            label="Other fixed pay"
            value={profile.salary.otherFixed}
            onChange={(v) => updateSalary('otherFixed', v)}
            step={500}
          />
        </div>
      </div>

      <div className="space-y-2 border-t border-line pt-4">
        <span className="block text-[0.8125rem] font-medium text-ink-secondary">Employee PF</span>
        <div
          role="group"
          aria-label="Employee PF calculation mode"
          className="grid grid-cols-3 gap-1.5"
        >
          {(
            [
              { id: 'percent12', label: '12% basic+DA' },
              { id: 'capped1800', label: '₹1,800 cap' },
              { id: 'none', label: 'None' },
              { id: 'customPercent', label: 'Custom %' },
              { id: 'customAmount', label: 'Custom ₹' },
            ] as { id: PfMode; label: string }[]
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              aria-pressed={profile.pfMode === opt.id}
              onClick={() => onChange((prev) => ({ ...prev, pfMode: opt.id }))}
              className={`rounded-md border px-2 py-1.5 text-[0.8125rem] font-medium transition ${
                profile.pfMode === opt.id
                  ? 'border-accent bg-accent-soft text-accent'
                  : 'border-line bg-surface text-ink-secondary hover:border-line-strong hover:text-ink'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {profile.pfMode === 'customPercent' && (
          <NumberField
            label="PF % of basic and DA"
            value={profile.pfCustomPercent}
            prefix=""
            suffix="%"
            step={0.5}
            min={0}
            max={100}
            onChange={(v) =>
              onChange((prev) => ({ ...prev, pfCustomPercent: Math.min(100, Math.max(0, v)) }))
            }
          />
        )}
        {profile.pfMode === 'customAmount' && (
          <NumberField
            label="Monthly PF amount"
            value={profile.pfCustomAmount}
            step={100}
            min={0}
            onChange={(v) => onChange((prev) => ({ ...prev, pfCustomAmount: Math.max(0, v) }))}
          />
        )}
      </div>

      <div className="grid grid-cols-1 gap-3 border-t border-line pt-4 sm:grid-cols-2">
        <label className="block">
          <span className="mb-1 block text-[0.8125rem] font-medium text-ink-secondary">Age group</span>
          <select
            value={profile.ageGroup}
            onChange={(e) =>
              onChange((prev) => ({ ...prev, ageGroup: e.target.value as AgeGroup }))
            }
            className="w-full rounded-[10px] border border-line-strong bg-surface px-2.5 py-2 text-base text-ink sm:py-1.5 sm:text-sm"
          >
            <option value="below60">Under 60</option>
            <option value="senior60to79">60 to 79</option>
            <option value="superSenior80plus">80+</option>
          </select>
        </label>

        <div className="flex items-end">
          <label className="flex w-full cursor-pointer items-center justify-between rounded-md border border-line bg-subtle/60 px-2.5 py-1.5">
            <span className="text-[0.8125rem] font-medium text-ink-secondary">Metro HRA (50%)</span>
            <input
              type="checkbox"
              checked={profile.isMetro}
              onChange={(e) => onChange((prev) => ({ ...prev, isMetro: e.target.checked }))}
              className="h-4 w-4 rounded border-line-strong accent-accent"
            />
          </label>
        </div>
      </div>

      <div className="space-y-2 border-t border-line pt-4">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-line bg-canvas/60 px-3 py-2.5">
          <div>
            <p className="text-sm font-semibold text-ink">
              STIP (annual variable pay)
            </p>
            {profile.stip.enabled && stipAmount > 0 ? (
              <p className="tabular-nums text-[0.8125rem] text-ink-secondary">
                <strong className="font-semibold text-positive">{formatINR(stipAmount)}</strong>{' '}
                taxable in {stipMonthName}
                {!profile.stip.useManualAmount && ` · ${stipForward.finalStipPercent.toFixed(2)}%`}
              </p>
            ) : (
              <p className="text-xs text-ink-muted">
                Not included in salary yet.
              </p>
            )}
          </div>
          {onOpenStip && (
            <button
              type="button"
              onClick={onOpenStip}
              className="rounded-md border border-line-strong bg-surface px-2.5 py-1 text-[0.8125rem] font-medium text-accent transition hover:border-accent hover:bg-accent-soft"
            >
              {profile.stip.enabled ? 'Edit STIP' : 'Open STIP'}
            </button>
          )}
        </div>
      </div>

      <div className="space-y-2 border-t border-line pt-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-ink">Promotions &amp; salary hikes</h3>
            <p className="text-xs text-ink-muted">
              Applies revised pay from the chosen month through March.
            </p>
          </div>
          <button
            type="button"
            onClick={addRevision}
            className="inline-flex shrink-0 items-center gap-1 rounded-md bg-accent px-2.5 py-1 text-[0.8125rem] font-medium text-white transition hover:bg-accent-hover"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" /> Add
          </button>
        </div>

        {revisions.length === 0 ? (
          <p className="rounded-md border border-dashed border-line py-3 text-center text-[0.8125rem] text-ink-muted">
            No mid-year salary changes yet. Click Add to schedule a promotion or hike.
          </p>
        ) : (
          <div className="space-y-2.5">
            {revisions.map((rev) => {
              const prevSalary =
                rev.effectiveMonth === 0
                  ? profile.salary
                  : getEffectiveBaseSalaryForMonth(
                      {
                        salary: profile.salary,
                        salaryRevisions: revisions.filter((r) => r.id !== rev.id),
                      },
                      rev.effectiveMonth - 1
                    ).salary;
              const effectiveRevSalary =
                typeof rev.hikePercent === 'number' && Number.isFinite(rev.hikePercent)
                  ? applyHikePercent(prevSalary, rev.hikePercent)
                  : rev.salary;
              const prevGross = sumSalaryComponents(prevSalary);
              const nextGross = sumSalaryComponents(effectiveRevSalary);
              const delta = nextGross - prevGross;
              const deltaPct = prevGross > 0 ? (delta / prevGross) * 100 : null;
              const spanLabel =
                rev.effectiveMonth === 11
                  ? 'Mar only'
                  : `${FY_MONTHS[rev.effectiveMonth]}–Mar`;

              const updateRevSalary = (key: keyof TaxProfile['salary'], val: number) =>
                updateRevision(rev.id, (r) => ({
                  ...r,
                  hikePercent: undefined,
                  salary: { ...effectiveRevSalary, [key]: Math.max(0, val) },
                }));

              const updateRevHikePercent = (pct: number) => {
                const clamped = Math.min(500, Math.max(0, pct));
                updateRevision(rev.id, (r) => ({
                  ...r,
                  hikePercent: clamped,
                  salary: applyHikePercent(prevSalary, clamped),
                }));
              };

              const clearRevHikePercent = () => {
                // Keep manual revised salary amounts intact when clearing Hike %
                updateRevision(rev.id, (r) => ({
                  ...r,
                  hikePercent: undefined,
                  salary: { ...effectiveRevSalary },
                }));
              };

              return (
                <div
                  key={rev.id}
                  className="space-y-2.5 rounded-md border border-line bg-canvas p-2.5"
                >
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      aria-label="Salary revision label"
                      placeholder="Promotion"
                      value={rev.label}
                      onChange={(e) =>
                        updateRevision(rev.id, (r) => ({ ...r, label: e.target.value }))
                      }
                      className="w-full rounded-[10px] border border-line-strong bg-surface px-2.5 py-2 text-base font-medium text-ink placeholder:text-ink-muted sm:py-1.5 sm:text-sm"
                    />
                    <button
                      type="button"
                      aria-label={`Delete salary revision ${rev.label || 'item'}`}
                      onClick={() => {
                        const snapshot = profile;
                        onChange((prev) => ({
                          ...prev,
                          salaryRevisions: (prev.salaryRevisions ?? []).filter(
                            (x) => x.id !== rev.id
                          ),
                        }));
                        onNotifyUndo?.(`Removed ${rev.label || 'salary revision'}.`, snapshot);
                      }}
                      className="rounded p-1 text-ink-muted hover:bg-danger-soft hover:text-danger"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>

                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <label className="block">
                      <span className="mb-1 flex items-baseline justify-between gap-2 text-[0.8125rem] font-medium text-ink-secondary">
                        <span>Effective from</span>
                        <span className="rounded-md bg-accent-2/15 px-1.5 py-0.5 text-xs font-medium text-accent-2">
                          {spanLabel}
                        </span>
                      </span>
                      <select
                        value={rev.effectiveMonth}
                        onChange={(e) =>
                          updateRevision(rev.id, (r) => ({
                            ...r,
                            effectiveMonth: Number(e.target.value),
                          }))
                        }
                        className="w-full rounded-[10px] border border-line-strong bg-surface px-3 py-2 text-sm text-ink"
                      >
                        {FY_MONTH_FULL_NAMES.map((m, idx) => (
                          <option key={m} value={idx}>
                            {m}
                          </option>
                        ))}
                      </select>
                    </label>
                    <NumberField
                      label="Hike %"
                      prefix=""
                      suffix="%"
                      hint={rev.hikePercent !== undefined ? 'Auto-calc' : 'Manual'}
                      min={0}
                      max={500}
                      step={1}
                      showZero={false}
                      placeholder="e.g. 15"
                      value={rev.hikePercent ?? 0}
                      onChange={updateRevHikePercent}
                      onEmpty={clearRevHikePercent}
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <NumberField
                      label="New basic"
                      value={effectiveRevSalary.basic}
                      onChange={(v) => updateRevSalary('basic', v)}
                      step={500}
                    />
                    <NumberField
                      label="New HRA"
                      value={effectiveRevSalary.hra}
                      onChange={(v) => updateRevSalary('hra', v)}
                      step={500}
                    />
                    <NumberField
                      label="New special allowance"
                      value={effectiveRevSalary.specialAllowance}
                      onChange={(v) => updateRevSalary('specialAllowance', v)}
                      step={500}
                    />
                    <NumberField
                      label="New core allowance"
                      value={effectiveRevSalary.coreAllowance}
                      onChange={(v) => updateRevSalary('coreAllowance', v)}
                      step={500}
                    />
                    <NumberField
                      label="New conveyance allowance"
                      value={effectiveRevSalary.conveyanceAllowance}
                      onChange={(v) => updateRevSalary('conveyanceAllowance', v)}
                      step={500}
                    />
                    <NumberField
                      label="New DA"
                      value={effectiveRevSalary.da}
                      onChange={(v) => updateRevSalary('da', v)}
                      step={500}
                    />
                    <div className="sm:col-span-2">
                      <NumberField
                        label="New other fixed pay"
                        value={effectiveRevSalary.otherFixed}
                        onChange={(v) => updateRevSalary('otherFixed', v)}
                        step={500}
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-baseline justify-between gap-2 border-t border-line pt-2 text-xs">
                    <span className="tabular-nums text-ink-secondary">
                      {formatINR(prevGross)} →{' '}
                      <strong className="font-semibold text-ink">{formatINR(nextGross)}</strong>
                      /mo
                    </span>
                    <span
                      className={`tabular-nums font-medium ${
                        delta > 0
                          ? 'text-positive'
                          : delta < 0
                            ? 'text-danger'
                            : 'text-ink-muted'
                      }`}
                    >
                      {delta === 0
                        ? 'No change'
                        : `${delta > 0 ? '+' : '−'}${formatINR(Math.abs(delta))}/mo${
                            deltaPct !== null
                              ? ` (${delta > 0 ? '+' : ''}${deltaPct.toFixed(1)}%)`
                              : ''
                          }`}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="border-t border-line pt-3">
        <button
          type="button"
          aria-expanded={showOverrides}
          aria-controls="monthly-overrides-panel"
          onClick={() => setShowOverrides((s) => !s)}
          className="flex w-full items-center justify-between rounded-md px-1 py-1 text-[0.8125rem] font-medium text-ink-secondary hover:text-ink"
        >
          <span>Month-by-month overrides</span>
          {showOverrides ? (
            <ChevronUp className="h-4 w-4 text-ink-muted" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-4 w-4 text-ink-muted" aria-hidden="true" />
          )}
        </button>

        {showOverrides && (
          <div
            id="monthly-overrides-panel"
            className="mt-2 space-y-2 rounded-md border border-line bg-canvas p-2.5"
          >
            <p className="text-xs text-ink-muted">
              Fine-tune a single month or add unpaid leave (LOP) days.
            </p>
            <div className="grid grid-cols-12 gap-1.5 px-1 text-xs font-medium text-ink-muted">
              <span className="col-span-2">Month</span>
              <span className="col-span-4">Basic (₹)</span>
              <span className="col-span-3">HRA (₹)</span>
              <span className="col-span-3">LOP days</span>
            </div>
            <div className="max-h-60 space-y-1 overflow-y-auto overscroll-contain pr-0.5">
              {FY_MONTHS.map((mLabel, idx) => {
                const eff = getEffectiveBaseSalaryForMonth(profile, idx).salary;
                const ov = profile.monthlyOverrides[idx] || {};
                const fullMonth = FY_MONTH_FULL_NAMES[idx];
                return (
                  <div
                    key={mLabel}
                    className="grid grid-cols-12 items-center gap-1.5 rounded-md bg-surface px-1.5 py-1 text-[0.8125rem]"
                  >
                    <span className="col-span-2 font-medium text-ink">{mLabel}</span>
                    <input
                      type="number"
                      min={0}
                      aria-label={`${fullMonth} basic salary override`}
                      placeholder={`${eff.basic}`}
                      value={ov.basic ?? ''}
                      onChange={(e) => {
                        const raw = e.target.value;
                        const val = raw === '' ? undefined : Math.max(0, Number(raw) || 0);
                        onChange((prev) => ({
                          ...prev,
                          monthlyOverrides: {
                            ...prev.monthlyOverrides,
                            [idx]: { ...prev.monthlyOverrides[idx], basic: val },
                          },
                        }));
                      }}
                      className="tabular-nums col-span-4 rounded-md border border-line bg-surface px-1.5 py-1.5 text-base text-ink placeholder:text-ink-muted sm:py-0.5 sm:text-xs"
                    />
                    <input
                      type="number"
                      min={0}
                      aria-label={`${fullMonth} HRA override`}
                      placeholder={`${eff.hra}`}
                      value={ov.hra ?? ''}
                      onChange={(e) => {
                        const raw = e.target.value;
                        const val = raw === '' ? undefined : Math.max(0, Number(raw) || 0);
                        onChange((prev) => ({
                          ...prev,
                          monthlyOverrides: {
                            ...prev.monthlyOverrides,
                            [idx]: { ...prev.monthlyOverrides[idx], hra: val },
                          },
                        }));
                      }}
                      className="tabular-nums col-span-3 rounded-md border border-line bg-surface px-1.5 py-1.5 text-base text-ink placeholder:text-ink-muted sm:py-0.5 sm:text-xs"
                    />
                    <input
                      type="number"
                      min={0}
                      max={31}
                      aria-label={`${fullMonth} unpaid leave days`}
                      placeholder="0"
                      value={ov.lopDays ?? ''}
                      onChange={(e) => {
                        const raw = e.target.value;
                        const val =
                          raw === '' ? undefined : Math.min(31, Math.max(0, Number(raw) || 0));
                        onChange((prev) => ({
                          ...prev,
                          monthlyOverrides: {
                            ...prev.monthlyOverrides,
                            [idx]: { ...prev.monthlyOverrides[idx], lopDays: val },
                          },
                        }));
                      }}
                      className="tabular-nums col-span-3 rounded-md border border-line bg-surface px-1.5 py-1.5 text-base text-ink placeholder:text-ink-muted sm:py-0.5 sm:text-xs"
                    />
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

const StateTaxTab: React.FC<SalaryInputPanelProps> = ({ profile, onChange }) => {
  const sc = profile.stateConfig;
  const slabs = sc.useCustomSlabs ? sc.customSlabs : TAMIL_NADU_DEFAULT_SLABS;

  return (
    <div className="space-y-4">
      <label className="flex cursor-pointer items-center justify-between gap-3 rounded-md border border-warning-line bg-warning-soft/60 px-3 py-2.5">
        <div>
          <p className="text-sm font-medium text-warning">Tamil Nadu professional tax</p>
          <p className="text-xs text-ink-secondary">
            Deducted half-yearly (H1 and H2). Old regime deduction only.
          </p>
        </div>
        <input
          type="checkbox"
          checked={sc.enabled}
          onChange={(e) =>
            onChange((prev) => ({
              ...prev,
              stateConfig: { ...prev.stateConfig, enabled: e.target.checked },
            }))
          }
          className="h-4 w-4 shrink-0 rounded border-warning-line accent-warning"
        />
      </label>

      {sc.enabled && (
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1 block text-[0.8125rem] font-medium text-ink-secondary">
                H1 month (Apr–Sep)
              </span>
              <select
                value={sc.h1DeductionMonth}
                onChange={(e) =>
                  onChange((prev) => ({
                    ...prev,
                    stateConfig: {
                      ...prev.stateConfig,
                      h1DeductionMonth: Number(e.target.value),
                    },
                  }))
                }
                className="w-full rounded-[10px] border border-line-strong bg-surface px-2.5 py-2 text-base text-ink sm:py-1.5 sm:text-sm"
              >
                {[0, 1, 2, 3, 4, 5].map((m) => (
                  <option key={m} value={m}>
                    {FY_MONTH_FULL_NAMES[m]}
                    {m === 4 ? ' (default)' : ''}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="mb-1 block text-[0.8125rem] font-medium text-ink-secondary">
                H2 month (Oct–Mar)
              </span>
              <select
                value={sc.h2DeductionMonth}
                onChange={(e) =>
                  onChange((prev) => ({
                    ...prev,
                    stateConfig: {
                      ...prev.stateConfig,
                      h2DeductionMonth: Number(e.target.value),
                    },
                  }))
                }
                className="w-full rounded-[10px] border border-line-strong bg-surface px-2.5 py-2 text-base text-ink sm:py-1.5 sm:text-sm"
              >
                {[6, 7, 8, 9, 10, 11].map((m) => (
                  <option key={m} value={m}>
                    {FY_MONTH_FULL_NAMES[m]}
                    {m === 9 ? ' (default)' : ''}
                  </option>
                ))}
              </select>
            </label>
          </div>
      <p className="text-xs text-ink-muted">
        H1 = April–September · H2 = October–March. Most TN employers deduct in August and January; change if your payroll uses September and March.
      </p>

          <div className="border-t border-line pt-3">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-[0.8125rem] font-medium text-ink">Half-yearly slabs</span>
              <label className="flex cursor-pointer items-center gap-1.5 text-xs font-medium text-ink-secondary">
                <input
                  type="checkbox"
                  checked={sc.useCustomSlabs}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      stateConfig: {
                        ...prev.stateConfig,
                        useCustomSlabs: e.target.checked,
                        customSlabs:
                          prev.stateConfig.customSlabs.length > 0
                            ? prev.stateConfig.customSlabs
                            : TAMIL_NADU_DEFAULT_SLABS.map((s) => ({ ...s })),
                      },
                    }))
                  }
                  className="h-3.5 w-3.5 accent-accent"
                />
                Edit rates
              </label>
            </div>

            <div className="divide-y divide-line text-[0.8125rem]">
              {slabs.map((slab, idx) => {
                const rangeLabel =
                  slab.max === null
                    ? `Above ${formatINR(slab.min - 1)}`
                    : slab.min === 0
                      ? `Up to ${formatINR(slab.max)}`
                      : `${formatINR(slab.min)} – ${formatINR(slab.max)}`;
                return (
                  <div key={idx} className="flex items-center justify-between gap-2 py-2">
                    <span className="tabular-nums text-ink-secondary">{rangeLabel}</span>
                    {sc.useCustomSlabs ? (
                      <input
                        type="number"
                        min={0}
                        max={2500}
                        aria-label={`Half-yearly PT for ${rangeLabel}`}
                        value={slab.tax}
                        onChange={(e) => {
                          const val = Math.min(2500, Math.max(0, Number(e.target.value) || 0));
                          onChange((prev) => {
                            const updated = [...prev.stateConfig.customSlabs];
                            updated[idx] = { ...updated[idx], tax: val };
                            return {
                              ...prev,
                              stateConfig: { ...prev.stateConfig, customSlabs: updated },
                            };
                          });
                        }}
                        className="tabular-nums w-24 rounded-md border border-line-strong bg-surface px-2 py-1.5 text-right text-base text-ink sm:w-20 sm:py-1 sm:text-[0.8125rem]"
                      />
                    ) : (
                      <span className="tabular-nums font-medium text-ink">
                        {slab.tax === 0 ? 'Nil' : formatINR(slab.tax)}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}
    </div>
  );
};

const ExtrasTab: React.FC<SalaryInputPanelProps> = ({ profile, onChange, onNotifyUndo }) => {
  const addBonus = () => {
    const item: BonusItem = {
      id: crypto.randomUUID(),
      name: 'Performance bonus',
      amount: 50000,
      payoutMonth: 11,
      taxable: true,
    };
    onChange((prev) => ({ ...prev, bonuses: [...prev.bonuses, item] }));
  };

  const addLeave = () => {
    const item: LeaveEncashmentItem = {
      id: crypto.randomUUID(),
      label: 'Earned leave',
      days: 10,
      rateBasis: 'basic30',
      customDailyRate: 2000,
      payoutMonth: 11,
      isRetirement: false,
    };
    onChange((prev) => ({ ...prev, leaveEncashments: [...prev.leaveEncashments, item] }));
  };

  const addMisc = () => {
    const item: MiscBenefitItem = {
      id: crypto.randomUUID(),
      name: 'Benefit',
      amount: 10000,
      frequency: 'one-time',
      payoutMonth: 5,
      taxability: 'taxable',
      taxablePortion: 10000,
    };
    onChange((prev) => ({ ...prev, miscBenefits: [...prev.miscBenefits, item] }));
  };

  const supplementaryTaxes = profile.supplementaryTaxes ?? [];

  const getMonthSuppTax = (monthIndex: number) =>
    supplementaryTaxes
      .filter((st) => st.payoutMonth === monthIndex)
      .reduce((sum, st) => sum + Math.max(0, Math.round(st.amount || 0)), 0);

  const setMonthSuppTax = (monthIndex: number, raw: string) => {
    const val = raw === '' ? 0 : Math.max(0, Math.round(Number(raw) || 0));
    onChange((prev) => {
      const existing = prev.supplementaryTaxes ?? [];
      const others = existing.filter((st) => st.payoutMonth !== monthIndex);
      if (val <= 0) {
        return { ...prev, supplementaryTaxes: others };
      }
      const firstForMonth = existing.find((st) => st.payoutMonth === monthIndex);
      const updatedItem: SupplementaryTaxItem = firstForMonth
        ? { ...firstForMonth, amount: val }
        : {
            id: crypto.randomUUID(),
            label: 'Supplementary tax',
            amount: val,
            payoutMonth: monthIndex,
          };
      return { ...prev, supplementaryTaxes: [...others, updatedItem] };
    });
  };

  const hasAnyMonthlyTaxEntry = FY_MONTHS.some((_, idx) => {
    const ov = profile.monthlyOverrides[idx];
    return (
      (typeof ov?.tdsActual === 'number' && Number.isFinite(ov.tdsActual)) ||
      getMonthSuppTax(idx) > 0
    );
  });

  const clearMonthlyTaxEntries = () => {
    const snapshot = profile;
    onChange((prev) => {
      const nextOverrides: TaxProfile['monthlyOverrides'] = {};
      for (const [k, v] of Object.entries(prev.monthlyOverrides)) {
        const idx = Number(k);
        const { tdsActual: _removed, ...rest } = v;
        if (Object.keys(rest).length > 0) {
          nextOverrides[idx] = rest;
        }
      }
      return { ...prev, monthlyOverrides: nextOverrides, supplementaryTaxes: [] };
    });
    onNotifyUndo?.('Cleared monthly tax entries.', snapshot);
  };

  const extrasBonusTotal = profile.bonuses.reduce(
    (s, b) => s + Math.max(0, Math.round(b.amount || 0)) * (b.payoutMonth === 'monthly' ? 12 : 1),
    0
  );
  const extrasMiscTotal = profile.miscBenefits.reduce(
    (s, mb) => s + Math.max(0, Math.round(mb.amount || 0)) * (mb.frequency === 'monthly' ? 12 : 1),
    0
  );
  const extrasActualTdsTotal = FY_MONTHS.reduce((s, _, idx) => {
    const ov = profile.monthlyOverrides[idx];
    const t = typeof ov?.tdsActual === 'number' && Number.isFinite(ov.tdsActual) ? Math.max(0, ov.tdsActual) : 0;
    return s + t + getMonthSuppTax(idx);
  }, 0);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3 text-[0.8125rem]">
        <span className="text-ink-secondary">
          Bonuses &amp; perks:{' '}
          <strong className="tabular-nums font-semibold text-ink">
            {formatINR(extrasBonusTotal + extrasMiscTotal)}
          </strong>
        </span>
        <span className="text-ink-secondary">
          Actual TDS + supp.:{' '}
          <strong className="tabular-nums font-semibold text-positive">
            {formatINR(extrasActualTdsTotal)}
          </strong>
        </span>
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-ink">Bonuses</h3>
          <button
            type="button"
            onClick={addBonus}
            className="inline-flex items-center gap-1 rounded-md bg-accent px-2.5 py-1 text-[0.8125rem] font-medium text-white transition hover:bg-accent-hover"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" /> Add
          </button>
        </div>

        {profile.bonuses.length === 0 ? (
          <p className="rounded-md border border-dashed border-line py-3 text-center text-[0.8125rem] text-ink-muted">
            No bonuses yet. Click Add to include variable pay.
          </p>
        ) : (
          <div className="space-y-2">
            {profile.bonuses.map((b) => (
              <div
                key={b.id}
                className="space-y-2 rounded-md border border-line bg-canvas p-2.5"
              >
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    aria-label="Bonus name"
                    placeholder="Annual bonus"
                    value={b.name}
                    onChange={(e) =>
                      onChange((prev) => ({
                        ...prev,
                        bonuses: prev.bonuses.map((x) =>
                          x.id === b.id ? { ...x, name: e.target.value } : x
                        ),
                      }))
                    }
                    className="w-full rounded-[10px] border border-line-strong bg-surface px-2.5 py-2 text-base font-medium text-ink placeholder:text-ink-muted sm:py-1.5 sm:text-sm"
                  />
                  <button
                    type="button"
                    aria-label={`Delete bonus ${b.name || 'item'}`}
                    onClick={() => {
                      const snapshot = profile;
                      onChange((prev) => ({
                        ...prev,
                        bonuses: prev.bonuses.filter((x) => x.id !== b.id),
                      }));
                      onNotifyUndo?.(`Removed ${b.name || 'bonus'}.`, snapshot);
                    }}
                    className="rounded p-1 text-ink-muted hover:bg-danger-soft hover:text-danger"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <NumberField
                    label="Amount"
                    value={b.amount}
                    step={1000}
                    onChange={(v) =>
                      onChange((prev) => ({
                        ...prev,
                        bonuses: prev.bonuses.map((x) =>
                          x.id === b.id ? { ...x, amount: Math.max(0, v) } : x
                        ),
                      }))
                    }
                  />
                  <label className="block">
                    <span className="mb-1 block text-[0.8125rem] font-medium text-ink-secondary">
                      Payout
                    </span>
                    <select
                      value={b.payoutMonth}
                      onChange={(e) => {
                        const raw = e.target.value;
                        onChange((prev) => ({
                          ...prev,
                          bonuses: prev.bonuses.map((x) =>
                            x.id === b.id
                              ? { ...x, payoutMonth: raw === 'monthly' ? 'monthly' : Number(raw) }
                              : x
                          ),
                        }));
                      }}
                      className="w-full rounded-[10px] border border-line-strong bg-surface px-2.5 py-2 text-base text-ink sm:py-1.5 sm:text-sm"
                    >
                      <option value="monthly">Every month</option>
                      {FY_MONTH_FULL_NAMES.map((m, idx) => (
                        <option key={m} value={idx}>
                          {m}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                <label className="flex cursor-pointer items-center gap-2 text-[0.8125rem] text-ink-secondary">
                  <input
                    type="checkbox"
                    checked={b.taxable}
                    onChange={(e) =>
                      onChange((prev) => ({
                        ...prev,
                        bonuses: prev.bonuses.map((x) =>
                          x.id === b.id ? { ...x, taxable: e.target.checked } : x
                        ),
                      }))
                    }
                    className="h-3.5 w-3.5 accent-accent"
                  />
                  Taxable
                </label>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="space-y-2 border-t border-line pt-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-ink">Leave encashment</h3>
          <button
            type="button"
            onClick={addLeave}
            className="inline-flex items-center gap-1 rounded-md bg-accent px-2.5 py-1 text-[0.8125rem] font-medium text-white transition hover:bg-accent-hover"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" /> Add
          </button>
        </div>

        {profile.leaveEncashments.length === 0 ? (
          <p className="rounded-md border border-dashed border-line py-3 text-center text-[0.8125rem] text-ink-muted">
            No leave encashment yet. Click Add to calculate by days.
          </p>
        ) : (
          <div className="space-y-2">
            {profile.leaveEncashments.map((le) => {
              const preview = calculateLeaveEncashment(le, profile.salary);
              return (
                <div
                  key={le.id}
                  className="space-y-2 rounded-md border border-line bg-canvas p-2.5"
                >
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      aria-label="Leave encashment label"
                      placeholder="Earned leave"
                      value={le.label}
                      onChange={(e) =>
                        onChange((prev) => ({
                          ...prev,
                          leaveEncashments: prev.leaveEncashments.map((x) =>
                            x.id === le.id ? { ...x, label: e.target.value } : x
                          ),
                        }))
                      }
                      className="w-full rounded-[10px] border border-line-strong bg-surface px-2.5 py-2 text-base font-medium text-ink placeholder:text-ink-muted sm:py-1.5 sm:text-sm"
                    />
                    <button
                      type="button"
                      aria-label={`Delete leave encashment ${le.label || 'item'}`}
                      onClick={() => {
                        const snapshot = profile;
                        onChange((prev) => ({
                          ...prev,
                          leaveEncashments: prev.leaveEncashments.filter((x) => x.id !== le.id),
                        }));
                        onNotifyUndo?.(`Removed ${le.label || 'leave encashment'}.`, snapshot);
                      }}
                      className="rounded p-1 text-ink-muted hover:bg-danger-soft hover:text-danger"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <NumberField
                      label="Days"
                      prefix=""
                      step={1}
                      value={le.days}
                      onChange={(v) =>
                        onChange((prev) => ({
                          ...prev,
                          leaveEncashments: prev.leaveEncashments.map((x) =>
                            x.id === le.id ? { ...x, days: Math.max(0, v) } : x
                          ),
                        }))
                      }
                    />
                    <label className="block">
                      <span className="mb-1 block text-[0.8125rem] font-medium text-ink-secondary">
                        Month
                      </span>
                      <select
                        value={le.payoutMonth}
                        onChange={(e) =>
                          onChange((prev) => ({
                            ...prev,
                            leaveEncashments: prev.leaveEncashments.map((x) =>
                              x.id === le.id ? { ...x, payoutMonth: Number(e.target.value) } : x
                            ),
                          }))
                        }
                        className="w-full rounded-[10px] border border-line-strong bg-surface px-2.5 py-2 text-base text-ink sm:py-1.5 sm:text-sm"
                      >
                        {FY_MONTH_FULL_NAMES.map((m, idx) => (
                          <option key={m} value={idx}>
                            {m}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  <div
                    role="group"
                    aria-label="Leave encashment daily rate basis"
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
                        aria-pressed={le.rateBasis === opt.id}
                        onClick={() =>
                          onChange((prev) => ({
                            ...prev,
                            leaveEncashments: prev.leaveEncashments.map((x) =>
                              x.id === le.id ? { ...x, rateBasis: opt.id } : x
                            ),
                          }))
                        }
                        className={`rounded-md border px-1.5 py-1 text-xs font-medium transition ${
                          le.rateBasis === opt.id
                            ? 'border-accent bg-accent-soft text-accent'
                            : 'border-line bg-surface text-ink-secondary hover:border-line-strong'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  {le.rateBasis === 'custom' && (
                    <NumberField
                      label="Daily rate"
                      value={le.customDailyRate}
                      step={100}
                      onChange={(v) =>
                        onChange((prev) => ({
                          ...prev,
                          leaveEncashments: prev.leaveEncashments.map((x) =>
                            x.id === le.id ? { ...x, customDailyRate: Math.max(0, v) } : x
                          ),
                        }))
                      }
                    />
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <label className="flex cursor-pointer items-center gap-1.5 text-ink-secondary">
                      <input
                        type="checkbox"
                        checked={le.isRetirement}
                        onChange={(e) =>
                          onChange((prev) => ({
                            ...prev,
                            leaveEncashments: prev.leaveEncashments.map((x) =>
                              x.id === le.id ? { ...x, isRetirement: e.target.checked } : x
                            ),
                          }))
                        }
                        className="h-3.5 w-3.5 accent-accent"
                      />
                      Retirement (Sec 10(10AA) exempt)
                    </label>
                    <span className="tabular-nums text-ink-secondary">
                      {formatINR(preview.dailyRate)}/d →{' '}
                      <strong className="font-semibold text-ink">
                        {formatINR(preview.grossAmount)}
                      </strong>
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="space-y-2 border-t border-line pt-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-ink">Other benefits</h3>
          <button
            type="button"
            onClick={addMisc}
            className="inline-flex items-center gap-1 rounded-md bg-accent px-2.5 py-1 text-[0.8125rem] font-medium text-white transition hover:bg-accent-hover"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" /> Add
          </button>
        </div>

        {profile.miscBenefits.length === 0 ? (
          <p className="rounded-md border border-dashed border-line py-3 text-center text-[0.8125rem] text-ink-muted">
            No extra benefits yet. Click Add for reimbursements or perks.
          </p>
        ) : (
          <div className="space-y-2">
            {profile.miscBenefits.map((mb) => (
              <div
                key={mb.id}
                className="space-y-2 rounded-md border border-line bg-canvas p-2.5"
              >
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    aria-label="Benefit name"
                    placeholder="Internet allowance"
                    value={mb.name}
                    onChange={(e) =>
                      onChange((prev) => ({
                        ...prev,
                        miscBenefits: prev.miscBenefits.map((x) =>
                          x.id === mb.id ? { ...x, name: e.target.value } : x
                        ),
                      }))
                    }
                    className="w-full rounded-[10px] border border-line-strong bg-surface px-2.5 py-2 text-base font-medium text-ink placeholder:text-ink-muted sm:py-1.5 sm:text-sm"
                  />
                  <button
                    type="button"
                    aria-label={`Delete benefit ${mb.name || 'item'}`}
                    onClick={() => {
                      const snapshot = profile;
                      onChange((prev) => ({
                        ...prev,
                        miscBenefits: prev.miscBenefits.filter((x) => x.id !== mb.id),
                      }));
                      onNotifyUndo?.(`Removed ${mb.name || 'benefit'}.`, snapshot);
                    }}
                    className="rounded p-1 text-ink-muted hover:bg-danger-soft hover:text-danger"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <NumberField
                    label="Amount"
                    value={mb.amount}
                    step={500}
                    onChange={(v) => {
                      const nextAmount = Math.max(0, v);
                      onChange((prev) => ({
                        ...prev,
                        miscBenefits: prev.miscBenefits.map((x) =>
                          x.id === mb.id
                            ? {
                                ...x,
                                amount: nextAmount,
                                taxablePortion: Math.min(x.taxablePortion, nextAmount),
                              }
                            : x
                        ),
                      }));
                    }}
                  />
                  <label className="block">
                    <span className="mb-1 block text-[0.8125rem] font-medium text-ink-secondary">
                      Frequency
                    </span>
                    <select
                      value={mb.frequency === 'monthly' ? 'monthly' : mb.payoutMonth}
                      onChange={(e) => {
                        const raw = e.target.value;
                        onChange((prev) => ({
                          ...prev,
                          miscBenefits: prev.miscBenefits.map((x) =>
                            x.id === mb.id
                              ? {
                                  ...x,
                                  frequency: raw === 'monthly' ? 'monthly' : 'one-time',
                                  payoutMonth: raw === 'monthly' ? 0 : Number(raw),
                                }
                              : x
                          ),
                        }));
                      }}
                      className="w-full rounded-[10px] border border-line-strong bg-surface px-2.5 py-2 text-base text-ink sm:py-1.5 sm:text-sm"
                    >
                      <option value="monthly">Every month</option>
                      {FY_MONTH_FULL_NAMES.map((m, idx) => (
                        <option key={m} value={idx}>
                          {m}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <label className="block">
                    <span className="mb-1 block text-[0.8125rem] font-medium text-ink-secondary">
                      Tax treatment
                    </span>
                    <select
                      value={mb.taxability}
                      onChange={(e) =>
                        onChange((prev) => ({
                          ...prev,
                          miscBenefits: prev.miscBenefits.map((x) =>
                            x.id === mb.id
                              ? {
                                  ...x,
                                  taxability: e.target.value as MiscBenefitItem['taxability'],
                                }
                              : x
                          ),
                        }))
                      }
                      className="w-full rounded-[10px] border border-line-strong bg-surface px-2.5 py-2 text-base text-ink sm:py-1.5 sm:text-sm"
                    >
                      <option value="taxable">Taxable</option>
                      <option value="exempt">Exempt</option>
                      <option value="partial">Partially taxable</option>
                    </select>
                  </label>

                  {mb.taxability === 'partial' && (
                    <NumberField
                      label="Taxable amount"
                      value={mb.taxablePortion}
                      max={mb.amount}
                      hint={`Max ${formatINR(mb.amount)}`}
                      step={500}
                      onChange={(v) =>
                        onChange((prev) => ({
                          ...prev,
                          miscBenefits: prev.miscBenefits.map((x) =>
                            x.id === mb.id
                              ? { ...x, taxablePortion: Math.max(0, v) }
                              : x
                          ),
                        }))
                      }
                    />
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="space-y-2 border-t border-line pt-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-ink">
              Monthly tax paid (TDS &amp; supplementary)
            </h3>
            <p className="text-xs text-ink-muted">
              Enter values for credited months. Leave future months blank to auto-project them.
            </p>
          </div>
          {hasAnyMonthlyTaxEntry && (
            <button
              type="button"
              onClick={clearMonthlyTaxEntries}
              className="shrink-0 rounded-md px-2 py-1 text-xs font-medium text-ink-secondary hover:bg-danger-soft hover:text-danger"
            >
              Clear
            </button>
          )}
        </div>

        <div className="space-y-1.5 rounded-md border border-line bg-canvas p-2.5">
          <div className="grid grid-cols-12 gap-1.5 px-1 text-xs font-medium text-ink-muted">
            <span className="col-span-2">Month</span>
            <span className="col-span-5">Income tax (₹)</span>
            <span className="col-span-5">Supp. tax (₹)</span>
          </div>
          <div className="max-h-72 space-y-1 overflow-y-auto overscroll-contain pr-0.5">
            {FY_MONTHS.map((mLabel, idx) => {
              const fullMonth = FY_MONTH_FULL_NAMES[idx];
              const ov = profile.monthlyOverrides[idx] || {};
              const suppVal = getMonthSuppTax(idx);
              const isCredited =
                typeof ov.tdsActual === 'number' && Number.isFinite(ov.tdsActual);

              return (
                <div
                  key={mLabel}
                  className="grid grid-cols-12 items-center gap-1.5 rounded-md bg-surface px-1.5 py-1 text-[0.8125rem]"
                >
                  <span
                    className={`col-span-2 font-medium ${
                      isCredited || suppVal > 0 ? 'text-ink' : 'text-ink-muted'
                    }`}
                  >
                    {mLabel}
                  </span>
                  <input
                    type="number"
                    min={0}
                    aria-label={`${fullMonth} actual income tax TDS`}
                    placeholder="Auto"
                    value={ov.tdsActual ?? ''}
                    onChange={(e) => {
                      const raw = e.target.value;
                      const val =
                        raw === '' ? undefined : Math.max(0, Math.round(Number(raw) || 0));
                      onChange((prev) => ({
                        ...prev,
                        monthlyOverrides: {
                          ...prev.monthlyOverrides,
                          [idx]: { ...prev.monthlyOverrides[idx], tdsActual: val },
                        },
                      }));
                    }}
                    className="tabular-nums col-span-5 rounded-md border border-line bg-surface px-2 py-2 text-base text-ink placeholder:text-ink-muted sm:py-1 sm:text-[0.8125rem]"
                  />
                  <input
                    type="number"
                    min={0}
                    aria-label={`${fullMonth} supplementary tax`}
                    placeholder="0"
                    value={suppVal > 0 ? suppVal : ''}
                    onChange={(e) => setMonthSuppTax(idx, e.target.value)}
                    className="tabular-nums col-span-5 rounded-md border border-line bg-surface px-2 py-2 text-base text-ink placeholder:text-ink-muted sm:py-1 sm:text-[0.8125rem]"
                  />
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};

const DeductionsTab: React.FC<SalaryInputPanelProps> = ({ profile, onChange }) => {
  const d = profile.deductions;
  const [showMore, setShowMore] = useState(
    d.annualRentPaid > 0 ||
      d.homeLoanInterest24b > 0 ||
      d.ltaExemption > 0 ||
      d.section80E > 0 ||
      d.section80G > 0 ||
      d.section80TT > 0 ||
      d.otherExemptAllowances > 0 ||
      d.otherDeductions80 > 0
  );

  const updateDed = <K extends keyof TaxProfile['deductions']>(
    key: K,
    val: TaxProfile['deductions'][K]
  ) =>
    onChange((prev) => ({
      ...prev,
      deductions: { ...prev.deductions, [key]: val },
    }));

  const estPf = FY_MONTHS.reduce((sum, _, idx) => {
    const eff = getEffectiveBaseSalaryForMonth(profile, idx).salary;
    const ov = profile.monthlyOverrides[idx] || {};
    const rawBasic = ov.basic ?? eff.basic;
    const rawDa = ov.da ?? eff.da;
    const totalDays = ov.totalDaysInMonth && ov.totalDaysInMonth > 0 ? ov.totalDaysInMonth : 30;
    const lopDays = Math.min(Math.max(0, ov.lopDays || 0), totalDays);
    const ratio = (totalDays - lopDays) / totalDays;
    return (
      sum +
      computeEmployeePf(
        Math.round(rawBasic * ratio) + Math.round(rawDa * ratio),
        profile.pfMode,
        profile.pfCustomPercent,
        profile.pfCustomAmount
      )
    );
  }, 0);

  const raw80C = d.section80C + (d.includeEmployeePfIn80C ? estPf : 0);
  const capped80C = Math.min(raw80C, SECTION_80C_CAP);

  return (
    <div className="space-y-4">
      <div className="space-y-2 rounded-md border border-line bg-accent-soft/50 p-3">
        <p className="text-xs font-semibold text-accent">Both regimes</p>
        <NumberField
          label="Employer NPS"
          prefix=""
          suffix="%"
          hint="Max 14% new, 10% old"
          min={0}
          max={14}
          step={0.5}
          value={d.employerNpsPercent}
          onChange={(v) => updateDed('employerNpsPercent', Math.min(14, Math.max(0, v)))}
        />
      </div>

      <div className="space-y-3 border-t border-line pt-4">
        <div className="flex items-center justify-between gap-2">
          <p className="text-[0.8125rem] font-semibold text-ink">Old regime tax savers</p>
          <span className="tabular-nums text-xs font-medium text-positive">
            80C: {formatINR(capped80C)} / ₹1,50,000
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <NumberField
            label="Section 80C"
            hint="Cap ₹1.5L"
            value={d.section80C}
            step={5000}
            onChange={(v) => updateDed('section80C', Math.max(0, v))}
          />
          <NumberField
            label="NPS self (80CCD(1B))"
            hint={`${formatINR(Math.min(d.section80CCD1B, SECTION_80CCD1B_CAP))} / ₹50k`}
            value={d.section80CCD1B}
            step={5000}
            onChange={(v) => updateDed('section80CCD1B', Math.max(0, v))}
          />
        </div>

        <label className="flex cursor-pointer items-center gap-2 text-[0.8125rem] text-ink-secondary">
          <input
            type="checkbox"
            checked={d.includeEmployeePfIn80C}
            onChange={(e) => updateDed('includeEmployeePfIn80C', e.target.checked)}
            className="h-3.5 w-3.5 accent-accent"
          />
          Include employee PF (~{formatINR(estPf)}) in 80C
        </label>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <NumberField
            label="80D self"
            hint={d.section80DSelfSenior ? 'Cap ₹50k' : 'Cap ₹25k'}
            value={d.section80DSelf}
            step={1000}
            onChange={(v) => updateDed('section80DSelf', Math.max(0, v))}
          />
          <NumberField
            label="80D parents"
            hint={d.section80DParentsSenior ? 'Cap ₹50k' : 'Cap ₹25k'}
            value={d.section80DParents}
            step={1000}
            onChange={(v) => updateDed('section80DParents', Math.max(0, v))}
          />
        </div>

        <div className="flex flex-wrap gap-4 text-[0.8125rem] text-ink-secondary">
          <label className="flex cursor-pointer items-center gap-1.5">
            <input
              type="checkbox"
              checked={d.section80DSelfSenior}
              onChange={(e) => updateDed('section80DSelfSenior', e.target.checked)}
              className="h-3.5 w-3.5 accent-accent"
            />
            Self 60+
          </label>
          <label className="flex cursor-pointer items-center gap-1.5">
            <input
              type="checkbox"
              checked={d.section80DParentsSenior}
              onChange={(e) => updateDed('section80DParentsSenior', e.target.checked)}
              className="h-3.5 w-3.5 accent-accent"
            />
            Parents 60+
          </label>
        </div>
      </div>

      <div className="border-t border-line pt-3">
        <button
          type="button"
          aria-expanded={showMore}
          aria-controls="more-deductions-panel"
          onClick={() => setShowMore((v) => !v)}
          className="flex w-full items-center justify-between rounded-md px-1 py-1 text-[0.8125rem] font-medium text-ink-secondary hover:text-ink"
        >
          <span>Housing and other deductions</span>
          {showMore ? (
            <ChevronUp className="h-4 w-4 text-ink-muted" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-4 w-4 text-ink-muted" aria-hidden="true" />
          )}
        </button>

        {showMore && (
          <div
            id="more-deductions-panel"
            className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2"
          >
            <NumberField
              label="Annual rent paid"
              value={d.annualRentPaid}
              step={1000}
              onChange={(v) => updateDed('annualRentPaid', Math.max(0, v))}
            />
            <NumberField
              label="Home loan interest (24b)"
              hint={`Self-occupied · ${formatINR(Math.min(d.homeLoanInterest24b, SECTION_24B_CAP))} / ₹2L`}
              value={d.homeLoanInterest24b}
              step={5000}
              onChange={(v) => updateDed('homeLoanInterest24b', Math.max(0, v))}
            />
            <NumberField
              label="LTA (Leave travel)"
              value={d.ltaExemption}
              step={1000}
              onChange={(v) => updateDed('ltaExemption', Math.max(0, v))}
            />
            <NumberField
              label="Education loan (80E)"
              hint="Interest only"
              value={d.section80E}
              step={1000}
              onChange={(v) => updateDed('section80E', Math.max(0, v))}
            />
            <NumberField
              label="Donations (80G)"
              hint="Eligible charity"
              value={d.section80G}
              step={1000}
              onChange={(v) => updateDed('section80G', Math.max(0, v))}
            />
            <NumberField
              label={profile.ageGroup === 'below60' ? 'Savings interest (80TTA)' : 'Deposit interest (80TTB)'}
              hint={profile.ageGroup === 'below60' ? 'Cap ₹10k' : 'Cap ₹50k'}
              value={d.section80TT}
              step={500}
              onChange={(v) => updateDed('section80TT', Math.max(0, v))}
            />
            <NumberField
              label="Other exempt pay"
              value={d.otherExemptAllowances}
              step={500}
              onChange={(v) => updateDed('otherExemptAllowances', Math.max(0, v))}
            />
            <NumberField
              label="Other 80 deductions"
              value={d.otherDeductions80}
              step={500}
              onChange={(v) => updateDed('otherDeductions80', Math.max(0, v))}
            />
          </div>
        )}
      </div>
    </div>
  );
};
