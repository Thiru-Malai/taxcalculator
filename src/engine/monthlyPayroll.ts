import { calculateRegimeTax } from './incomeTax';
import { calculateLeaveEncashment } from './leaveEncashment';
import { getStateTaxPlugin } from './stateTaxRules';
import { calculateForwardStip, resolveStipAnnualBasePay } from './stip';
import {
  AnnualCalculationResult,
  FY_MONTH_FULL_NAMES,
  FY_MONTHS,
  MonthlySalaryComponents,
  MonthPayrollRow,
  SalaryRevision,
  TaxProfile,
} from './types';

export function sumSalaryComponents(salary: MonthlySalaryComponents): number {
  return (
    salary.basic +
    salary.hra +
    salary.specialAllowance +
    salary.coreAllowance +
    salary.conveyanceAllowance +
    salary.da +
    salary.otherFixed
  );
}

export function applyHikePercent(
  base: MonthlySalaryComponents,
  percent: number
): MonthlySalaryComponents {
  const factor = 1 + Math.max(-100, percent) / 100;
  return {
    basic: Math.round(base.basic * factor),
    hra: Math.round(base.hra * factor),
    specialAllowance: Math.round(base.specialAllowance * factor),
    coreAllowance: Math.round(base.coreAllowance * factor),
    conveyanceAllowance: Math.round(base.conveyanceAllowance * factor),
    da: Math.round(base.da * factor),
    otherFixed: Math.round(base.otherFixed * factor),
  };
}

/**
 * Resolves the effective base monthly salary for a given FY month (0 = Apr .. 11 = Mar)
 * by applying salary revisions in chronological order up to that month.
 * Revisions with hikePercent auto-calculate from the salary active before them.
 * If multiple revisions share the same effectiveMonth, the later entry wins.
 */
export function getEffectiveBaseSalaryForMonth(
  profile: Pick<TaxProfile, 'salary' | 'salaryRevisions'>,
  monthIndex: number
): {
  salary: MonthlySalaryComponents;
  revision?: SalaryRevision;
  revisionStartsThisMonth: boolean;
} {
  const revisions = profile.salaryRevisions || [];
  if (revisions.length === 0) {
    return { salary: profile.salary, revision: undefined, revisionStartsThisMonth: false };
  }

  // Pick the winning revision per month (latest entry wins ties within the same month)
  const winningByMonth = new Map<number, SalaryRevision>();
  for (const rev of revisions) {
    if (rev.effectiveMonth >= 0 && rev.effectiveMonth <= monthIndex) {
      winningByMonth.set(rev.effectiveMonth, rev);
    }
  }

  const orderedMonths = Array.from(winningByMonth.keys()).sort((a, b) => a - b);
  let currentSalary: MonthlySalaryComponents = profile.salary;
  let lastRevision: SalaryRevision | undefined;

  for (const m of orderedMonths) {
    const rev = winningByMonth.get(m)!;
    currentSalary =
      typeof rev.hikePercent === 'number' && Number.isFinite(rev.hikePercent)
        ? applyHikePercent(currentSalary, rev.hikePercent)
        : rev.salary;
    lastRevision = rev;
  }

  return {
    salary: currentSalary,
    revision: lastRevision,
    revisionStartsThisMonth: lastRevision !== undefined && lastRevision.effectiveMonth === monthIndex,
  };
}

export function computeEmployeePf(
  basicPlusDa: number,
  pfMode: TaxProfile['pfMode'],
  customPercent: number,
  customAmount: number
): number {
  switch (pfMode) {
    case 'none':
      return 0;
    case 'capped1800':
      return Math.min(1800, Math.round(basicPlusDa * 0.12));
    case 'percent12':
      return Math.round(basicPlusDa * 0.12);
    case 'customPercent':
      return Math.round(basicPlusDa * (Math.max(0, customPercent) / 100));
    case 'customAmount':
      return Math.max(0, Math.round(customAmount));
  }
}

