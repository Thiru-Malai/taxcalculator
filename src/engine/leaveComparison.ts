import { calculateLeaveEncashment } from './leaveEncashment';
import {
  applyHikePercent,
  getEffectiveBaseSalaryForMonth,
  calculateAnnualPayrollAndTax,
  sumSalaryComponents,
} from './monthlyPayroll';
import {
  LeaveEncashmentItem,
  LeaveRateBasis,
  MonthlySalaryComponents,
  TaxProfile,
  TaxRegime,
} from './types';

export const LATEST_INDIA_CPI_INFLATION = {
  combinedPercent: 6.17,
  urbanPercent: 5.46,
  period: 'Nov 2026',
  source: 'MoSPI CPI (Provisional)',
} as const;

export interface LeaveComparisonInput {
  days: number;
  rateBasis: LeaveRateBasis;
  customDailyRate: number;
  payoutMonth: number; // 0..11
  isRetirement: boolean;
  nextYearHikePercent: number;
  expectedReturnPercent: number;
  adjustForInflation: boolean;
  inflationPercent: number;
  includeCurrentExtrasNextYear: boolean;
  excludeExistingLeavesFromBaseline: boolean;
  /** 'auto' picks the lower-tax regime separately for each scenario */
  regimeMode: 'auto' | TaxRegime;
}

export interface LeaveScenarioResult {
  regimeUsed: TaxRegime;
  dailyRate: number;
  grossAmount: number;
  exemptAmount: number;
  taxableAmount: number;
  annualTaxBefore: number;
  annualTaxAfter: number;
  extraIncomeTax: number;
  extraPt: number;
  totalExtraTax: number;
  effectiveTaxPercent: number;
  netCashInHand: number;
  taxableIncomeBefore: number;
  taxableIncomeAfter: number;
  crossed87ACliff: boolean;
  monthlySalaryGross: number;
}

export interface LeaveComparisonResult {
  thisYear: LeaveScenarioResult;
  nextYear: LeaveScenarioResult;
  extraGrossFromHike: number;
  taxDifference: number; // nextYear.totalExtraTax - thisYear.totalExtraTax
  /** Pure net cash difference (nextYear - thisYear) */
  netProfitNextYear: number;
  /** Future value of taking cash now and investing at expectedReturnPercent */
  thisYearFutureValue: number;
  /** Opportunity-cost adjusted nominal difference (nextYear - thisYearFutureValue) */
  adjustedProfitNextYear: number;
  /** Real (today's ₹) values after optional inflation & return adjustments */
  thisYearComparisonValue: number;
  nextYearComparisonValue: number;
  primaryProfitNextYear: number;
  inflationAdjusted: boolean;
  inflationPercent: number;
  recommended: 'now' | 'later' | 'tie';
  marchSalary: MonthlySalaryComponents;
  nextYearSalary: MonthlySalaryComponents;
}

function evaluateScenario(
  baseProfile: TaxProfile,
  leaveItem: LeaveEncashmentItem,
  regimeMode: 'auto' | TaxRegime
): LeaveScenarioResult {
  const withoutRes = calculateAnnualPayrollAndTax(baseProfile);
  const withRes = calculateAnnualPayrollAndTax({
    ...baseProfile,
    leaveEncashments: [...baseProfile.leaveEncashments, leaveItem],
  });

  const regimeUsed: TaxRegime =
    regimeMode === 'auto' ? withRes.recommendedRegime : regimeMode;

  const beforeRegime = regimeUsed === 'new' ? withoutRes.newRegime : withoutRes.oldRegime;
  const afterRegime = regimeUsed === 'new' ? withRes.newRegime : withRes.oldRegime;

  const effSalary = getEffectiveBaseSalaryForMonth(baseProfile, leaveItem.payoutMonth).salary;
  const ov = baseProfile.monthlyOverrides[leaveItem.payoutMonth] || {};
  const leaveCalc = calculateLeaveEncashment(leaveItem, {
    basic: ov.basic ?? effSalary.basic,
    hra: ov.hra ?? effSalary.hra,
    specialAllowance: ov.specialAllowance ?? effSalary.specialAllowance,
    coreAllowance: ov.coreAllowance ?? effSalary.coreAllowance,
    conveyanceAllowance: ov.conveyanceAllowance ?? effSalary.conveyanceAllowance,
    da: ov.da ?? effSalary.da,
    otherFixed: ov.otherFixed ?? effSalary.otherFixed,
  });

  const extraIncomeTax = afterRegime.totalTax - beforeRegime.totalTax;
  const extraPt = withRes.totals.totalProfessionalTax - withoutRes.totals.totalProfessionalTax;
  const totalExtraTax = extraIncomeTax + extraPt;
  const netCashInHand = leaveCalc.grossAmount - totalExtraTax;
  const effectiveTaxPercent =
    leaveCalc.grossAmount > 0 ? (totalExtraTax / leaveCalc.grossAmount) * 100 : 0;

  const rebateLimit = regimeUsed === 'new' ? 1200000 : 500000;
  const crossed87ACliff =
    beforeRegime.taxableIncome <= rebateLimit && afterRegime.taxableIncome > rebateLimit;

  return {
    regimeUsed,
    dailyRate: leaveCalc.dailyRate,
    grossAmount: leaveCalc.grossAmount,
    exemptAmount: leaveCalc.exemptAmount,
    taxableAmount: leaveCalc.taxableAmount,
    annualTaxBefore: beforeRegime.totalTax,
    annualTaxAfter: afterRegime.totalTax,
    extraIncomeTax,
    extraPt,
    totalExtraTax,
    effectiveTaxPercent,
    netCashInHand,
    taxableIncomeBefore: beforeRegime.taxableIncome,
    taxableIncomeAfter: afterRegime.taxableIncome,
    crossed87ACliff,
    monthlySalaryGross: sumSalaryComponents(effSalary),
  };
}

