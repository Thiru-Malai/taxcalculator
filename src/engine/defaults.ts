import { TAMIL_NADU_DEFAULT_SLABS } from './stateTaxRules/tamilNadu';
import { TaxProfile } from './types';

export function createDefaultProfile(): TaxProfile {
  return {
    profileName: 'My Salary Plan',
    financialYear: '2026-27',
    ageGroup: 'below60',
    isMetro: true,
    salary: {
      basic: 55000,
      hra: 27500,
      specialAllowance: 27500,
      coreAllowance: 0,
      conveyanceAllowance: 0,
      da: 0,
      otherFixed: 0,
    },
    salaryRevisions: [],
    monthlyOverrides: {},
    pfMode: 'percent12',
    pfCustomPercent: 12,
    pfCustomAmount: 1800,
    stateConfig: {
      stateCode: 'TN',
      enabled: true,
      h1DeductionMonth: 4, // August
      h2DeductionMonth: 9, // January
      useCustomSlabs: false,
      customSlabs: TAMIL_NADU_DEFAULT_SLABS.map((s) => ({ ...s })),
    },
    bonuses: [],
    leaveEncashments: [],
    miscBenefits: [],
    supplementaryTaxes: [],
    stip: {
      enabled: false,
      payoutMonth: 11, // March
      baseBasis: 'basicSpecial',
      manualAnnualBasePay: 0,
      useManualAmount: false,
      manualGrossAmount: 0,
      formulaMode: 'multiplicative',
      targetBonusPercent: 10,
      stipFactor: 1,
      individualMultiplier: 1,
      companyWeightPercent: 60,
      individualWeightPercent: 40,
      fullYearWorked: true,
      activeDaysWorked: 365,
      reverse: {
        grossStipReceived: 0,
        annualBasePay: 0,
        targetBonusPercent: 10,
        fullYearWorked: true,
        activeDaysWorked: 365,
        knownFactorType: 'stipFactor',
        knownFactorValue: 1,
      },
      targetHelper: {
        initialStipAmount: 0,
        initialAnnualBasePay: 0,
      },
    },
    deductions: {
      section80C: 150000,
      section80CCD1B: 0,
      employerNpsPercent: 0,
      section80DSelf: 25000,
      section80DSelfSenior: false,
      section80DParents: 0,
      section80DParentsSenior: false,
      section80E: 0,
      section80G: 0,
      section80TT: 0,
      homeLoanInterest24b: 0,
      annualRentPaid: 0,
      ltaExemption: 0,
      otherExemptAllowances: 0,
      otherDeductions80: 0,
      includeEmployeePfIn80C: true,
    },
  };
}

export function createSampleProfile(): TaxProfile {
  const base = createDefaultProfile();
  return {
    ...base,
    profileName: 'Sample — Chennai Software Engineer',
    salary: {
      basic: 62500,
      hra: 31250,
      specialAllowance: 31250,
      coreAllowance: 0,
      conveyanceAllowance: 0,
      da: 0,
      otherFixed: 0,
    },
    bonuses: [
      {
        id: 'sample-bonus-1',
        name: 'Annual Performance Bonus',
        amount: 120000,
        payoutMonth: 11, // March
        taxable: true,
      },
      {
        id: 'sample-bonus-2',
        name: 'Festival Bonus',
        amount: 25000,
        payoutMonth: 6, // October
        taxable: true,
      },
    ],
    leaveEncashments: [
      {
        id: 'sample-leave-1',
        label: 'Year-end Earned Leave',
        days: 10,
        rateBasis: 'basic30',
        customDailyRate: 0,
        payoutMonth: 11,
        isRetirement: false,
      },
    ],
    miscBenefits: [
      {
        id: 'sample-misc-1',
        name: 'Internet / WFH Allowance',
        amount: 1500,
        frequency: 'monthly',
        payoutMonth: 0,
        taxability: 'exempt',
        taxablePortion: 0,
      },
      {
        id: 'sample-misc-2',
        name: 'Wellness Reimbursement',
        amount: 15000,
        frequency: 'one-time',
        payoutMonth: 5, // September
        taxability: 'taxable',
        taxablePortion: 15000,
      },
    ],
    deductions: {
      ...base.deductions,
      annualRentPaid: 300000,
      section80CCD1B: 50000,
      section80DSelf: 25000,
      section80DParents: 25000,
    },
  };
}
