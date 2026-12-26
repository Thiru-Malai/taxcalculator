import { describe, expect, it } from 'vitest';
import { createDefaultProfile } from '../defaults';
import { calculateHraExemption } from '../incomeTax';
import { calculateLeaveEncashmentComparison } from '../leaveComparison';
import { calculateLeaveEncashment } from '../leaveEncashment';
import { calculateAnnualPayrollAndTax } from '../monthlyPayroll';
import { TAMIL_NADU_PT_PLUGIN } from '../stateTaxRules/tamilNadu';
import {
  calculateForwardStip,
  calculateReverseStip,
  calculateTargetBonusPercent,
} from '../stip';
import { parseImportedProfile } from '../storage';
import { TaxProfile } from '../types';

function makeProfile(overrides: Partial<TaxProfile> = {}): TaxProfile {
  const base = createDefaultProfile();
  return {
    ...base,
    ...overrides,
    salary: { ...base.salary, ...(overrides.salary || {}) },
    stateConfig: { ...base.stateConfig, ...(overrides.stateConfig || {}) },
    deductions: { ...base.deductions, ...(overrides.deductions || {}) },
  };
}

function makeSalary(
  basic: number,
  hra = 0,
  specialAllowance = 0,
  da = 0,
  otherFixed = 0,
  coreAllowance = 0,
  conveyanceAllowance = 0
) {
  return {
    basic,
    hra,
    specialAllowance,
    coreAllowance,
    conveyanceAllowance,
    da,
    otherFixed,
  };
}

describe('Tamil Nadu Professional Tax', () => {
  it('calculates all Greater Chennai Corp half-yearly slab boundaries', () => {
    expect(TAMIL_NADU_PT_PLUGIN.calculateHalfYearlyPT(0)).toBe(0);
    expect(TAMIL_NADU_PT_PLUGIN.calculateHalfYearlyPT(21000)).toBe(0);
    expect(TAMIL_NADU_PT_PLUGIN.calculateHalfYearlyPT(21001)).toBe(180);
    expect(TAMIL_NADU_PT_PLUGIN.calculateHalfYearlyPT(30000)).toBe(180);
    expect(TAMIL_NADU_PT_PLUGIN.calculateHalfYearlyPT(30001)).toBe(425);
    expect(TAMIL_NADU_PT_PLUGIN.calculateHalfYearlyPT(45000)).toBe(425);
    expect(TAMIL_NADU_PT_PLUGIN.calculateHalfYearlyPT(45001)).toBe(930);
    expect(TAMIL_NADU_PT_PLUGIN.calculateHalfYearlyPT(60000)).toBe(930);
    expect(TAMIL_NADU_PT_PLUGIN.calculateHalfYearlyPT(60001)).toBe(1025);
    expect(TAMIL_NADU_PT_PLUGIN.calculateHalfYearlyPT(75000)).toBe(1025);
    expect(TAMIL_NADU_PT_PLUGIN.calculateHalfYearlyPT(75001)).toBe(1250);
    expect(TAMIL_NADU_PT_PLUGIN.calculateHalfYearlyPT(600000)).toBe(1250);
  });

  it('deducts PT only twice per FY in the configured H1 and H2 months', () => {
    const profile = makeProfile({
      stateConfig: {
        stateCode: 'TN',
        enabled: true,
        h1DeductionMonth: 4, // August
        h2DeductionMonth: 9, // January
        useCustomSlabs: false,
        customSlabs: [],
      },
    });
    const res = calculateAnnualPayrollAndTax(profile);
    expect(res.totals.totalProfessionalTax).toBe(2500);
    const nonZeroMonths = res.months.filter((m) => m.professionalTax > 0);
    expect(nonZeroMonths).toHaveLength(2);
    expect(nonZeroMonths[0].monthIndex).toBe(4);
    expect(nonZeroMonths[0].professionalTax).toBe(1250);
    expect(nonZeroMonths[1].monthIndex).toBe(9);
    expect(nonZeroMonths[1].professionalTax).toBe(1250);
  });

  it('allows PT deduction under Sec 16(iii) in Old Regime only', () => {
    const profile = makeProfile();
    const res = calculateAnnualPayrollAndTax(profile);
    expect(res.newRegime.professionalTaxDeduction).toBe(0);
    expect(res.oldRegime.professionalTaxDeduction).toBe(2500);
  });
});