export function calculateLeaveEncashmentComparison(
  profile: TaxProfile,
  input: LeaveComparisonInput
): LeaveComparisonResult {
  const days = Math.max(0, input.days || 0);
  const payoutMonth = Math.min(11, Math.max(0, Math.round(input.payoutMonth)));
  const hikePercent = Math.max(-100, input.nextYearHikePercent || 0);
  const returnPercent = Math.max(0, input.expectedReturnPercent || 0);

  const leaveItem: LeaveEncashmentItem = {
    id: '__leave-compare__',
    label: 'Leave Encashment Comparison',
    days,
    rateBasis: input.rateBasis,
    customDailyRate: Math.max(0, input.customDailyRate || 0),
    payoutMonth,
    isRetirement: input.isRetirement,
  };

  // Current year baseline
  const currentBaseProfile: TaxProfile = {
    ...profile,
    leaveEncashments: input.excludeExistingLeavesFromBaseline ? [] : profile.leaveEncashments,
  };
  const thisYear = evaluateScenario(currentBaseProfile, leaveItem, input.regimeMode);

  // Next year baseline: starts from March effective salary + April hike %
  const marchSalary = getEffectiveBaseSalaryForMonth(profile, 11).salary;
  const nextYearSalary = applyHikePercent(marchSalary, hikePercent);
  const nextYearFY = profile.financialYear === '2025-26' ? '2026-27' : '2026-27';

  const nextYearBaseProfile: TaxProfile = {
    ...profile,
    financialYear: nextYearFY,
    salary: nextYearSalary,
    salaryRevisions: [],
    monthlyOverrides: {},
    supplementaryTaxes: [],
    leaveEncashments: [],
    bonuses: input.includeCurrentExtrasNextYear ? profile.bonuses : [],
    miscBenefits: input.includeCurrentExtrasNextYear ? profile.miscBenefits : [],
    stip: input.includeCurrentExtrasNextYear
      ? profile.stip
      : { ...profile.stip, enabled: false },
  };

  // If using custom daily rate, scale it by the April hike % too for fair projection
  const nextYearLeaveItem: LeaveEncashmentItem =
    input.rateBasis === 'custom'
      ? {
          ...leaveItem,
          customDailyRate: Math.round(leaveItem.customDailyRate * (1 + hikePercent / 100)),
        }
      : leaveItem;

  const nextYear = evaluateScenario(nextYearBaseProfile, nextYearLeaveItem, input.regimeMode);

  const extraGrossFromHike = nextYear.grossAmount - thisYear.grossAmount;
  const taxDifference = nextYear.totalExtraTax - thisYear.totalExtraTax;
  const netProfitNextYear = nextYear.netCashInHand - thisYear.netCashInHand;
  const thisYearFutureValue = Math.round(thisYear.netCashInHand * (1 + returnPercent / 100));
  const adjustedProfitNextYear = nextYear.netCashInHand - thisYearFutureValue;

  const inflationPercent = Math.max(0, input.inflationPercent || 0);
  const inflationFactor = input.adjustForInflation ? 1 + inflationPercent / 100 : 1;
  // Cash taken now at 0% return is spent today (already in today's ₹).
  // Only future cash (next year payout, or invested proceeds received next year) is discounted for inflation.
  const thisYearComparisonValue =
    input.adjustForInflation && returnPercent > 0
      ? Math.round(thisYearFutureValue / inflationFactor)
      : thisYearFutureValue;
  const nextYearComparisonValue = input.adjustForInflation
    ? Math.round(nextYear.netCashInHand / inflationFactor)
    : nextYear.netCashInHand;
  const primaryProfitNextYear = nextYearComparisonValue - thisYearComparisonValue;

  const recommended =
    primaryProfitNextYear > 0
      ? 'later'
      : primaryProfitNextYear < 0
        ? 'now'
        : 'tie';

  return {
    thisYear,
    nextYear,
    extraGrossFromHike,
    taxDifference,
    netProfitNextYear,
    thisYearFutureValue,
    adjustedProfitNextYear,
    thisYearComparisonValue,
    nextYearComparisonValue,
    primaryProfitNextYear,
    inflationAdjusted: input.adjustForInflation,
    inflationPercent,
    recommended,
    marchSalary,
    nextYearSalary,
  };
}
