import {
  Award,
  Building2,
  CalendarClock,
  CalendarDays,
  Gift,
  IndianRupee,
  LayoutDashboard,
  Moon,
  PieChart,
  ReceiptText,
  Scale,
  Sun,
  Wallet,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  DeductionCapsCard,
  MonthEventStrip,
  MonthlyBarReportChart,
  MonthlyCashflowChart,
  RupeeSplitDonut,
} from './components/Charts';
import { Header } from './components/Header';
import { LeavePlannerState, LeavePlannerView } from './components/LeavePlannerView';
import { PrivacyBadge } from './components/NumberField';
import { SalaryInputPanel } from './components/SalaryInputPanel';
import { StipView } from './components/StipView';
import { SummaryBanner } from './components/SummaryBanner';
import { TaxBreakdownView } from './components/TaxBreakdownView';
import { createDefaultProfile, createSampleProfile } from './engine/defaults';
import { LATEST_INDIA_CPI_INFLATION } from './engine/leaveComparison';
import { calculateAnnualPayrollAndTax } from './engine/monthlyPayroll';
import {
  clearProfileStorage,
  exportProfileToJson,
  loadProfileFromStorage,
  parseImportedProfile,
  saveProfileToStorage,
} from './engine/storage';
import { TaxProfile, TaxRegime } from './engine/types';
import { formatINR } from './utils/format';

type NavSection =
  | 'overview'
  | 'salary'
  | 'stip'
  | 'leavePlanner'
  | 'state'
  | 'extras'
  | 'deductions'
  | 'taxinfo'
  | 'breakdown'
  | 'payroll'
  | 'split';

type ThemeMode = 'light' | 'dark';

interface NoticeState {
  text: string;
  tone: 'ok' | 'error';
  undoSnapshot?: TaxProfile;
}

const THEME_KEY = 'tax-calc-theme';

const SECTION_TITLES: Record<NavSection, string> = {
  overview: 'Dashboard',
  salary: 'Salary',
  stip: 'STIP calculator',
  leavePlanner: 'Leave planner',
  state: 'Tamil Nadu tax',
  extras: 'Extras & events',
  deductions: 'Deductions',
  taxinfo: 'Tax info',
  breakdown: 'Tax breakdown',
  payroll: 'Apr–Mar payroll',
  split: 'Rupee split',
};

function loadInitialTheme(): ThemeMode {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    return saved === 'light' ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
}

function createInitialLeavePlannerState(profile: TaxProfile): LeavePlannerState {
  const existingDays = profile.leaveEncashments.reduce((s, le) => s + Math.max(0, le.days || 0), 0);
  const firstExisting = profile.leaveEncashments[0];
  return {
    days: existingDays > 0 ? existingDays : 10,
    rateBasis: firstExisting?.rateBasis ?? 'basic30',
    customDailyRate: firstExisting?.customDailyRate ?? 2000,
    payoutMonth: firstExisting?.payoutMonth ?? 11,
    isRetirement: firstExisting?.isRetirement ?? false,
    nextYearHikePercent: 10,
    expectedReturnPercent: 0,
    adjustForInflation: false,
    inflationPercent: LATEST_INDIA_CPI_INFLATION.combinedPercent,
    includeCurrentExtrasNextYear: true,
    excludeExistingLeaves: profile.leaveEncashments.length > 0,
    regimeMode: 'auto',
  };
}