describe('New Regime FY 2026-27', () => {
  it('gives zero tax on ₹12,75,000 gross after ₹75k std deduction and 87A rebate', () => {
    const profile = makeProfile({
      salary: makeSalary(53125, 26563, 26562),
    });
    const res = calculateAnnualPayrollAndTax(profile);
    expect(res.totals.totalGross).toBe(1275000);
    expect(res.newRegime.taxableIncome).toBe(1200000);
    expect(res.newRegime.rebate87A).toBe(60000);
    expect(res.newRegime.totalTax).toBe(0);
  });

  it('applies marginal relief when taxable income slightly exceeds ₹12,00,000', () => {
    const profile = makeProfile({
      salary: makeSalary(107083), // annual ~12,84,996 -> taxable ~12,10,000
    });
    const res = calculateAnnualPayrollAndTax(profile);
    expect(res.newRegime.taxableIncome).toBe(1210000);
    // Without relief tax would be 61,500; with marginal relief tax before cess = 10,000
    expect(res.newRegime.marginalRelief87A).toBe(51500);
    expect(res.newRegime.taxAfterRebate).toBe(10000);
    expect(res.newRegime.cess).toBe(400);
    expect(res.newRegime.totalTax).toBe(10400);
  });

  it('computes slab tax correctly above ₹24,00,000', () => {
    const profile = makeProfile({
      salary: makeSalary(256250), // annual 30,75,000 -> taxable 30,00,000
    });
    const res = calculateAnnualPayrollAndTax(profile);
    expect(res.newRegime.taxableIncome).toBe(3000000);
    // Slabs: 4L*0 + 4L*5% (20k) + 4L*10% (40k) + 4L*15% (60k) + 4L*20% (80k) + 4L*25% (100k) + 6L*30% (180k) = 4,80,000
    expect(res.newRegime.taxBeforeRebate).toBe(480000);
    expect(res.newRegime.cess).toBe(19200);
    expect(res.newRegime.totalTax).toBe(499200);
  });
});

describe('Old Regime & Deductions', () => {
  it('computes HRA exemption correctly for metro and non-metro', () => {
    // Annual Basic=6L, HRA=3L, Rent=3L
    // Rent - 10% Basic = 2.4L
    // Metro 50% Basic = 3L -> min(3L, 2.4L, 3L) = 2.4L
    expect(calculateHraExemption(300000, 600000, 300000, true)).toBe(240000);
    // Non-metro 40% Basic = 2.4L -> also 2.4L
    // Rent = 3.6L -> Rent - 10% = 3L, Metro=3L, Non-metro=2.4L
    expect(calculateHraExemption(360000, 600000, 360000, true)).toBe(300000);
    expect(calculateHraExemption(360000, 600000, 360000, false)).toBe(240000);
  });

  it('caps 80C at ₹1.5L and applies Sec 87A rebate at ₹5L taxable', () => {
    const profile = makeProfile({
      salary: makeSalary(58333), // ~7L annual
      deductions: {
        ...createDefaultProfile().deductions,
        section80C: 200000,
        section80DSelf: 0,
        includeEmployeePfIn80C: false,
      },
    });
    const res = calculateAnnualPayrollAndTax(profile);
    expect(res.oldRegime.chapterVIADeductions).toBe(150000);
    // Taxable = 699996 - 50000 - 2500 - 150000 = 497496 -> 497500 <= 5L
    expect(res.oldRegime.totalTax).toBe(0);
  });
});

