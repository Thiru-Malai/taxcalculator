export type FinancialYear = '2025-26' | '2026-27';

export type AgeGroup = 'below60' | 'senior60to79' | 'superSenior80plus';

export type StateCode = 'TN';

export type TaxRegime = 'new' | 'old';

export type PfMode = 'percent12' | 'capped1800' | 'none' | 'customPercent' | 'customAmount';

export type LeaveRateBasis = 'basic30' | 'basic26' | 'gross30' | 'custom';

export type StipFormulaMode = 'multiplicative' | 'weighted';

export type StipBaseBasis = 'basicSpecial' | 'basicSpecialCoreConv' | 'fullFixed' | 'manual';

export interface StipConfig {
  enabled: boolean;
  /** FY month index (0 = Apr ... 11 = Mar); defaults to 11 (March) */
  payoutMonth: number;
  baseBasis: StipBaseBasis;
  manualAnnualBasePay: number;
  /** When true, uses manualGrossAmount directly instead of formula calculation */
  useManualAmount: boolean;
  manualGrossAmount: number;
  formulaMode: StipFormulaMode;
  targetBonusPercent: number;
  /** Decimal multipliers (e.g. 1.0 = 100%, 0.90 = 90%, 1.15 = 115%) */
  stipFactor: number;
  individualMultiplier: number;
  /** Percentage weights (e.g. 60 and 40) used when formulaMode === 'weighted' */
  companyWeightPercent: number;
  individualWeightPercent: number;
  fullYearWorked: boolean;
  activeDaysWorked: number;
  reverse: {
    grossStipReceived: number;
    annualBasePay: number;
    targetBonusPercent: number;
    fullYearWorked: boolean;
    activeDaysWorked: number;
    knownFactorType: 'stipFactor' | 'individualMultiplier';
    knownFactorValue: number;
  };
  targetHelper: {
    initialStipAmount: number;
    initialAnnualBasePay: number;
  };
}

/** Financial year month index: 0 = April ... 11 = March */
export const FY_MONTHS = [
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
  'Jan',
  'Feb',
  'Mar',
] as const;

export const FY_MONTH_FULL_NAMES = [
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
  'January',
  'February',
  'March',
] as const;

export interface MonthlySalaryComponents {
  basic: number;
  hra: number;
  specialAllowance: number;
  coreAllowance: number;
  conveyanceAllowance: number;
  da: number;
  otherFixed: number;
}

export interface SalaryRevision {
  id: string;
  label: string;
  /** FY month index (0 = Apr ... 11 = Mar) from which the revised salary applies through March */
  effectiveMonth: number;
  /** When set, auto-calculates revised components as previous salary × (1 + hikePercent / 100) */
  hikePercent?: number;
  salary: MonthlySalaryComponents;
}

export interface MonthlyOverride {
  basic?: number;
  hra?: number;
  specialAllowance?: number;
  coreAllowance?: number;
  conveyanceAllowance?: number;
  da?: number;
  otherFixed?: number;
  lopDays?: number;
  totalDaysInMonth?: number;
  /** Actual regular income tax (TDS) deducted on payslip for this credited month */
  tdsActual?: number;
}

export interface BonusItem {
  id: string;
  name: string;
  amount: number;
  /** 'monthly' adds amount to every month; 0..11 adds to that specific FY month */
  payoutMonth: number | 'monthly';
  taxable: boolean;
}

export interface LeaveEncashmentItem {
  id: string;
  label: string;
  days: number;
  rateBasis: LeaveRateBasis;
  customDailyRate: number;
  payoutMonth: number; // 0..11
  isRetirement: boolean;
  exemptAmountOverride?: number;
}

export interface MiscBenefitItem {
  id: string;
  name: string;
  amount: number;
  frequency: 'one-time' | 'monthly';
  payoutMonth: number; // 0..11 (used when one-time)
  taxability: 'taxable' | 'exempt' | 'partial';
  /** Taxable portion per payout when taxability === 'partial' */
  taxablePortion: number;
}

export interface SupplementaryTaxItem {
  id: string;
  label: string;
  amount: number;
  /** FY month index (0 = Apr ... 11 = Mar) when the extra TDS was withheld */
  payoutMonth: number;
}

export interface DeductionsInput {
  /** Old regime Chapter VI-A */
  section80C: number; // cap 1,50,000
  section80CCD1B: number; // NPS self, cap 50,000
  /** Employer NPS 80CCD(2): allowed in BOTH regimes (up to 14% New / 10% Old of Basic+DA) */
  employerNpsPercent: number;
  section80DSelf: number; // self & family health insurance
  section80DSelfSenior: boolean;
  section80DParents: number;
  section80DParentsSenior: boolean;
  section80E: number; // education loan interest (no cap)
  section80G: number; // eligible donations
  section80TT: number; // 80TTA (10k) or 80TTB (50k)
  homeLoanInterest24b: number; // cap 2,00,000 self-occupied
  annualRentPaid: number; // for HRA exemption
  ltaExemption: number; // Leave Travel Allowance exemption (Old regime)
  otherExemptAllowances: number; // e.g., children education/hostel allowance (Old regime)
  otherDeductions80: number; // any other eligible Old regime deduction
  includeEmployeePfIn80C: boolean;
}