export default function App() {
  const [profile, setProfile] = useState<TaxProfile>(() => loadProfileFromStorage());
  const [theme, setTheme] = useState<ThemeMode>(loadInitialTheme);
  const [section, setSection] = useState<NavSection>('overview');
  const [activeRegimeOverride, setActiveRegimeOverride] = useState<TaxRegime | null>(null);
  const [asOfMonthOverride, setAsOfMonthOverride] = useState<number | null>(null);
  const [leavePlannerState, setLeavePlannerState] = useState<LeavePlannerState>(() =>
    createInitialLeavePlannerState(loadProfileFromStorage())
  );
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notice, setNotice] = useState<NoticeState | null>(null);
  const [lastSavedAt, setLastSavedAt] = useState<string>('');
  const timerRef = useRef<number | null>(null);
  const menuButtonRef = useRef<HTMLButtonElement | null>(null);
  const closeMenuButtonRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    closeMenuButtonRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileMenuOpen(false);
        menuButtonRef.current?.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [mobileMenuOpen]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  useEffect(() => {
    saveProfileToStorage(profile);
    setLastSavedAt(
      new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })
    );
  }, [profile]);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  const result = useMemo(() => calculateAnnualPayrollAndTax(profile), [profile]);
  const activeRegime = activeRegimeOverride ?? result.recommendedRegime;

  const showNotice = (next: NoticeState, persist = false) => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setNotice(next);
    if (!persist && !next.undoSnapshot && next.tone !== 'error') {
      timerRef.current = window.setTimeout(() => {
        setNotice(null);
        timerRef.current = null;
      }, 4500);
    }
  };

  const handleImport = async (file: File) => {
    try {
      const text = await file.text();
      const imported = parseImportedProfile(text);
      const snapshot = profile;
      setProfile(imported);
      showNotice({ text: `Imported ${file.name}.`, tone: 'ok', undoSnapshot: snapshot });
    } catch {
      showNotice(
        {
          text: 'Unable to read file. Select a JSON file exported from this calculator.',
          tone: 'error',
        },
        true
      );
    }
  };

  const handleReset = () => {
    const snapshot = profile;
    clearProfileStorage();
    setProfile(createDefaultProfile());
    showNotice({ text: 'Data cleared.', tone: 'ok', undoSnapshot: snapshot });
  };

  const handleLoadSample = () => {
    const snapshot = profile;
    setProfile(createSampleProfile());
    showNotice({ text: 'Example loaded.', tone: 'ok', undoSnapshot: snapshot });
  };

  const handleUndo = () => {
    if (notice?.undoSnapshot) {
      setProfile(notice.undoSnapshot);
      showNotice({ text: 'Previous numbers restored.', tone: 'ok' });
    }
  };

  const mainNav: { id: NavSection; label: string; icon: React.ReactNode }[] = [
    { id: 'overview', label: 'Dashboard', icon: <LayoutDashboard className="h-[18px] w-[18px]" strokeWidth={1.75} /> },
    { id: 'salary', label: 'Salary', icon: <Wallet className="h-[18px] w-[18px]" strokeWidth={1.75} /> },
    { id: 'stip', label: 'STIP', icon: <Award className="h-[18px] w-[18px]" strokeWidth={1.75} /> },
    { id: 'leavePlanner', label: 'Leave planner', icon: <CalendarClock className="h-[18px] w-[18px]" strokeWidth={1.75} /> },
    { id: 'state', label: 'TN tax', icon: <Building2 className="h-[18px] w-[18px]" strokeWidth={1.75} /> },
    { id: 'extras', label: 'Extras', icon: <Gift className="h-[18px] w-[18px]" strokeWidth={1.75} /> },
    { id: 'deductions', label: 'Deductions', icon: <ReceiptText className="h-[18px] w-[18px]" strokeWidth={1.75} /> },
  ];

  const reportNav: { id: NavSection; label: string; icon: React.ReactNode }[] = [
    { id: 'taxinfo', label: 'Tax info', icon: <IndianRupee className="h-[18px] w-[18px]" strokeWidth={1.75} /> },
    { id: 'breakdown', label: 'Breakdown', icon: <Scale className="h-[18px] w-[18px]" strokeWidth={1.75} /> },
    { id: 'payroll', label: 'Apr–Mar payroll', icon: <CalendarDays className="h-[18px] w-[18px]" strokeWidth={1.75} /> },
    { id: 'split', label: 'Rupee split', icon: <PieChart className="h-[18px] w-[18px]" strokeWidth={1.75} /> },
  ];

  const closeMobileMenu = () => {
    setMobileMenuOpen(false);
    menuButtonRef.current?.focus();
  };

  const selectSection = (next: NavSection) => {
    setSection(next);
    setMobileMenuOpen(false);
  };

  const sidebarContent = (
    <div className="flex h-full flex-col border-r border-line bg-surface">
      <div className="flex items-center justify-between px-4 py-5">
        <div className="flex min-w-0 items-center gap-2.5">
          <img
            src={`${import.meta.env.BASE_URL}favicon.svg`}
            alt=""
            aria-hidden="true"
            className="h-10 w-10 shrink-0"
          />
          <div className="min-w-0">
            <p className="text-lg leading-tight font-bold tracking-[-0.025em] text-accent">TaxPine</p>
            <p className="whitespace-nowrap text-xs font-medium text-ink-muted">Tamil Nadu · FY {profile.financialYear}</p>
          </div>
        </div>
        <button
          ref={closeMenuButtonRef}
          type="button"
          aria-label="Close navigation menu"
          onClick={closeMobileMenu}
          className="rounded-md p-1.5 text-ink-muted hover:bg-subtle hover:text-ink lg:hidden"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <nav aria-label="Main navigation" className="flex-1 space-y-6 py-2">
        <div className="space-y-0.5">
          {mainNav.map((item) => {
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => selectSection(item.id)}
                className={`mx-3 flex w-[calc(100%-1.5rem)] items-center gap-3 rounded-[10px] px-3.5 py-2.5 text-[0.9375rem] font-medium transition ${
                  active
                    ? 'nav-active font-semibold'
                    : 'border border-transparent text-ink-muted hover:bg-subtle/60 hover:text-ink'
                }`}
              >
                <span className={active ? 'text-accent' : ''}>{item.icon}</span>
                {item.label}
              </button>
            );
          })}
        </div>

        <div className="space-y-0.5">
          <p className="px-6 pb-1 text-xs font-semibold tracking-wider text-ink-muted uppercase">
            Reports
          </p>
          {reportNav.map((item) => {
            const active = section === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={active ? 'page' : undefined}
                onClick={() => selectSection(item.id)}
                className={`mx-3 flex w-[calc(100%-1.5rem)] items-center gap-3 rounded-[10px] px-3.5 py-2.5 text-[0.9375rem] font-medium transition ${
                  active
                    ? 'nav-active font-semibold'
                    : 'border border-transparent text-ink-muted hover:bg-subtle/60 hover:text-ink'
                }`}
              >
                <span className={active ? 'text-accent' : ''}>{item.icon}</span>
                {item.label}
              </button>
            );
          })}
        </div>
      </nav>

      <div className="space-y-3 border-t border-line px-5 py-4">
        <button
          type="button"
          role="switch"
          aria-checked={theme === 'dark'}
          aria-label="Dark theme"
          onClick={() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))}
          className="flex w-full items-center gap-2.5 text-sm font-medium text-ink-secondary transition hover:text-ink"
        >
          <span
            className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition ${
              theme === 'dark' ? 'bg-accent' : 'bg-line-strong'
            }`}
          >
            <span
              className={`inline-flex h-3.5 w-3.5 items-center justify-center rounded-full bg-surface shadow transition ${
                theme === 'dark' ? 'translate-x-[18px]' : 'translate-x-1'
              }`}
            />
          </span>
          <span className="inline-flex items-center gap-1.5">
            {theme === 'dark' ? (
              <Moon className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
            ) : (
              <Sun className="h-3.5 w-3.5 text-warning" aria-hidden="true" />
            )}
            Dark theme
          </span>
        </button>

        <div className="flex items-center justify-between gap-2 text-xs text-ink-muted">
          <PrivacyBadge />
          {lastSavedAt && <span className="tabular-nums">Saved {lastSavedAt}</span>}
        </div>
      </div>
    </div>
  );

  const isInputOnly =
    section === 'salary' ||
    section === 'state' ||
    section === 'extras' ||
    section === 'deductions';
  const isReportOnly =
    section === 'taxinfo' ||
    section === 'breakdown' ||
    section === 'payroll' ||
    section === 'split';
  const isTie = result.taxSavings === 0;

  return (
    <div className="flex min-h-screen bg-canvas text-ink">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-[10px] focus:bg-accent focus:px-3 focus:py-1.5 focus:text-sm focus:font-medium focus:text-white"
      >
        Skip to content
      </a>

      <aside className="hidden lg:sticky lg:top-0 lg:block lg:h-screen lg:w-60 lg:shrink-0">
        {sidebarContent}
      </aside>

      {mobileMenuOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Navigation menu"
          className="fixed inset-0 z-40 flex lg:hidden"
        >
          <div className="w-[272px] shrink-0 shadow-xl">{sidebarContent}</div>
          <button
            type="button"
            tabIndex={-1}
            aria-hidden="true"
            onClick={closeMobileMenu}
            className="flex-1 bg-black/50"
          />
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <Header
          title={SECTION_TITLES[section]}
          financialYear={profile.financialYear}
          onChangeFY={(fy) => setProfile((prev) => ({ ...prev, financialYear: fy }))}
          onExport={() => {
            exportProfileToJson(profile);
            showNotice({ text: 'Exported JSON file.', tone: 'ok' });
          }}
          onImport={handleImport}
          onLoadSample={handleLoadSample}
          onReset={handleReset}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          menuButtonRef={menuButtonRef}
        />

        <main
          id="main-content"
          className="mx-auto w-full max-w-[1620px] flex-1 space-y-5 px-4 pt-2 pb-8 sm:px-6 lg:px-7"
        >
          {section === 'overview' ? (
            result.totals.totalGross === 0 ? (
              <div className="ui-card flex flex-col items-center justify-center gap-4 px-6 py-14 text-center">
                <span className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-accent-soft text-accent">
                  <Wallet className="h-6 w-6" strokeWidth={1.75} aria-hidden="true" />
                </span>
                <div className="max-w-md space-y-1.5">
                  <h2 className="text-lg font-semibold text-ink">No salary entered yet</h2>
                  <p className="text-sm text-ink-muted">
                    Add your monthly salary to calculate New vs. Old regime tax, Tamil Nadu PT, STIP, and take-home pay.
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setSection('salary')}
                    className="rounded-[10px] bg-accent px-4 py-2 text-sm font-medium text-white transition hover:bg-accent-hover"
                  >
                    Enter salary
                  </button>
                  <button
                    type="button"
                    onClick={handleLoadSample}
                    className="rounded-[10px] border border-line-strong bg-surface px-4 py-2 text-sm font-medium text-ink transition hover:bg-subtle"
                  >
                    Load example
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-5">
                {/* Spectra Bento Top Row: Hero Take-Home (4 cols) | Readable Cashflow Curve (8 cols) */}
                <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
                  <div className="spectra-hero-card flex flex-col justify-between p-5 lg:col-span-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <span
                          className="inline-flex h-10 w-10 items-center justify-center rounded-[10px]"
                          style={{ backgroundColor: 'var(--hero-badge-bg)' }}
                        >
                          <Wallet className="h-5 w-5" strokeWidth={1.9} aria-hidden="true" />
                        </span>
                        <div>
                          <p className="text-base font-semibold leading-tight">Take-home</p>
                          <p
                            className="text-xs font-medium"
                            style={{ color: 'var(--hero-muted)' }}
                          >
                            {isTie
                              ? 'Both regimes tie'
                              : `${result.recommendedRegime === 'new' ? 'New' : 'Old'} regime (lower tax)`}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSection('salary')}
                        className="rounded-md px-2.5 py-1 text-xs font-semibold transition hover:opacity-80"
                        style={{ backgroundColor: 'var(--hero-badge-bg)' }}
                      >
                        Edit salary
                      </button>
                    </div>

                    <div className="mt-6">
                      <p
                        className="text-xs font-medium"
                        style={{ color: 'var(--hero-muted)' }}
                      >
                        {isTie
                          ? `FY ${profile.financialYear} · Equal tax`
                          : `Saves ${formatINR(result.taxSavings)} / yr vs. ${
                              result.recommendedRegime === 'new' ? 'old' : 'new'
                            }`}
                      </p>
                      <p className="tabular-nums mt-1 text-[2rem] leading-tight font-bold tracking-[-0.03em]">
                        {formatINR(
                          result.recommendedRegime === 'old'
                            ? result.totals.totalNetInHandOld
                            : result.totals.totalNetInHandNew
                        )}
                      </p>
                      <p
                        className="tabular-nums mt-1 text-sm font-medium"
                        style={{ color: 'var(--hero-muted)' }}
                      >
                        {formatINR(
                          (result.recommendedRegime === 'old'
                            ? result.totals.totalNetInHandOld
                            : result.totals.totalNetInHandNew) / 12
                        )}{' '}
                        / month average
                      </p>
                    </div>

                    <div
                      className="mt-5 grid grid-cols-2 gap-3 border-t pt-3 text-xs font-medium"
                      style={{ borderColor: 'var(--hero-divider)', color: 'var(--hero-muted)' }}
                    >
                      <div>
                        <span>Annual gross</span>
                        <p className="tabular-nums text-sm font-semibold" style={{ color: 'var(--hero-ink)' }}>
                          {formatINR(result.totals.totalGross)}
                        </p>
                      </div>
                      <div className="text-right">
                        <span>Tax (New / Old)</span>
                        <p className="tabular-nums text-sm font-semibold" style={{ color: 'var(--hero-ink)' }}>
                          {formatINR(result.newRegime.totalTax)} / {formatINR(result.oldRegime.totalTax)}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="lg:col-span-8">
                    <MonthlyCashflowChart
                      result={result}
                      regime={activeRegime}
                      onRegimeChange={setActiveRegimeOverride}
                    />
                  </div>
                </div>

                {/* Spectra Bento Bottom Row: Wide Tax info/Breakdown/Payroll | Right Donut + Bar Report + Calendar */}
                <div className="grid grid-cols-1 items-start gap-5 2xl:grid-cols-[minmax(0,1fr)_360px]">
                  <TaxBreakdownView
                    initialTab="taxinfo"
                    result={result}
                    selectedRegime={activeRegime}
                    onRegimeChange={setActiveRegimeOverride}
                    asOfMonth={asOfMonthOverride}
                    onAsOfMonthChange={setAsOfMonthOverride}
                    onEnterActualTds={() => setSection('extras')}
                  />
                  <div className="grid grid-cols-1 gap-5 md:grid-cols-2 2xl:grid-cols-1">
                    <RupeeSplitDonut
                      result={result}
                      regime={activeRegime}
                      onRegimeChange={setActiveRegimeOverride}
                    />
                    <MonthlyBarReportChart result={result} regime={activeRegime} />
                    <div className="md:col-span-2 2xl:col-span-1">
                      <MonthEventStrip
                        result={result}
                        onSelectMonth={() => setSection('payroll')}
                      />
                    </div>
                  </div>
                </div>

                <DeductionCapsCard
                  profile={profile}
                  result={result}
                  onJumpToDeductions={() => setSection('deductions')}
                />
              </div>
            )
          ) : (
            <SummaryBanner result={result} />
          )}

          {section === 'stip' && (
            <StipView profile={profile} result={result} onChange={setProfile} />
          )}

          {section === 'leavePlanner' && (
            <LeavePlannerView
              profile={profile}
              state={leavePlannerState}
              onStateChange={setLeavePlannerState}
            />
          )}

          {isInputOnly && (
            <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
              <SalaryInputPanel
                key={section}
                initialTab={section}
                profile={profile}
                onChange={setProfile}
                onOpenStip={() => setSection('stip')}
                onNotifyUndo={(label, snapshot) =>
                  showNotice({ text: label, tone: 'ok', undoSnapshot: snapshot })
                }
              />
              <div className="space-y-5">
                {section === 'deductions' ? (
                  <DeductionCapsCard profile={profile} result={result} />
                ) : (
                  <div className="ui-card space-y-3 p-5">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="text-base font-semibold text-ink">Live tax impact</h2>
                      <button
                        type="button"
                        onClick={() => setSection('taxinfo')}
                        className="text-[0.8125rem] font-medium text-accent hover:underline"
                      >
                        Tax info
                      </button>
                    </div>
                    <dl className="divide-y divide-line text-sm">
                      <div className="flex justify-between py-2">
                        <dt className="text-ink-secondary">Annual gross pay</dt>
                        <dd className="tabular-nums font-medium text-ink">
                          {formatINR(result.totals.totalGross)}
                        </dd>
                      </div>
                      <div className="flex justify-between py-2">
                        <dt className="text-ink-secondary">Income tax ({activeRegime === 'new' ? 'New' : 'Old'})</dt>
                        <dd className="tabular-nums font-semibold text-danger">
                          {formatINR(activeRegime === 'new' ? result.newRegime.totalTax : result.oldRegime.totalTax)}
                        </dd>
                      </div>
                      <div className="flex justify-between py-2">
                        <dt className="text-ink-secondary">Tamil Nadu PT</dt>
                        <dd className="tabular-nums font-medium text-warning">
                          {formatINR(result.totals.totalProfessionalTax)}
                        </dd>
                      </div>
                      <div className="flex justify-between py-2">
                        <dt className="text-ink-secondary">Actual TDS entered</dt>
                        <dd className="tabular-nums font-medium text-positive">
                          {formatINR(result.totals.totalActualTds + result.totals.totalSupplementaryTax)}
                        </dd>
                      </div>
                    </dl>
                  </div>
                )}
                <MonthEventStrip
                  result={result}
                  onSelectMonth={() => setSection('payroll')}
                />
              </div>
            </div>
          )}

          {isReportOnly && (
            <div className="space-y-5">
              {section === 'split' && (
                <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                  <RupeeSplitDonut
                    result={result}
                    regime={activeRegime}
                    onRegimeChange={setActiveRegimeOverride}
                  />
                  <DeductionCapsCard
                    profile={profile}
                    result={result}
                    onJumpToDeductions={() => setSection('deductions')}
                  />
                </div>
              )}
              {section === 'payroll' && (
                <MonthlyCashflowChart
                  result={result}
                  regime={activeRegime}
                  onRegimeChange={setActiveRegimeOverride}
                />
              )}
              <TaxBreakdownView
                initialTab={
                  section === 'taxinfo'
                    ? 'taxinfo'
                    : section === 'payroll'
                      ? 'monthly'
                      : section === 'split'
                        ? 'visual'
                        : 'comparison'
                }
                result={result}
                selectedRegime={activeRegime}
                onRegimeChange={setActiveRegimeOverride}
                asOfMonth={asOfMonthOverride}
                onAsOfMonthChange={setAsOfMonthOverride}
                onEnterActualTds={() => setSection('extras')}
              />
            </div>
          )}

          <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-4 text-[0.8125rem] text-ink-muted">
            <p>
              FY 2025–26 and FY 2026–27 slabs. Tamil Nadu PT uses Greater Chennai Corporation rates.
            </p>
            {lastSavedAt && <p className="tabular-nums">Saved locally at {lastSavedAt}</p>}
          </footer>
        </main>
      </div>

      {/* Sibling live regions (never nest role="alert" inside role="status") */}
      <div className="pointer-events-none fixed right-5 bottom-5 z-50 max-w-sm space-y-2">
        <div role="status" aria-live="polite" aria-atomic="true">
          {notice && notice.tone === 'ok' && (
            <div className="pointer-events-auto flex items-center gap-3 rounded-[10px] border border-line-strong bg-surface-elevated px-4 py-3 text-sm font-medium text-ink shadow-lg">
              <span className="flex-1">{notice.text}</span>
              {notice.undoSnapshot && (
                <button
                  type="button"
                  onClick={handleUndo}
                  className="rounded-md bg-accent px-2.5 py-1 text-xs font-semibold text-white transition hover:bg-accent-hover"
                >
                  Undo
                </button>
              )}
              <button
                type="button"
                aria-label="Dismiss message"
                onClick={() => setNotice(null)}
                className="rounded-md p-0.5 text-ink-muted hover:text-ink"
              >
                <X className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
        <div role="alert" aria-live="assertive" aria-atomic="true">
          {notice && notice.tone === 'error' && (
            <div className="pointer-events-auto flex items-center gap-3 rounded-[10px] border border-danger/40 bg-danger-soft px-4 py-3 text-sm font-medium text-danger shadow-lg">
              <span className="flex-1">{notice.text}</span>
              <button
                type="button"
                aria-label="Dismiss error"
                onClick={() => setNotice(null)}
                className="rounded-md p-0.5 opacity-80 hover:opacity-100"
              >
                <X className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