describe('Bonuses, Leave Encashment, Misc Benefits & Overrides', () => {
  it('calculates leave encashment correctly for active vs retirement', () => {
    const salary = makeSalary(60000, 30000, 30000);

    const active = calculateLeaveEncashment(
      {
        id: '1',
        label: 'EL',
        days: 10,
        rateBasis: 'basic30',
        customDailyRate: 0,
        payoutMonth: 11,
        isRetirement: false,
      },
      salary
    );
    expect(active.dailyRate).toBe(2000);
    expect(active.grossAmount).toBe(20000);
    expect(active.exemptAmount).toBe(0);
    expect(active.taxableAmount).toBe(20000);

    const retired = calculateLeaveEncashment(
      {
        id: '2',
        label: 'Retirement EL',
        days: 400,
        rateBasis: 'basic30',
        customDailyRate: 0,
        payoutMonth: 11,
        isRetirement: true,
      },
      salary
    );
    expect(retired.grossAmount).toBe(800000);
    // 10 months Basic = 6,00,000 (lower than ₹25L statutory cap)
    expect(retired.exemptAmount).toBe(600000);
    expect(retired.taxableAmount).toBe(200000);
  });

  it('adds taxable bonus and excludes exempt misc benefit from taxable income', () => {
    const profile = makeProfile({
      salary: makeSalary(50000, 25000, 25000),
      bonuses: [
        { id: 'b1', name: 'Diwali Bonus', amount: 100000, payoutMonth: 6, taxable: true },
      ],
      miscBenefits: [
        {
          id: 'm1',
          name: 'WFH Reimbursement',
          amount: 2000,
          frequency: 'monthly',
          payoutMonth: 0,
          taxability: 'exempt',
          taxablePortion: 0,
        },
      ],
    });
    const res = calculateAnnualPayrollAndTax(profile);
    expect(res.totals.baseGross).toBe(1200000);
    expect(res.totals.bonusGross).toBe(100000);
    expect(res.totals.miscBenefitGross).toBe(24000);
    expect(res.totals.totalGross).toBe(1324000);
    expect(res.totals.totalExemptNonSalary).toBe(24000);
    expect(res.months[6].bonusGross).toBe(100000);
    expect(res.newRegime.taxableIncome).toBe(1225000);
  });

  it('applies mid-year monthly overrides to base gross and H2 PT slab', () => {
    const profile = makeProfile({
      salary: makeSalary(3000), // H1 = 18k -> PT 0
      monthlyOverrides: {
        6: { basic: 10000 },
        7: { basic: 10000 },
        8: { basic: 10000 },
        9: { basic: 10000 },
        10: { basic: 10000 },
        11: { basic: 10000 }, // H2 = 60k -> PT 930
      },
      deductions: { ...createDefaultProfile().deductions, section80C: 0, section80DSelf: 0 },
    });
    const res = calculateAnnualPayrollAndTax(profile);
    expect(res.totals.h1Gross).toBe(18000);
    expect(res.totals.h1Pt).toBe(0);
    expect(res.totals.h2Gross).toBe(60000);
    expect(res.totals.h2Pt).toBe(930);
    expect(res.totals.totalProfessionalTax).toBe(930);
  });

  it('applies mid-year promotion salary revision from effectiveMonth through March', () => {
    const profile = makeProfile({
      salary: makeSalary(50000, 25000, 25000),
      salaryRevisions: [
        {
          id: 'rev-1',
          label: 'Senior Engineer Promotion',
          effectiveMonth: 6, // October
          salary: makeSalary(65000, 32500, 30000, 2500, 5000),
        },
      ],
    });
    const res = calculateAnnualPayrollAndTax(profile);

    // Apr–Sep: 6 * 1,00,000 = 6,00,000
    expect(res.months[5].baseGross).toBe(100000);
    expect(res.months[5].salaryRevisionApplied).toBe(false);

    // Oct–Mar: 6 * 1,35,000 = 8,10,000
    expect(res.months[6].baseGross).toBe(135000);
    expect(res.months[6].salaryRevisionApplied).toBe(true);
    expect(res.months[6].events).toContain('Revision: Senior Engineer Promotion');
    expect(res.months[11].baseGross).toBe(135000);
    expect(res.months[11].salaryRevisionApplied).toBe(false);

    expect(res.totals.totalGross).toBe(1410000);
    expect(res.totals.totalBasic).toBe(6 * 50000 + 6 * 65000);
    expect(res.totals.totalDa).toBe(6 * 2500);
    expect(res.totals.totalHra).toBe(6 * 25000 + 6 * 32500);
    // PF (12% of Basic+DA): 6 * 6000 + 6 * 8100 = 84600
    expect(res.totals.totalEmployeePf).toBe(84600);
  });

  it('chains multiple revisions and layers monthly overrides and LOP on top', () => {
    const profile = makeProfile({
      salary: makeSalary(40000, 20000, 20000),
      salaryRevisions: [
        {
          id: 'rev-1',
          label: 'Annual Hike',
          effectiveMonth: 3, // July
          salary: makeSalary(50000, 25000, 25000),
        },
        {
          id: 'rev-2',
          label: 'Lead Promotion',
          effectiveMonth: 9, // January
          salary: makeSalary(60000, 30000, 30000),
        },
      ],
      monthlyOverrides: {
        10: { lopDays: 3, totalDaysInMonth: 30 }, // Feb: 10% LOP on promoted salary
      },
    });
    const res = calculateAnnualPayrollAndTax(profile);

    expect(res.months[2].baseGross).toBe(80000); // Jun
    expect(res.months[3].baseGross).toBe(100000); // Jul
    expect(res.months[8].baseGross).toBe(100000); // Dec
    expect(res.months[9].baseGross).toBe(120000); // Jan
    expect(res.months[10].baseGross).toBe(108000); // Feb (120k * 27/30)
    expect(res.months[10].lopDeduction).toBe(12000);
    expect(res.months[11].baseGross).toBe(120000); // Mar
  });

  it('defaults salaryRevisions to empty array for legacy imported JSON profiles', () => {
    const legacy = {
      salary: makeSalary(50000, 25000, 25000),
    };
    const parsed = parseImportedProfile(JSON.stringify(legacy));
    expect(parsed.salaryRevisions).toEqual([]);
    expect(parsed.supplementaryTaxes).toEqual([]);
  });

  it('tracks supplementary tax in a specific month and reduces regular monthly TDS without changing total annual tax', () => {
    const baseProfile = makeProfile({
      salary: makeSalary(150000),
      deductions: {
        ...createDefaultProfile().deductions,
        section80C: 0,
        section80DSelf: 0,
        includeEmployeePfIn80C: false,
      },
    });
    const baseRes = calculateAnnualPayrollAndTax(baseProfile);
    const annualNewTax = baseRes.newRegime.totalTax;
    expect(annualNewTax).toBeGreaterThan(24000);

    const suppProfile = makeProfile({
      ...baseProfile,
      supplementaryTaxes: [
        { id: 'st-1', label: 'Bonus run TDS', amount: 24000, payoutMonth: 6 }, // October
      ],
    });
    const suppRes = calculateAnnualPayrollAndTax(suppProfile);

    // Annual tax liability is unchanged
    expect(suppRes.newRegime.totalTax).toBe(annualNewTax);
    expect(suppRes.totals.totalSupplementaryTax).toBe(24000);
    expect(suppRes.months[6].supplementaryTax).toBe(24000);
    expect(suppRes.months[6].events).toContain('Supp. tax: Bonus run TDS');

    // Sum of all 12 months' TDS equals exact annual tax
    const sumNewTds = suppRes.months.reduce((s, m) => s + m.estimatedTdsNew, 0);
    expect(sumNewTds).toBe(annualNewTax);

    // Regular months drop by 24,000 / 12 = 2,000; October rises by 22,000
    expect(suppRes.months[0].estimatedTdsNew).toBe(baseRes.months[0].estimatedTdsNew - 2000);
    expect(suppRes.months[6].estimatedTdsNew).toBe(baseRes.months[6].estimatedTdsNew + 22000);
  });

  it('sets regular monthly TDS to 0 when supplementary tax exceeds annual tax liability', () => {
    const profile = makeProfile({
      salary: makeSalary(50000, 25000, 25000), // 12L -> New tax = 0
      supplementaryTaxes: [
        { id: 'st-over', label: 'Over-withheld TDS', amount: 15000, payoutMonth: 4 },
      ],
    });
    const res = calculateAnnualPayrollAndTax(profile);
    expect(res.newRegime.totalTax).toBe(0);
    expect(res.months[0].estimatedTdsNew).toBe(0);
    expect(res.months[4].estimatedTdsNew).toBe(15000);
    expect(res.months.reduce((s, m) => s + m.estimatedTdsNew, 0)).toBe(15000);
  });

  it('locks credited months with actual TDS and projects remaining annual tax across future months', () => {
    const baseProfile = makeProfile({
      salary: makeSalary(150000), // annual 18L
      deductions: {
        ...createDefaultProfile().deductions,
        section80C: 0,
        section80DSelf: 0,
        includeEmployeePfIn80C: false,
      },
    });
    const baseRes = calculateAnnualPayrollAndTax(baseProfile);
    const annualNewTax = baseRes.newRegime.totalTax;

    // Apr–Dec (9 months) credited at ₹10,000/mo TDS + ₹15,000 supplementary in Dec
    const monthlyOverrides: TaxProfile['monthlyOverrides'] = {};
    for (let m = 0; m <= 8; m++) {
      monthlyOverrides[m] = { tdsActual: 10000 };
    }

    const res = calculateAnnualPayrollAndTax(
      makeProfile({
        ...baseProfile,
        monthlyOverrides,
        supplementaryTaxes: [
          { id: 'st-dec', label: 'Supplementary tax', amount: 15000, payoutMonth: 8 },
        ],
      })
    );

    expect(res.totals.actualTdsMonthsCount).toBe(9);
    expect(res.totals.totalActualTds).toBe(90000);
    expect(res.totals.totalSupplementaryTax).toBe(15000);

    // Past credited months stay locked exactly as entered
    expect(res.months[0].tdsIsActual).toBe(true);
    expect(res.months[0].estimatedTdsNew).toBe(10000);
    expect(res.months[7].estimatedTdsNew).toBe(10000);
    // Dec = actual 10k + supp 15k = 25k
    expect(res.months[8].estimatedTdsNew).toBe(25000);

    // Future months (Jan–Mar) are projected from remaining tax
    const remaining = annualNewTax - 105000;
    const expectedProj = Math.floor(remaining / 3);
    expect(res.months[9].tdsIsActual).toBe(false);
    expect(res.months[9].estimatedTdsNew).toBe(expectedProj);
    expect(res.months[10].estimatedTdsNew).toBe(expectedProj);
    expect(res.months[11].estimatedTdsNew).toBe(remaining - expectedProj * 2);

    // Total across all 12 months matches annual tax exactly
    expect(res.months.reduce((s, m) => s + m.estimatedTdsNew, 0)).toBe(annualNewTax);
  });

  it('auto-calculates promoted salary from hikePercent and compounds chained hikes', () => {
    const profile = makeProfile({
      salary: makeSalary(50000, 25000, 25000),
      salaryRevisions: [
        {
          id: 'rev-pct-1',
          label: '20% Promotion',
          effectiveMonth: 6, // Oct
          hikePercent: 20,
          salary: makeSalary(0), // ignored when hikePercent is set
        },
        {
          id: 'rev-pct-2',
          label: '10% Revision',
          effectiveMonth: 9, // Jan
          hikePercent: 10,
          salary: makeSalary(0),
        },
      ],
    });
    const res = calculateAnnualPayrollAndTax(profile);

    expect(res.months[5].baseGross).toBe(100000); // Sep
    expect(res.months[6].basic).toBe(60000); // Oct (+20%)
    expect(res.months[6].baseGross).toBe(120000);
    expect(res.months[9].basic).toBe(66000); // Jan (+10% on top of 60k)
    expect(res.months[9].baseGross).toBe(132000);
  });

  it('scales coreAllowance and conveyanceAllowance with hikePercent and defaults them to 0 on legacy import', () => {
    const profile = makeProfile({
      salary: {
        basic: 50000,
        hra: 25000,
        specialAllowance: 20000,
        coreAllowance: 4000,
        conveyanceAllowance: 1600,
        da: 0,
        otherFixed: 0,
      },
      salaryRevisions: [
        {
          id: 'rev-core-conv',
          label: '10% Hike',
          effectiveMonth: 6, // Oct
          hikePercent: 10,
          salary: makeSalary(0),
        },
      ],
    });
    const res = calculateAnnualPayrollAndTax(profile);

    expect(res.months[5].coreAllowance).toBe(4000);
    expect(res.months[5].conveyanceAllowance).toBe(1600);
    expect(res.months[6].coreAllowance).toBe(4400);
    expect(res.months[6].conveyanceAllowance).toBe(1760);
    expect(res.months[6].baseGross).toBe(110660); // 100,600 * 1.1

    const legacy = {
      salary: { basic: 50000, hra: 25000, specialAllowance: 25000, da: 0, otherFixed: 0 },
    };
    const parsed = parseImportedProfile(JSON.stringify(legacy));
    expect(parsed.salary.coreAllowance).toBe(0);
    expect(parsed.salary.conveyanceAllowance).toBe(0);
    expect(parsed.stip.enabled).toBe(false);
    expect(parsed.stip.payoutMonth).toBe(11);
  });
});

