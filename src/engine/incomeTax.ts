import {
  RegimeRuleSet,
  SECTION_24B_CAP,
  SECTION_80C_CAP,
  SECTION_80CCD1B_CAP,
  TAX_RULES_BY_FY,
} from './taxRules';
import {
  RegimeTaxBreakdown,
  SlabBreakdownRow,
  TaxProfile,
  TaxRegime,
} from './types';

/** Round taxable income to nearest ₹10 per Section 288A */
export function roundToNearestTen(amount: number): number {
  return Math.max(0, Math.round(amount / 10) * 10);
}

export function formatINRCompactLabel(amount: number): string {
  if (amount >= 100000) {
    const lakhs = amount / 100000;
    return `₹${Number.isInteger(lakhs) ? lakhs : lakhs.toFixed(1)}L`;
  }
  return `₹${amount.toLocaleString('en-IN')}`;
}

export function computeSlabTax(
  taxableIncome: number,
  ruleSet: RegimeRuleSet
): { tax: number; breakdown: SlabBreakdownRow[] } {
  let total = 0;
  const breakdown: SlabBreakdownRow[] = [];

  for (const slab of ruleSet.slabs) {
    const upper = slab.to ?? Infinity;
    const taxableInSlab = Math.max(0, Math.min(taxableIncome, upper) - slab.from);
    const slabTax = Math.round(taxableInSlab * slab.rate);
    total += slabTax;

    const label =
      slab.to === null
        ? `Above ${formatINRCompactLabel(slab.from)}`
        : slab.from === 0
          ? `Up to ${formatINRCompactLabel(slab.to)}`
          : `${formatINRCompactLabel(slab.from)} – ${formatINRCompactLabel(slab.to)}`;

    breakdown.push({
      label,
      from: slab.from,
      to: slab.to,
      rate: slab.rate,
      taxableInSlab,
      tax: slabTax,
    });
  }

  return { tax: total, breakdown };
}

/**
 * Computes surcharge with statutory marginal relief so the extra tax+surcharge
 * never exceeds the income earned above the surcharge threshold.
 */
function computeSurchargeWithRelief(
  taxableIncome: number,
  baseTax: number,
  ruleSet: RegimeRuleSet
): { surchargeBeforeRelief: number; marginalRelief: number; surcharge: number } {
  const sorted = [...ruleSet.surchargeBands].sort((a, b) => a.threshold - b.threshold);
  let activeBandIndex = -1;

  for (let i = 0; i < sorted.length; i++) {
    if (taxableIncome > sorted[i].threshold) {
      activeBandIndex = i;
    }
  }

  if (activeBandIndex === -1) {
    return { surchargeBeforeRelief: 0, marginalRelief: 0, surcharge: 0 };
  }

  const activeBand = sorted[activeBandIndex];
  const surchargeBeforeRelief = Math.round(baseTax * activeBand.rate);
  const totalWithSurcharge = baseTax + surchargeBeforeRelief;

  // Tax + surcharge at the threshold itself
  const taxAtThreshold = computeSlabTax(activeBand.threshold, ruleSet).tax;
  const prevRate = activeBandIndex > 0 ? sorted[activeBandIndex - 1].rate : 0;
  const totalAtThreshold = taxAtThreshold + Math.round(taxAtThreshold * prevRate);

  const excessIncome = taxableIncome - activeBand.threshold;
  const maxAllowedTotal = totalAtThreshold + excessIncome;

  if (totalWithSurcharge > maxAllowedTotal) {
    const marginalRelief = Math.round(totalWithSurcharge - maxAllowedTotal);
    const surcharge = Math.max(0, surchargeBeforeRelief - marginalRelief);
    return { surchargeBeforeRelief, marginalRelief, surcharge };
  }

  return { surchargeBeforeRelief, marginalRelief: 0, surcharge: surchargeBeforeRelief };
}

export function calculateHraExemption(
  annualHraReceived: number,
  annualBasicPlusDa: number,
  annualRentPaid: number,
  isMetro: boolean
): number {
  if (annualRentPaid <= 0 || annualHraReceived <= 0 || annualBasicPlusDa <= 0) {
    return 0;
  }
  const rentMinusTenPercent = Math.max(0, annualRentPaid - 0.1 * annualBasicPlusDa);
  const percentBasic = (isMetro ? 0.5 : 0.4) * annualBasicPlusDa;
  return Math.round(Math.min(annualHraReceived, rentMinusTenPercent, percentBasic));
}

export interface IncomeTaxInputs {
  profile: TaxProfile;
  regime: TaxRegime;
  totalGross: number;
  totalExemptNonSalary: number;
  totalBasicPlusDa: number;
  totalHra: number;
  totalEmployeePf: number;
  totalProfessionalTax: number;
}

