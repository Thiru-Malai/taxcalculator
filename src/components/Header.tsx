import { Download, Menu, RotateCcw, Upload } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import { FinancialYear } from '../engine/types';

interface HeaderProps {
  title: string;
  financialYear: FinancialYear;
  onChangeFY: (fy: FinancialYear) => void;
  onExport: () => void;
  onImport: (file: File) => void;
  onLoadSample: () => void;
  onReset: () => void;
  onOpenMobileMenu: () => void;
  menuButtonRef?: React.RefObject<HTMLButtonElement | null>;
}

export const Header: React.FC<HeaderProps> = ({
  title,
  financialYear,
  onChangeFY,
  onExport,
  onImport,
  onLoadSample,
  onReset,
  onOpenMobileMenu,
  menuButtonRef,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const resetWrapRef = useRef<HTMLDivElement | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    if (!confirmReset) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setConfirmReset(false);
    };
    const onPointerDown = (e: MouseEvent) => {
      if (resetWrapRef.current && !resetWrapRef.current.contains(e.target as Node)) {
        setConfirmReset(false);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onPointerDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onPointerDown);
    };
  }, [confirmReset]);

  return (
    <header className="bg-canvas/90 backdrop-blur-sm lg:sticky lg:top-0 lg:z-20">
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 pt-4 pb-2 sm:px-6 lg:px-7">
        <div className="flex items-center gap-3">
          <button
            ref={menuButtonRef}
            type="button"
            aria-label="Open navigation menu"
            onClick={onOpenMobileMenu}
            className="inline-flex h-10 w-10 items-center justify-center rounded-[10px] border border-line bg-surface text-ink-secondary hover:bg-subtle lg:hidden"
          >
            <Menu className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          </button>
          <h1 className="text-2xl font-semibold tracking-[-0.02em] text-ink">{title}</h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Financial year"
            className="inline-flex rounded-[10px] border border-line bg-surface p-0.5"
          >
            {(['2025-26', '2026-27'] as FinancialYear[]).map((fy) => (
              <button
                key={fy}
                type="button"
                aria-pressed={financialYear === fy}
                onClick={() => onChangeFY(fy)}
                className={`rounded-md px-3 py-1.5 text-[0.8125rem] font-semibold transition ${
                  financialYear === fy
                    ? 'bg-accent text-white'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                FY {fy}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => {
              setConfirmReset(false);
              onLoadSample();
            }}
            className="rounded-[10px] border border-line bg-surface px-3 py-1.5 text-sm font-medium text-ink-secondary transition hover:border-line-strong hover:text-ink"
          >
            Example
          </button>

          <button
            type="button"
            onClick={onExport}
            className="inline-flex items-center gap-1.5 rounded-[10px] border border-line bg-surface px-3 py-1.5 text-sm font-medium text-ink-secondary transition hover:border-line-strong hover:text-ink"
          >
            <Download className="h-3.5 w-3.5 text-ink-muted" strokeWidth={1.75} aria-hidden="true" />
            Export
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-[10px] border border-line bg-surface px-3 py-1.5 text-sm font-medium text-ink-secondary transition hover:border-line-strong hover:text-ink"
          >
            <Upload className="h-3.5 w-3.5 text-ink-muted" strokeWidth={1.75} aria-hidden="true" />
            Import
          </button>

          <div ref={resetWrapRef} className="relative">
            <button
              type="button"
              aria-expanded={confirmReset}
              onClick={() => setConfirmReset((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-[10px] border border-line bg-surface px-3 py-1.5 text-sm font-medium text-ink-muted transition hover:border-danger/40 hover:bg-danger-soft hover:text-danger"
            >
              <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              Reset
            </button>

            {confirmReset && (
              <div
                role="dialog"
                aria-label="Confirm clearing saved data"
                className="ui-card absolute right-0 z-30 mt-2 w-64 space-y-2.5 p-3.5"
              >
                <p className="text-[0.8125rem] font-medium text-ink">
                  Clear all saved data for this browser?
                </p>
                <p className="text-xs text-ink-muted">
                  You can click Undo in the toast right after.
                </p>
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="rounded-md border border-line bg-surface px-2.5 py-1 text-xs font-medium text-ink-secondary hover:text-ink"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmReset(false);
                      onReset();
                    }}
                    className="rounded-md bg-danger px-2.5 py-1 text-xs font-semibold text-white transition hover:opacity-90"
                  >
                    Clear data
                  </button>
                </div>
              </div>
            )}
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            aria-label="Import saved JSON file"
            className="sr-only"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) {
                onImport(file);
                e.target.value = '';
              }
            }}
          />
        </div>
      </div>
    </header>
  );
};
