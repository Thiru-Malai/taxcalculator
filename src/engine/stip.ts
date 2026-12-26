import { MonthPayrollRow, StipBaseBasis, StipConfig } from './types';

export function calculateTargetBonusPercent(
  initialStipAmount: number,
  initialAnnualBasePay: number
): number {
  const stip = Math.max(0, initialStipAmount || 0);
  const base = Math.max(0, initialAnnualBasePay || 0);
  if (base <= 0) return 0;
  return (stip / base) * 100;
}

export function calculateProrationFactor(
  activeDaysWorked: number,
  fullYearWorked: boolean
): number {
  if (fullYearWorked) return 1;
  const days = Math.min(365, Math.max(0, activeDaysWorked || 0));
  return days / 365;
}

export function resolveStipAnnualBasePay(
  baseBasis: StipBaseBasis,
  months: Pick<
    MonthPayrollRow,
    'basic' | 'hra' | 'specialAllowance' | 'coreAllowance' | 'conveyanceAllowance' | 'da' | 'otherFixed'
  >[],
  manualAnnualBasePay: number
): number {
  if (baseBasis === 'manual') {
    return Math.max(0, Math.round(manualAnnualBasePay || 0));
  }

  return months.reduce((sum, m) => {
    if (baseBasis === 'basicSpecial') {
      return sum + m.basic + m.specialAllowance;
    }
    if (baseBasis === 'basicSpecialCoreConv') {
      return sum + m.basic + m.specialAllowance + m.coreAllowance + m.conveyanceAllowance;
    }
    return (
      sum +
      m.basic +
      m.hra +
      m.specialAllowance +
      m.coreAllowance +
      m.conveyanceAllowance +
      m.da +
      m.otherFixed
    );
  }, 0);
}

export interface StipForwardResult {
  annualBasePay: number;
  prorationFactor: number;
  performanceFactor: number;
  finalStipPercent: number;
  grossStipAmount: number;
  weightSumPercent: number;
}

export function calculateForwardStip(
  config: StipConfig,
  autoAnnualBasePay: number
): StipForwardResult {
  const annualBasePay =
    config.baseBasis === 'manual'
      ? Math.max(0, Math.round(config.manualAnnualBasePay || 0))
      : Math.max(0, Math.round(autoAnnualBasePay || 0));

  const targetBonusPercent = Math.max(0, config.targetBonusPercent || 0);
  const stipFactor = Math.max(0, config.stipFactor || 0);
  const individualMultiplier = Math.max(0, config.individualMultiplier || 0);
  const companyWeightPercent = Math.max(0, config.companyWeightPercent || 0);
  const individualWeightPercent = Math.max(0, config.individualWeightPercent || 0);
  const prorationFactor = calculateProrationFactor(
    config.activeDaysWorked,
    config.fullYearWorked
  );

  const performanceFactor =
    config.formulaMode === 'weighted'
      ? (companyWeightPercent / 100) * stipFactor +
        (individualWeightPercent / 100) * individualMultiplier
      : stipFactor * individualMultiplier;

  const finalStipPercent = targetBonusPercent * performanceFactor * prorationFactor;
  const grossStipAmount = Math.round(annualBasePay * (finalStipPercent / 100));

  return {
    annualBasePay,
    prorationFactor,
    performanceFactor,
    finalStipPercent,
    grossStipAmount,
    weightSumPercent: companyWeightPercent + individualWeightPercent,
  };
}

export interface StipReverseInput {
  grossStipReceived: number;
  annualBasePay: number;
  targetBonusPercent: number;
  fullYearWorked: boolean;
  activeDaysWorked: number;
  knownFactorType: 'stipFactor' | 'individualMultiplier';
  knownFactorValue: number;
}

export interface StipReverseResult {
  finalStipPercentPaid: number;
  prorationFactor: number;
  combinedFactor: number | null;
  unknownFactor: number | null;
  unknownFactorType: 'stipFactor' | 'individualMultiplier';
}

export function calculateReverseStip(input: StipReverseInput): StipReverseResult {
  const gross = Math.max(0, input.grossStipReceived || 0);
  const base = Math.max(0, input.annualBasePay || 0);
  const target = Math.max(0, input.targetBonusPercent || 0);
  const known = Math.max(0, input.knownFactorValue || 0);
  const prorationFactor = calculateProrationFactor(
    input.activeDaysWorked,
    input.fullYearWorked
  );

  const finalStipPercentPaid = base > 0 ? (gross / base) * 100 : 0;
  const denom = target * prorationFactor;
  const combinedFactor = denom > 0 ? finalStipPercentPaid / denom : null;
  const unknownFactor = combinedFactor !== null && known > 0 ? combinedFactor / known : null;
  const unknownFactorType =
    input.knownFactorType === 'stipFactor' ? 'individualMultiplier' : 'stipFactor';

  return {
    finalStipPercentPaid,
    prorationFactor,
    combinedFactor,
    unknownFactor,
    unknownFactorType,
  };
}
