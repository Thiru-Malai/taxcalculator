import { Lock } from 'lucide-react';
import React, { useId, useState } from 'react';

interface NumberFieldProps {
  label: string;
  value: number;
  onChange: (value: number) => void;
  /** Optional handler when user clears the input to empty string */
  onEmpty?: () => void;
  prefix?: string;
  suffix?: string;
  hint?: string;
  error?: string;
  min?: number;
  max?: number;
  step?: number;
  placeholder?: string;
  disabled?: boolean;
  showZero?: boolean;
}

export const NumberField: React.FC<NumberFieldProps> = ({
  label,
  value,
  onChange,
  onEmpty,
  prefix = '₹',
  suffix,
  hint,
  error,
  min = 0,
  max,
  step = 100,
  placeholder = '0',
  disabled = false,
  showZero = true,
}) => {
  const inputId = useId();
  const descId = useId();
  const [isFocused, setIsFocused] = useState(false);

  const exceedsMax = max !== undefined && value > max;
  const belowMin = min !== undefined && value < min;
  const effectiveError =
    error ??
    (exceedsMax
      ? `Max ${prefix}${max}${suffix ? ` ${suffix}` : ''}.`
      : belowMin
        ? `Min ${prefix}${min}${suffix ? ` ${suffix}` : ''}.`
        : undefined);

  const displayValue =
    value === 0 && !showZero && !isFocused ? '' : value === 0 && isFocused ? '0' : String(value);

  return (
    <div className="block">
      <div className="mb-1 flex items-baseline justify-between gap-2">
        <label htmlFor={inputId} className="text-[0.8125rem] font-medium text-ink-secondary">
          {label}
        </label>
        {hint && <span className="tabular-nums text-xs text-ink-muted">{hint}</span>}
      </div>
      <div className="relative flex items-center">
        {prefix && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute left-2.5 text-sm text-ink-muted"
          >
            {prefix}
          </span>
        )}
        <input
          id={inputId}
          type="number"
          inputMode="decimal"
          min={min}
          max={max}
          step={step}
          disabled={disabled}
          aria-invalid={effectiveError ? 'true' : undefined}
          aria-describedby={effectiveError ? descId : undefined}
          value={displayValue}
          placeholder={placeholder}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
          onChange={(e) => {
            const raw = e.target.value;
            if (raw === '') {
              if (onEmpty) {
                onEmpty();
              } else {
                onChange(0);
              }
              return;
            }
            const parsed = Number(raw);
            if (!Number.isNaN(parsed)) {
              onChange(parsed);
            }
          }}
          className={`tabular-nums w-full rounded-[10px] border bg-surface py-2 text-base text-ink transition placeholder:text-ink-muted disabled:bg-subtle disabled:text-ink-muted sm:text-sm ${
            effectiveError
              ? 'border-danger focus-visible:outline-danger'
              : 'border-line-strong hover:border-accent/60 focus-visible:border-accent'
          } ${prefix ? 'pl-6' : 'pl-3'} ${suffix ? 'pr-8' : 'pr-3'}`}
        />
        {suffix && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute right-2.5 text-[0.8125rem] text-ink-muted"
          >
            {suffix}
          </span>
        )}
      </div>
      {effectiveError && (
        <p id={descId} className="mt-1 text-xs font-medium text-danger">
          {effectiveError}
        </p>
      )}
    </div>
  );
};

export const PrivacyBadge: React.FC = () => {
  const [open, setOpen] = useState(false);
  const popoverId = useId();

  return (
    <div className="relative inline-block">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={popoverId}
        onClick={() => setOpen((v) => !v)}
        className="inline-flex items-center gap-1.5 rounded-md border border-line bg-subtle px-2 py-1 text-xs font-medium text-ink-secondary transition hover:border-line-strong hover:text-ink"
      >
        <Lock className="h-3.5 w-3.5 text-positive" strokeWidth={1.75} aria-hidden="true" />
        Local only
      </button>
      {open && (
        <div
          id={popoverId}
          role="region"
          aria-label="Local storage details"
          className="ui-card absolute bottom-full left-0 z-30 mb-2 w-64 p-3 text-xs text-ink-secondary"
        >
          <p className="font-semibold text-ink">Stays on this device</p>
          <p className="mt-1 leading-relaxed text-ink-muted">
            No server, no uploads. Calculations and fonts run locally and save to browser storage.
          </p>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="mt-2 text-[0.8125rem] font-medium text-accent hover:underline"
          >
            Close
          </button>
        </div>
      )}
    </div>
  );
};