describe('STIP Bonus Calculator', () => {
  it('computes target bonus %, forward multiplicative, weighted, and proration accurately', () => {
    expect(calculateTargetBonusPercent(100000, 1000000)).toBeCloseTo(10, 5);

    const base = createDefaultProfile().stip;
    // Standard multiplicative: 10% * 1.15 * 0.90 * 1.0 = 10.35% -> 10,00,000 * 10.35% = 1,03,500
    const mult = calculateForwardStip(
      {
        ...base,
        formulaMode: 'multiplicative',
        targetBonusPercent: 10,
        stipFactor: 1.15,
        individualMultiplier: 0.9,
        fullYearWorked: true,
      },
      1000000
    );
    expect(mult.finalStipPercent).toBeCloseTo(10.35, 5);
    expect(mult.grossStipAmount).toBe(103500);

    // Weighted: 10% * [(0.6 * 1.1) + (0.4 * 1.2)] * (182 / 365)
    // perfFactor = 0.66 + 0.48 = 1.14
    const weighted = calculateForwardStip(
      {
        ...base,
        formulaMode: 'weighted',
        targetBonusPercent: 10,
        stipFactor: 1.1,
        individualMultiplier: 1.2,
        companyWeightPercent: 60,
        individualWeightPercent: 40,
        fullYearWorked: false,
        activeDaysWorked: 182,
      },
      1000000
    );
    expect(weighted.performanceFactor).toBeCloseTo(1.14, 5);
    expect(weighted.prorationFactor).toBeCloseTo(182 / 365, 5);
    expect(weighted.grossStipAmount).toBe(Math.round(1000000 * ((10 * 1.14 * (182 / 365)) / 100)));
  });

  it('reverses a past STIP payout to find combined and missing factors', () => {
    const rev = calculateReverseStip({
      grossStipReceived: 103500,
      annualBasePay: 1000000,
      targetBonusPercent: 10,
      fullYearWorked: true,
      activeDaysWorked: 365,
      knownFactorType: 'stipFactor',
      knownFactorValue: 1.15,
    });
    expect(rev.finalStipPercentPaid).toBeCloseTo(10.35, 5);
    expect(rev.combinedFactor).toBeCloseTo(1.035, 5);
    expect(rev.unknownFactorType).toBe('individualMultiplier');
    expect(rev.unknownFactor).toBeCloseTo(0.9, 5);
  });

  it('adds taxable STIP payout into the selected month (default March) and increases taxable gross', () => {
    const base = createDefaultProfile();
    const withStip = makeProfile({
      salary: makeSalary(50000, 25000, 50000), // Basic+Special = 1,00,000/mo -> 12,00,000/yr
      stip: {
        ...base.stip,
        enabled: true,
        payoutMonth: 11, // March
        baseBasis: 'basicSpecial',
        formulaMode: 'multiplicative',
        targetBonusPercent: 10,
        stipFactor: 1.0,
        individualMultiplier: 1.2,
        fullYearWorked: true,
      },
    });
    const res = calculateAnnualPayrollAndTax(withStip);
    // Annual base = 12,00,000; STIP = 12% = 1,44,000 in March
    expect(res.totals.stipGross).toBe(144000);
    expect(res.months[11].stipGross).toBe(144000);
    expect(res.months[11].events).toContain('STIP');
    expect(res.totals.totalGross).toBe(1500000 + 144000);
    expect(res.totals.totalExemptNonSalary).toBe(0); // fully taxable
    expect(res.newRegime.taxableIncome).toBe(1500000 + 144000 - 75000);
  });
});

