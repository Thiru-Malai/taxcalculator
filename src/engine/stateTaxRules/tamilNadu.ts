import { PtSlab } from '../types';

/**
 * Greater Chennai Corporation benchmark half-yearly Professional Tax slabs (Tamil Nadu).
 * Applied on gross income earned during each 6-month period:
 *   H1: April – September (typically deducted in August or September)
 *   H2: October – March   (typically deducted in January or March)
 * Annual constitutional cap: ₹2,500/year (₹1,250 × 2).
 */
export const TAMIL_NADU_DEFAULT_SLABS: PtSlab[] = [
  { min: 0, max: 21000, tax: 0 },
  { min: 21001, max: 30000, tax: 180 },
  { min: 30001, max: 45000, tax: 425 },
  { min: 45001, max: 60000, tax: 930 },
  { min: 60001, max: 75000, tax: 1025 },
  { min: 75001, max: null, tax: 1250 },
];

export const TAMIL_NADU_PT_PLUGIN = {
  code: 'TN' as const,
  name: 'Tamil Nadu',
  frequency: 'half-yearly' as const,
  annualCap: 2500,
  defaultH1DeductionMonth: 4, // August (0-indexed from April)
  defaultH2DeductionMonth: 9, // January (0-indexed from April)
  defaultSlabs: TAMIL_NADU_DEFAULT_SLABS,
  notes:
    'Half-yearly levy administered by local bodies (Greater Chennai Corporation benchmark). Deducted twice per financial year.',
  calculateHalfYearlyPT(halfYearlyGross: number, slabs: PtSlab[] = TAMIL_NADU_DEFAULT_SLABS): number {
    const gross = Math.max(0, Math.round(halfYearlyGross));
    if (gross <= 0) return 0;

    for (const slab of slabs) {
      const aboveMin = gross >= slab.min;
      const belowMax = slab.max === null || gross <= slab.max;
      if (aboveMin && belowMax) {
        return slab.tax;
      }
    }

    // Fallback: if gross exceeds the last slab's min without catching null max
    const last = slabs[slabs.length - 1];
    return last ? last.tax : 0;
  },
};
