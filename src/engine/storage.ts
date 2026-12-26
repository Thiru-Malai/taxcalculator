import { createDefaultProfile } from './defaults';
import { TaxProfile } from './types';

const STORAGE_KEY = 'india-tax-calc-tn-v1';

export function loadProfileFromStorage(): TaxProfile {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultProfile();
    const parsed = JSON.parse(raw) as Partial<TaxProfile>;
    return mergeWithDefaults(parsed);
  } catch {
    return createDefaultProfile();
  }
}

export function saveProfileToStorage(profile: TaxProfile): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage quota errors in restricted browser contexts
  }
}

export function clearProfileStorage(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore
  }
}

function mergeWithDefaults(partial: Partial<TaxProfile>): TaxProfile {
  const def = createDefaultProfile();
  return {
    ...def,
    ...partial,
    salary: { ...def.salary, ...(partial.salary || {}) },
    stateConfig: { ...def.stateConfig, ...(partial.stateConfig || {}) },
    deductions: { ...def.deductions, ...(partial.deductions || {}) },
    salaryRevisions: Array.isArray(partial.salaryRevisions)
      ? partial.salaryRevisions.map((r) => ({
          ...r,
          salary: { ...def.salary, ...(r.salary || {}) },
        }))
      : [],
    monthlyOverrides: partial.monthlyOverrides || {},
    bonuses: Array.isArray(partial.bonuses) ? partial.bonuses : [],
    leaveEncashments: Array.isArray(partial.leaveEncashments) ? partial.leaveEncashments : [],
    miscBenefits: Array.isArray(partial.miscBenefits) ? partial.miscBenefits : [],
    supplementaryTaxes: Array.isArray(partial.supplementaryTaxes)
      ? partial.supplementaryTaxes
      : [],
    stip: {
      ...def.stip,
      ...(partial.stip || {}),
      reverse: { ...def.stip.reverse, ...(partial.stip?.reverse || {}) },
      targetHelper: { ...def.stip.targetHelper, ...(partial.stip?.targetHelper || {}) },
    },
  };
}

export function exportProfileToJson(profile: TaxProfile): void {
  const blob = new Blob([JSON.stringify(profile, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `tax-profile-${profile.financialYear}-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export function parseImportedProfile(jsonText: string): TaxProfile {
  const parsed = JSON.parse(jsonText) as Partial<TaxProfile>;
  if (!parsed || typeof parsed !== 'object' || !parsed.salary) {
    throw new Error('Invalid tax profile JSON file.');
  }
  return mergeWithDefaults(parsed);
}
