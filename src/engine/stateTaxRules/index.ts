import { PtSlab, StateCode } from '../types';
import { TAMIL_NADU_PT_PLUGIN } from './tamilNadu';

export interface StateTaxPlugin {
  code: StateCode;
  name: string;
  frequency: 'half-yearly' | 'monthly';
  annualCap: number;
  defaultH1DeductionMonth: number;
  defaultH2DeductionMonth: number;
  defaultSlabs: PtSlab[];
  notes: string;
  calculateHalfYearlyPT: (halfYearlyGross: number, slabs?: PtSlab[]) => number;
}

export const STATE_TAX_PLUGINS: Record<StateCode, StateTaxPlugin> = {
  TN: TAMIL_NADU_PT_PLUGIN,
};

export function getStateTaxPlugin(code: StateCode): StateTaxPlugin {
  return STATE_TAX_PLUGINS[code];
}
