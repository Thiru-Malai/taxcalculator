import { LEAVE_ENCASHMENT_STATUTORY_CAP } from './taxRules';
import { LeaveEncashmentItem, MonthlySalaryComponents } from './types';

export function getLeaveEncashmentDailyRate(
  item: LeaveEncashmentItem,
  monthlySalary: MonthlySalaryComponents
): number {
  const monthlyGross =
    monthlySalary.basic +
    monthlySalary.hra +
    monthlySalary.specialAllowance +
    monthlySalary.coreAllowance +
    monthlySalary.conveyanceAllowance +
    monthlySalary.da +
    monthlySalary.otherFixed;

  switch (item.rateBasis) {
    case 'basic30':
      return (monthlySalary.basic + monthlySalary.da) / 30;
    case 'basic26':
      return (monthlySalary.basic + monthlySalary.da) / 26;
    case 'gross30':
      return monthlyGross / 30;
    case 'custom':
      return Math.max(0, item.customDailyRate || 0);
  }
}

export interface LeaveEncashmentCalculation {
  dailyRate: number;
  grossAmount: number;
  exemptAmount: number;
  taxableAmount: number;
}

/**
 * Calculates gross, exempt, and taxable portions of leave encashment.
 * - While in active service: 100% taxable under both regimes.
 * - On retirement / resignation (non-govt): Sec 10(10AA) exemption up to ₹25,00,000
 *   or 10 months of Basic+DA (whichever is lower), with optional manual override.
 */
export function calculateLeaveEncashment(
  item: LeaveEncashmentItem,
  monthlySalary: MonthlySalaryComponents
): LeaveEncashmentCalculation {
  const dailyRate = getLeaveEncashmentDailyRate(item, monthlySalary);
  const days = Math.max(0, item.days || 0);
  const grossAmount = Math.round(dailyRate * days);

  if (!item.isRetirement) {
    return {
      dailyRate,
      grossAmount,
      exemptAmount: 0,
      taxableAmount: grossAmount,
    };
  }

  const tenMonthsSalary = Math.round((monthlySalary.basic + monthlySalary.da) * 10);
  const autoExempt = Math.min(grossAmount, LEAVE_ENCASHMENT_STATUTORY_CAP, tenMonthsSalary);
  const exemptAmount =
    item.exemptAmountOverride !== undefined && item.exemptAmountOverride >= 0
      ? Math.min(grossAmount, Math.round(item.exemptAmountOverride))
      : autoExempt;

  return {
    dailyRate,
    grossAmount,
    exemptAmount,
    taxableAmount: Math.max(0, grossAmount - exemptAmount),
  };
}