export function calculateAnnualPayrollAndTax(profile: TaxProfile): AnnualCalculationResult {
  const plugin = getStateTaxPlugin(profile.stateConfig.stateCode);
  const slabsToUse =
    profile.stateConfig.useCustomSlabs && profile.stateConfig.customSlabs.length > 0
      ? profile.stateConfig.customSlabs
      : plugin.defaultSlabs;

  const months: MonthPayrollRow[] = [];

  for (let i = 0; i < 12; i++) {
    const eff = getEffectiveBaseSalaryForMonth(profile, i);
    const ov = profile.monthlyOverrides[i] || {};
    const rawTdsActual =
      typeof ov.tdsActual === 'number' && Number.isFinite(ov.tdsActual)
        ? Math.max(0, Math.round(ov.tdsActual))
        : undefined;
    const rawBasic = ov.basic ?? eff.salary.basic;
    const rawHra = ov.hra ?? eff.salary.hra;
    const rawSpecial = ov.specialAllowance ?? eff.salary.specialAllowance;
    const rawCore = ov.coreAllowance ?? eff.salary.coreAllowance;
    const rawConveyance = ov.conveyanceAllowance ?? eff.salary.conveyanceAllowance;
    const rawDa = ov.da ?? eff.salary.da;
    const rawOther = ov.otherFixed ?? eff.salary.otherFixed;

    const totalDays = ov.totalDaysInMonth && ov.totalDaysInMonth > 0 ? ov.totalDaysInMonth : 30;
    const lopDays = Math.min(Math.max(0, ov.lopDays || 0), totalDays);
    const payRatio = (totalDays - lopDays) / totalDays;

    const basic = Math.round(rawBasic * payRatio);
    const hra = Math.round(rawHra * payRatio);
    const specialAllowance = Math.round(rawSpecial * payRatio);
    const coreAllowance = Math.round(rawCore * payRatio);
    const conveyanceAllowance = Math.round(rawConveyance * payRatio);
    const da = Math.round(rawDa * payRatio);
    const otherFixed = Math.round(rawOther * payRatio);

    const unadjustedGross =
      rawBasic + rawHra + rawSpecial + rawCore + rawConveyance + rawDa + rawOther;
    const baseGross =
      basic + hra + specialAllowance + coreAllowance + conveyanceAllowance + da + otherFixed;
    const lopDeduction = Math.max(0, unadjustedGross - baseGross);

    const events: string[] = [];
    if (eff.revisionStartsThisMonth && eff.revision) {
      events.push(`Revision: ${eff.revision.label.trim() || 'Promotion'}`);
    }
    if (lopDays > 0) {
      events.push(`LOP: ${lopDays}d`);
    }
    if (rawTdsActual !== undefined) {
      events.push('TDS: Actual');
    }

    // Bonuses
    let bonusGross = 0;
    let bonusTaxable = 0;
    for (const b of profile.bonuses) {
      if (b.payoutMonth === 'monthly' || b.payoutMonth === i) {
        const amt = Math.max(0, Math.round(b.amount || 0));
        if (amt > 0) {
          bonusGross += amt;
          if (b.taxable) bonusTaxable += amt;
          if (b.payoutMonth !== 'monthly') {
            events.push(`Bonus: ${b.name || 'Bonus'}`);
          }
        }
      }
    }

    // Leave Encashment
    let leaveEncashmentGross = 0;
    let leaveEncashmentTaxable = 0;
    for (const le of profile.leaveEncashments) {
      if (le.payoutMonth === i && le.days > 0) {
        const calc = calculateLeaveEncashment(le, {
          basic: rawBasic,
          hra: rawHra,
          specialAllowance: rawSpecial,
          coreAllowance: rawCore,
          conveyanceAllowance: rawConveyance,
          da: rawDa,
          otherFixed: rawOther,
        });
        leaveEncashmentGross += calc.grossAmount;
        leaveEncashmentTaxable += calc.taxableAmount;
        events.push(`Leave: ${le.days}d`);
      }
    }

    // Miscellaneous Benefits
    let miscBenefitGross = 0;
    let miscBenefitTaxable = 0;
    for (const mb of profile.miscBenefits) {
      if (mb.frequency === 'monthly' || mb.payoutMonth === i) {
        const amt = Math.max(0, Math.round(mb.amount || 0));
        if (amt > 0) {
          miscBenefitGross += amt;
          if (mb.taxability === 'taxable') {
            miscBenefitTaxable += amt;
          } else if (mb.taxability === 'partial') {
            miscBenefitTaxable += Math.min(amt, Math.max(0, Math.round(mb.taxablePortion || 0)));
          }
          if (mb.frequency === 'one-time') {
            events.push(`Benefit: ${mb.name || 'Misc'}`);
          }
        }
      }
    }

    // Supplementary tax (extra TDS withheld in a specific month)
    let supplementaryTax = 0;
    for (const st of profile.supplementaryTaxes || []) {
      if (st.payoutMonth === i) {
        const amt = Math.max(0, Math.round(st.amount || 0));
        if (amt > 0) {
          supplementaryTax += amt;
          events.push(`Supp. tax: ${st.label.trim() || 'Extra TDS'}`);
        }
      }
    }

    const totalGross = baseGross + bonusGross + leaveEncashmentGross + miscBenefitGross;
    const employeePf = computeEmployeePf(
      basic + da,
      profile.pfMode,
      profile.pfCustomPercent,
      profile.pfCustomAmount
    );

    months.push({
      monthIndex: i,
      monthLabel: FY_MONTHS[i],
      monthFullName: FY_MONTH_FULL_NAMES[i],
      basic,
      hra,
      specialAllowance,
      coreAllowance,
      conveyanceAllowance,
      da,
      otherFixed,
      baseGross,
      lopDeduction,
      bonusGross,
      bonusTaxable,
      stipGross: 0,
      leaveEncashmentGross,
      leaveEncashmentTaxable,
      miscBenefitGross,
      miscBenefitTaxable,
      totalGross,
      employeePf,
      professionalTax: 0,
      supplementaryTax,
      tdsIsActual: rawTdsActual !== undefined,
      estimatedTdsNew: rawTdsActual ?? 0,
      estimatedTdsOld: rawTdsActual ?? 0,
      netInHandNew: 0,
      netInHandOld: 0,
      salaryRevisionApplied: eff.revisionStartsThisMonth,
      events,
    });
  }

  // STIP (once-a-year taxable variable pay, defaulting to March)
  let stipGrossTotal = 0;
  if (profile.stip?.enabled) {
    const autoBase = resolveStipAnnualBasePay(
      profile.stip.baseBasis,
      months,
      profile.stip.manualAnnualBasePay
    );
    const stipAmount = profile.stip.useManualAmount
      ? Math.max(0, Math.round(profile.stip.manualGrossAmount || 0))
      : calculateForwardStip(profile.stip, autoBase).grossStipAmount;
    if (stipAmount > 0) {
      const stipIdx = Math.min(11, Math.max(0, Math.round(profile.stip.payoutMonth ?? 11)));
      months[stipIdx].stipGross += stipAmount;
      months[stipIdx].totalGross += stipAmount;
      months[stipIdx].events.push('STIP');
      stipGrossTotal = stipAmount;
    }
  }

  // Half-yearly gross for Tamil Nadu Professional Tax
  const h1Gross = months.slice(0, 6).reduce((s, m) => s + m.totalGross, 0);
  const h2Gross = months.slice(6, 12).reduce((s, m) => s + m.totalGross, 0);

  let h1Pt = 0;
  let h2Pt = 0;

  if (profile.stateConfig.enabled) {
    h1Pt = plugin.calculateHalfYearlyPT(h1Gross, slabsToUse);
    h2Pt = plugin.calculateHalfYearlyPT(h2Gross, slabsToUse);

    const h1Idx = Math.min(5, Math.max(0, profile.stateConfig.h1DeductionMonth));
    const h2Idx = Math.min(11, Math.max(6, profile.stateConfig.h2DeductionMonth));

    months[h1Idx].professionalTax += h1Pt;
    months[h1Idx].ptPeriodLabel = 'H1 (Apr–Sep)';
    months[h1Idx].events.push(`TN PT H1`);

    months[h2Idx].professionalTax += h2Pt;
    months[h2Idx].ptPeriodLabel = 'H2 (Oct–Mar)';
    months[h2Idx].events.push(`TN PT H2`);
  }

  const baseGrossTotal = months.reduce((s, m) => s + m.baseGross, 0);
  const bonusGrossTotal = months.reduce((s, m) => s + m.bonusGross, 0);
  const bonusTaxableTotal = months.reduce((s, m) => s + m.bonusTaxable, 0);
  const leaveGrossTotal = months.reduce((s, m) => s + m.leaveEncashmentGross, 0);
  const leaveTaxableTotal = months.reduce((s, m) => s + m.leaveEncashmentTaxable, 0);
  const miscGrossTotal = months.reduce((s, m) => s + m.miscBenefitGross, 0);
  const miscTaxableTotal = months.reduce((s, m) => s + m.miscBenefitTaxable, 0);

  const totalGross =
    baseGrossTotal + bonusGrossTotal + stipGrossTotal + leaveGrossTotal + miscGrossTotal;
  const totalExemptNonSalary =
    bonusGrossTotal -
    bonusTaxableTotal +
    (leaveGrossTotal - leaveTaxableTotal) +
    (miscGrossTotal - miscTaxableTotal);

  const totalEmployeePf = months.reduce((s, m) => s + m.employeePf, 0);
  const totalProfessionalTax = h1Pt + h2Pt;
  const totalBasic = months.reduce((s, m) => s + m.basic, 0);
  const totalDa = months.reduce((s, m) => s + m.da, 0);
  const totalHra = months.reduce((s, m) => s + m.hra, 0);

  const newRegime = calculateRegimeTax({
    profile,
    regime: 'new',
    totalGross,
    totalExemptNonSalary,
    totalBasicPlusDa: totalBasic + totalDa,
    totalHra,
    totalEmployeePf,
    totalProfessionalTax,
  });

  const oldRegime = calculateRegimeTax({
    profile,
    regime: 'old',
    totalGross,
    totalExemptNonSalary,
    totalBasicPlusDa: totalBasic + totalDa,
    totalHra,
    totalEmployeePf,
    totalProfessionalTax,
  });

  // Keep credited months (actual TDS entered) locked and project remaining annual tax across future months
  const totalSupplementaryTax = months.reduce((s, m) => s + m.supplementaryTax, 0);
  const actualMonths = months.filter((m) => m.tdsIsActual);
  const projectedMonths = months.filter((m) => !m.tdsIsActual);
  const totalActualTds = actualMonths.reduce((s, m) => s + m.estimatedTdsNew, 0);
  const actualTdsMonthsCount = actualMonths.length;

  const remainingTaxNew = Math.max(0, newRegime.totalTax - totalActualTds - totalSupplementaryTax);
  const remainingTaxOld = Math.max(0, oldRegime.totalTax - totalActualTds - totalSupplementaryTax);

  const projectedCount = projectedMonths.length;
  const projBaseNew = projectedCount > 0 ? Math.floor(remainingTaxNew / projectedCount) : 0;
  const projBaseOld = projectedCount > 0 ? Math.floor(remainingTaxOld / projectedCount) : 0;

  let seenProjected = 0;
  for (let i = 0; i < 12; i++) {
    let regularTdsNew: number;
    let regularTdsOld: number;

    if (months[i].tdsIsActual) {
      regularTdsNew = months[i].estimatedTdsNew;
      regularTdsOld = months[i].estimatedTdsOld;
    } else {
      seenProjected += 1;
      const isLastProjected = seenProjected === projectedCount;
      regularTdsNew = isLastProjected
        ? remainingTaxNew - projBaseNew * (projectedCount - 1)
        : projBaseNew;
      regularTdsOld = isLastProjected
        ? remainingTaxOld - projBaseOld * (projectedCount - 1)
        : projBaseOld;
    }

    const tdsNew = regularTdsNew + months[i].supplementaryTax;
    const tdsOld = regularTdsOld + months[i].supplementaryTax;

    months[i].estimatedTdsNew = tdsNew;
    months[i].estimatedTdsOld = tdsOld;
    months[i].netInHandNew =
      months[i].totalGross - months[i].employeePf - months[i].professionalTax - tdsNew;
    months[i].netInHandOld =
      months[i].totalGross - months[i].employeePf - months[i].professionalTax - tdsOld;
  }

  const totalNetInHandNew = months.reduce((s, m) => s + m.netInHandNew, 0);
  const totalNetInHandOld = months.reduce((s, m) => s + m.netInHandOld, 0);

  const recommendedRegime = newRegime.totalTax <= oldRegime.totalTax ? 'new' : 'old';
  const taxSavings = Math.abs(newRegime.totalTax - oldRegime.totalTax);

  return {
    months,
    totals: {
      baseGross: baseGrossTotal,
      bonusGross: bonusGrossTotal,
      bonusTaxable: bonusTaxableTotal,
      stipGross: stipGrossTotal,
      leaveEncashmentGross: leaveGrossTotal,
      leaveEncashmentTaxable: leaveTaxableTotal,
      miscBenefitGross: miscGrossTotal,
      miscBenefitTaxable: miscTaxableTotal,
      totalGross,
      totalExemptNonSalary,
      totalEmployeePf,
      totalProfessionalTax,
      totalSupplementaryTax,
      totalActualTds,
      actualTdsMonthsCount,
      h1Gross,
      h2Gross,
      h1Pt,
      h2Pt,
      totalBasic,
      totalDa,
      totalHra,
      totalNetInHandNew,
      totalNetInHandOld,
    },
    newRegime,
    oldRegime,
    recommendedRegime,
    taxSavings,
  };
}