export interface PtSlab {
  min: number;
  max: number | null; // null means infinity
  tax: number;
}

export interface StateTaxConfig {
  stateCode: StateCode;
  enabled: boolean;
  /** H1 (Apr–Sep) deduction month index (0..5), default 4 (August) */
  h1DeductionMonth: number;
  /** H2 (Oct–Mar) deduction month index (6..11), default 9 (January) */
  h2DeductionMonth: number;
  useCustomSlabs: boolean;
  customSlabs: PtSlab[];
}

export interface TaxProfile {
  profileName: string;
  financialYear: FinancialYear;
  ageGroup: AgeGroup;
  isMetro: boolean;
  salary: MonthlySalaryComponents;
  salaryRevisions: SalaryRevision[];
  monthlyOverrides: Record<number, MonthlyOverride>;
  pfMode: PfMode;
  pfCustomPercent: number;
  pfCustomAmount: number;
  stateConfig: StateTaxConfig;
  bonuses: BonusItem[];
  leaveEncashments: LeaveEncashmentItem[];
  miscBenefits: MiscBenefitItem[];
  supplementaryTaxes: SupplementaryTaxItem[];
  stip: StipConfig;
  deductions: DeductionsInput;
  /**
   * Optional Phase 2 extension slot: stipend entries (kept unused in Phase 1).
   */
  _phase2Reserved?: {
    stipend?: unknown[];
  };
}

export interface SlabBreakdownRow {
  label: string;
  from: number;
  to: number | null;
  rate: number;
  taxableInSlab: number;
  tax: number;
}

export interface RegimeTaxBreakdown {
  regime: TaxRegime;
  grossEarnings: number;
  exemptIncome: number; // exempt bonuses + exempt misc + exempt leave encashment
  hraExemption: number;
  otherSalaryExemptions: number; // LTA + other exempt allowances (Old)
  standardDeduction: number;
  professionalTaxDeduction: number; // Sec 16(iii), Old regime only
  employerNpsDeduction: number; // Sec 80CCD(2)
  chapterVIADeductions: number;
  homeLoanInterestDeduction: number; // Sec 24(b)
  totalDeductionsAndExemptions: number;
  taxableIncome: number; // rounded to nearest 10 per Sec 288A
  slabBreakdown: SlabBreakdownRow[];
  taxBeforeRebate: number;
  rebate87A: number;
  marginalRelief87A: number;
  taxAfterRebate: number;
  surchargeBeforeRelief: number;
  surchargeMarginalRelief: number;
  surcharge: number;
  cess: number;
  totalTax: number; // rounded to nearest 10 per Sec 288B
  effectiveTaxRate: number; // percentage of grossEarnings
  deductionDetails: {
    label: string;
    claimed: number;
    allowed: number;
    capLabel?: string;
  }[];
}

export interface MonthPayrollRow {
  monthIndex: number; // 0..11
  monthLabel: string; // Apr..Mar
  monthFullName: string;
  basic: number;
  hra: number;
  specialAllowance: number;
  coreAllowance: number;
  conveyanceAllowance: number;
  da: number;
  otherFixed: number;
  baseGross: number;
  lopDeduction: number;
  bonusGross: number;
  bonusTaxable: number;
  stipGross: number;
  leaveEncashmentGross: number;
  leaveEncashmentTaxable: number;
  miscBenefitGross: number;
  miscBenefitTaxable: number;
  totalGross: number;
  employeePf: number;
  professionalTax: number;
  ptPeriodLabel?: 'H1 (Apr–Sep)' | 'H2 (Oct–Mar)';
  supplementaryTax: number;
  tdsIsActual: boolean;
  estimatedTdsNew: number;
  estimatedTdsOld: number;
  netInHandNew: number;
  netInHandOld: number;
  salaryRevisionApplied?: boolean;
  events: string[];
}

export interface AnnualCalculationResult {
  months: MonthPayrollRow[];
  totals: {
    baseGross: number;
    bonusGross: number;
    bonusTaxable: number;
    stipGross: number;
    leaveEncashmentGross: number;
    leaveEncashmentTaxable: number;
    miscBenefitGross: number;
    miscBenefitTaxable: number;
    totalGross: number;
    totalExemptNonSalary: number;
    totalEmployeePf: number;
    totalProfessionalTax: number;
    totalSupplementaryTax: number;
    totalActualTds: number;
    actualTdsMonthsCount: number;
    h1Gross: number;
    h2Gross: number;
    h1Pt: number;
    h2Pt: number;
    totalBasic: number;
    totalDa: number;
    totalHra: number;
    totalNetInHandNew: number;
    totalNetInHandOld: number;
  };
  newRegime: RegimeTaxBreakdown;
  oldRegime: RegimeTaxBreakdown;
  recommendedRegime: TaxRegime;
  taxSavings: number; // abs difference between old and new totalTax
}
