import { AgeGroup, FinancialYear } from './types';

export interface TaxSlabRule {
  from: number;
  to: number | null;
  rate: number; // 0..1
}

export interface SurchargeBand {
  threshold: number;
  rate: number;
}

export interface RegimeRuleSet {
  slabs: TaxSlabRule[];
  standardDeduction: number;
  rebate87ALimit: number;
  rebate87AMax: number;
  allowMarginalRelief87A: boolean;
  employerNpsCapPercent: number; // of Basic + DA
  surchargeBands: SurchargeBand[];
  cessRate: number;
}

export interface FinancialYearRules {
  year: FinancialYear;
  label: string;
  assessmentYear: string;
  newRegime: RegimeRuleSet;
  oldRegime: Record<AgeGroup, RegimeRuleSet>;
}

const NEW_REGIME_SLABS_2025_ONWARDS: TaxSlabRule[] = [
  { from: 0, to: 400000, rate: 0 },
  { from: 400000, to: 800000, rate: 0.05 },
  { from: 800000, to: 1200000, rate: 0.1 },
  { from: 1200000, to: 1600000, rate: 0.15 },
  { from: 1600000, to: 2000000, rate: 0.2 },
  { from: 2000000, to: 2400000, rate: 0.25 },
  { from: 2400000, to: null, rate: 0.3 },
];

const OLD_SURCHARGE_BANDS: SurchargeBand[] = [
  { threshold: 5000000, rate: 0.1 },
  { threshold: 10000000, rate: 0.15 },
  { threshold: 20000000, rate: 0.25 },
  { threshold: 50000000, rate: 0.37 },
];

const NEW_SURCHARGE_BANDS: SurchargeBand[] = [
  { threshold: 5000000, rate: 0.1 },
  { threshold: 10000000, rate: 0.15 },
  { threshold: 20000000, rate: 0.25 },
];

function makeOldRegimeRules(ageGroup: AgeGroup): RegimeRuleSet {
  const exemption =
    ageGroup === 'superSenior80plus' ? 500000 : ageGroup === 'senior60to79' ? 300000 : 250000;

  const slabs: TaxSlabRule[] =
    ageGroup === 'superSenior80plus'
      ? [
          { from: 0, to: 500000, rate: 0 },
          { from: 500000, to: 1000000, rate: 0.2 },
          { from: 1000000, to: null, rate: 0.3 },
        ]
      : [
          { from: 0, to: exemption, rate: 0 },
          { from: exemption, to: 500000, rate: 0.05 },
          { from: 500000, to: 1000000, rate: 0.2 },
          { from: 1000000, to: null, rate: 0.3 },
        ];

  return {
    slabs,
    standardDeduction: 50000,
    rebate87ALimit: 500000,
    rebate87AMax: 12500,
    allowMarginalRelief87A: false,
    employerNpsCapPercent: 10,
    surchargeBands: OLD_SURCHARGE_BANDS,
    cessRate: 0.04,
  };
}

const NEW_REGIME_RULE_SET: RegimeRuleSet = {
  slabs: NEW_REGIME_SLABS_2025_ONWARDS,
  standardDeduction: 75000,
  rebate87ALimit: 1200000,
  rebate87AMax: 60000,
  allowMarginalRelief87A: true,
  employerNpsCapPercent: 14,
  surchargeBands: NEW_SURCHARGE_BANDS,
  cessRate: 0.04,
};

export const TAX_RULES_BY_FY: Record<FinancialYear, FinancialYearRules> = {
  '2025-26': {
    year: '2025-26',
    label: 'FY 2025-26',
    assessmentYear: 'AY 2026-27',
    newRegime: NEW_REGIME_RULE_SET,
    oldRegime: {
      below60: makeOldRegimeRules('below60'),
      senior60to79: makeOldRegimeRules('senior60to79'),
      superSenior80plus: makeOldRegimeRules('superSenior80plus'),
    },
  },
  '2026-27': {
    year: '2026-27',
    label: 'FY 2026-27',
    assessmentYear: 'AY 2027-28',
    newRegime: NEW_REGIME_RULE_SET,
    oldRegime: {
      below60: makeOldRegimeRules('below60'),
      senior60to79: makeOldRegimeRules('senior60to79'),
      superSenior80plus: makeOldRegimeRules('superSenior80plus'),
    },
  },
};

export const SECTION_80C_CAP = 150000;
export const SECTION_80CCD1B_CAP = 50000;
export const SECTION_24B_CAP = 200000;
export const LEAVE_ENCASHMENT_STATUTORY_CAP = 2500000;