export function calculateRegimeTax(input: IncomeTaxInputs): RegimeTaxBreakdown {
  const {
    profile,
    regime,
    totalGross,
    totalExemptNonSalary,
    totalBasicPlusDa,
    totalHra,
    totalEmployeePf,
    totalProfessionalTax,
  } = input;

  const fyRules = TAX_RULES_BY_FY[profile.financialYear];
  const ruleSet =
    regime === 'new' ? fyRules.newRegime : fyRules.oldRegime[profile.ageGroup];

  const d = profile.deductions;
  const deductionDetails: RegimeTaxBreakdown['deductionDetails'] = [];

  // 1. Standard Deduction (applies to both regimes)
  const salaryAfterNonSalaryExemptions = Math.max(0, totalGross - totalExemptNonSalary);
  const standardDeduction = Math.min(ruleSet.standardDeduction, salaryAfterNonSalaryExemptions);
  deductionDetails.push({
    label: 'Standard Deduction (Sec 16(ia))',
    claimed: ruleSet.standardDeduction,
    allowed: standardDeduction,
    capLabel: `₹${ruleSet.standardDeduction.toLocaleString('en-IN')}`,
  });

  // 2. Employer NPS 80CCD(2) — allowed in BOTH regimes
  const effectiveNpsPercent = Math.min(
    Math.max(0, d.employerNpsPercent || 0),
    ruleSet.employerNpsCapPercent
  );
  const employerNpsClaimed = Math.round(
    totalBasicPlusDa * (Math.max(0, d.employerNpsPercent || 0) / 100)
  );
  const employerNpsDeduction = Math.round(totalBasicPlusDa * (effectiveNpsPercent / 100));
  if (employerNpsClaimed > 0) {
    deductionDetails.push({
      label: 'Employer NPS (Sec 80CCD(2))',
      claimed: employerNpsClaimed,
      allowed: employerNpsDeduction,
      capLabel: `${ruleSet.employerNpsCapPercent}% of Basic+DA`,
    });
  }

  let hraExemption = 0;
  let otherSalaryExemptions = 0;
  let professionalTaxDeduction = 0;
  let chapterVIADeductions = 0;
  let homeLoanInterestDeduction = 0;

  if (regime === 'old') {
    // HRA Exemption
    hraExemption = calculateHraExemption(
      totalHra,
      totalBasicPlusDa,
      d.annualRentPaid,
      profile.isMetro
    );
    if (d.annualRentPaid > 0) {
      deductionDetails.push({
        label: `HRA Exemption (${profile.isMetro ? 'Metro 50%' : 'Non-metro 40%'})`,
        claimed: Math.round(d.annualRentPaid),
        allowed: hraExemption,
      });
    }

    // LTA & Other exempt allowances
    otherSalaryExemptions = Math.max(
      0,
      Math.round((d.ltaExemption || 0) + (d.otherExemptAllowances || 0))
    );
    if (otherSalaryExemptions > 0) {
      deductionDetails.push({
        label: 'LTA & Other Exempt Allowances',
        claimed: otherSalaryExemptions,
        allowed: otherSalaryExemptions,
      });
    }

    // Professional Tax Sec 16(iii)
    professionalTaxDeduction = Math.max(0, Math.round(totalProfessionalTax));
    if (professionalTaxDeduction > 0) {
      deductionDetails.push({
        label: 'Professional Tax (Sec 16(iii))',
        claimed: professionalTaxDeduction,
        allowed: professionalTaxDeduction,
        capLabel: '₹2,500/yr',
      });
    }

    // Section 80C (+ optional Employee PF)
    const raw80C = Math.max(0, d.section80C || 0) + (d.includeEmployeePfIn80C ? totalEmployeePf : 0);
    const allowed80C = Math.min(raw80C, SECTION_80C_CAP);
    if (raw80C > 0) {
      deductionDetails.push({
        label: d.includeEmployeePfIn80C ? 'Section 80C (incl. Employee PF)' : 'Section 80C',
        claimed: Math.round(raw80C),
        allowed: Math.round(allowed80C),
        capLabel: '₹1,50,000',
      });
    }

    // Section 80CCD(1B) NPS Self
    const raw80CCD1B = Math.max(0, d.section80CCD1B || 0);
    const allowed80CCD1B = Math.min(raw80CCD1B, SECTION_80CCD1B_CAP);
    if (raw80CCD1B > 0) {
      deductionDetails.push({
        label: 'NPS Self (Sec 80CCD(1B))',
        claimed: Math.round(raw80CCD1B),
        allowed: Math.round(allowed80CCD1B),
        capLabel: '₹50,000',
      });
    }

    // Section 80D Health Insurance
    const selfCap = d.section80DSelfSenior ? 50000 : 25000;
    const parentsCap = d.section80DParentsSenior ? 50000 : 25000;
    const allowed80DSelf = Math.min(Math.max(0, d.section80DSelf || 0), selfCap);
    const allowed80DParents = Math.min(Math.max(0, d.section80DParents || 0), parentsCap);
    const allowed80D = allowed80DSelf + allowed80DParents;
    const claimed80D = Math.max(0, d.section80DSelf || 0) + Math.max(0, d.section80DParents || 0);
    if (claimed80D > 0) {
      deductionDetails.push({
        label: 'Health Insurance (Sec 80D)',
        claimed: Math.round(claimed80D),
        allowed: Math.round(allowed80D),
        capLabel: `₹${(selfCap + parentsCap).toLocaleString('en-IN')}`,
      });
    }

    // Section 80E, 80G, 80TTA/TTB, Other 80
    const allowed80E = Math.max(0, Math.round(d.section80E || 0));
    if (allowed80E > 0) {
      deductionDetails.push({
        label: 'Education Loan Interest (Sec 80E)',
        claimed: allowed80E,
        allowed: allowed80E,
      });
    }

    const allowed80G = Math.max(0, Math.round(d.section80G || 0));
    if (allowed80G > 0) {
      deductionDetails.push({
        label: 'Donations (Sec 80G)',
        claimed: allowed80G,
        allowed: allowed80G,
      });
    }

    const ttCap = profile.ageGroup === 'below60' ? 10000 : 50000;
    const allowed80TT = Math.min(Math.max(0, Math.round(d.section80TT || 0)), ttCap);
    if ((d.section80TT || 0) > 0) {
      deductionDetails.push({
        label: profile.ageGroup === 'below60' ? 'Savings Interest (80TTA)' : 'Interest Income (80TTB)',
        claimed: Math.round(d.section80TT || 0),
        allowed: allowed80TT,
        capLabel: `₹${ttCap.toLocaleString('en-IN')}`,
      });
    }

    const allowedOther80 = Math.max(0, Math.round(d.otherDeductions80 || 0));
    if (allowedOther80 > 0) {
      deductionDetails.push({
        label: 'Other Chapter VI-A Deductions',
        claimed: allowedOther80,
        allowed: allowedOther80,
      });
    }

    chapterVIADeductions =
      allowed80C +
      allowed80CCD1B +
      allowed80D +
      allowed80E +
      allowed80G +
      allowed80TT +
      allowedOther80;

    // Section 24(b) Home Loan Interest
    const raw24b = Math.max(0, d.homeLoanInterest24b || 0);
    homeLoanInterestDeduction = Math.min(raw24b, SECTION_24B_CAP);
    if (raw24b > 0) {
      deductionDetails.push({
        label: 'Home Loan Interest (Sec 24(b))',
        claimed: Math.round(raw24b),
        allowed: Math.round(homeLoanInterestDeduction),
        capLabel: '₹2,00,000',
      });
    }
  }

  const totalDeductionsAndExemptions =
    totalExemptNonSalary +
    hraExemption +
    otherSalaryExemptions +
    standardDeduction +
    professionalTaxDeduction +
    employerNpsDeduction +
    chapterVIADeductions +
    homeLoanInterestDeduction;

  const rawTaxable = Math.max(0, totalGross - totalDeductionsAndExemptions);
  const taxableIncome = roundToNearestTen(rawTaxable);

  const { tax: taxBeforeRebate, breakdown: slabBreakdown } = computeSlabTax(
    taxableIncome,
    ruleSet
  );

  // Section 87A Rebate & New Regime Marginal Relief
  let rebate87A = 0;
  let marginalRelief87A = 0;

  if (taxableIncome <= ruleSet.rebate87ALimit) {
    rebate87A = Math.min(taxBeforeRebate, ruleSet.rebate87AMax);
  } else if (ruleSet.allowMarginalRelief87A) {
    const excessIncome = taxableIncome - ruleSet.rebate87ALimit;
    if (taxBeforeRebate > excessIncome) {
      marginalRelief87A = Math.round(taxBeforeRebate - excessIncome);
    }
  }

  const taxAfterRebate = Math.max(0, taxBeforeRebate - rebate87A - marginalRelief87A);

  // Surcharge with marginal relief
  const {
    surchargeBeforeRelief,
    marginalRelief: surchargeMarginalRelief,
    surcharge,
  } = computeSurchargeWithRelief(taxableIncome, taxAfterRebate, ruleSet);

  // 4% Health & Education Cess
  const cess = Math.round((taxAfterRebate + surcharge) * ruleSet.cessRate);
  const totalTax = roundToNearestTen(taxAfterRebate + surcharge + cess);
  const effectiveTaxRate = totalGross > 0 ? (totalTax / totalGross) * 100 : 0;

  return {
    regime,
    grossEarnings: Math.round(totalGross),
    exemptIncome: Math.round(totalExemptNonSalary),
    hraExemption,
    otherSalaryExemptions,
    standardDeduction,
    professionalTaxDeduction,
    employerNpsDeduction,
    chapterVIADeductions,
    homeLoanInterestDeduction,
    totalDeductionsAndExemptions: Math.round(totalDeductionsAndExemptions),
    taxableIncome,
    slabBreakdown,
    taxBeforeRebate,
    rebate87A,
    marginalRelief87A,
    taxAfterRebate,
    surchargeBeforeRelief,
    surchargeMarginalRelief,
    surcharge,
    cess,
    totalTax,
    effectiveTaxRate,
    deductionDetails,
  };
}