describe('Leave Encashment Comparison (Now vs Next Year)', () => {
  it('shows higher net cash next year when April hike boosts daily rate in the same tax slab', () => {
    const profile = makeProfile({
      salary: makeSalary(300000), // 36L/yr -> clearly in 30% slab both years
      deductions: {
        ...createDefaultProfile().deductions,
        section80C: 0,
        section80DSelf: 0,
        includeEmployeePfIn80C: false,
      },
    });
    const res = calculateLeaveEncashmentComparison(profile, {
      days: 10,
      rateBasis: 'basic30',
      customDailyRate: 0,
      payoutMonth: 11,
      isRetirement: false,
      nextYearHikePercent: 10,
      expectedReturnPercent: 0,
      adjustForInflation: false,
      inflationPercent: 6.17,
      includeCurrentExtrasNextYear: true,
      excludeExistingLeavesFromBaseline: true,
      regimeMode: 'new',
    });

    expect(res.thisYear.dailyRate).toBe(10000);
    expect(res.thisYear.grossAmount).toBe(100000);
    expect(res.nextYear.dailyRate).toBe(11000);
    expect(res.nextYear.grossAmount).toBe(110000);
    expect(res.extraGrossFromHike).toBe(10000);
    expect(res.netProfitNextYear).toBeGreaterThan(0);
    expect(res.recommended).toBe('later');
  });

  it('flips recommendation to now when 1-yr investment return beats the April hike', () => {
    const profile = makeProfile({
      salary: makeSalary(300000),
    });
    const res = calculateLeaveEncashmentComparison(profile, {
      days: 10,
      rateBasis: 'basic30',
      customDailyRate: 0,
      payoutMonth: 11,
      isRetirement: false,
      nextYearHikePercent: 5,
      expectedReturnPercent: 12,
      adjustForInflation: false,
      inflationPercent: 6.17,
      includeCurrentExtrasNextYear: true,
      excludeExistingLeavesFromBaseline: true,
      regimeMode: 'new',
    });

    expect(res.netProfitNextYear).toBeGreaterThan(0);
    expect(res.adjustedProfitNextYear).toBeLessThan(0);
    expect(res.recommended).toBe('now');
  });

  it('flags Section 87A cliff when leave encashment pushes taxable income past ₹12L', () => {
    const profile = makeProfile({
      salary: makeSalary(106250), // 12,75,000 gross -> 12,00,000 taxable (₹0 tax)
    });
    const res = calculateLeaveEncashmentComparison(profile, {
      days: 10,
      rateBasis: 'basic30',
      customDailyRate: 0,
      payoutMonth: 11,
      isRetirement: false,
      nextYearHikePercent: 10,
      expectedReturnPercent: 0,
      adjustForInflation: false,
      inflationPercent: 6.17,
      includeCurrentExtrasNextYear: true,
      excludeExistingLeavesFromBaseline: true,
      regimeMode: 'new',
    });

    expect(res.thisYear.crossed87ACliff).toBe(true);
    expect(res.thisYear.extraIncomeTax).toBeGreaterThan(0);
  });

  it('discounts next year cash by latest India CPI inflation when adjustForInflation is enabled', () => {
    const profile = makeProfile({
      salary: makeSalary(300000), // same 30% tax bracket both years
      deductions: {
        ...createDefaultProfile().deductions,
        section80C: 0,
        section80DSelf: 0,
        includeEmployeePfIn80C: false,
      },
    });
    // 5% hike is lower than 6.17% CPI inflation -> nominal wins, real loses!
    const res = calculateLeaveEncashmentComparison(profile, {
      days: 10,
      rateBasis: 'basic30',
      customDailyRate: 0,
      payoutMonth: 11,
      isRetirement: false,
      nextYearHikePercent: 5,
      expectedReturnPercent: 0,
      adjustForInflation: true,
      inflationPercent: 6.17,
      includeCurrentExtrasNextYear: true,
      excludeExistingLeavesFromBaseline: true,
      regimeMode: 'new',
    });

    expect(res.netProfitNextYear).toBeGreaterThan(0);
    expect(res.inflationAdjusted).toBe(true);
    expect(res.nextYearComparisonValue).toBe(Math.round(res.nextYear.netCashInHand / 1.0617));
    expect(res.primaryProfitNextYear).toBeLessThan(0);
    expect(res.recommended).toBe('now');
  });
});
