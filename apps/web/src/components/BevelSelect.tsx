import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Check, ChevronDown } from 'lucide-react';

export interface BevelSelectOption {
  value: string;
  label: string;
}

interface BevelSelectProps {
  id?: string;
  ariaLabel: string;
  value: string;
  options: ReadonlyArray<BevelSelectOption>;
  onChange: (value: string) => void;
  placeholder?: string;
  icon?: ReactNode;
  variant?: 'toolbar' | 'well';
  align?: 'left' | 'right';
  className?: string;
  menuClassName?: string;
}

export function BevelSelect({
  id,
  ariaLabel,
  value,
  options,
  onChange,
  placeholder = 'Select...',
  icon,
  variant = 'well',
  align = 'left',
  className = '',
  menuClassName = '',
}: BevelSelectProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    function onMouseDown(e: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', onMouseDown);
    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      document.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('keydown', onKeyDown, true);
    };
  }, [open]);

  const selected = options.find((o) => o.value === value);
  const displayLabel = selected ? selected.label : placeholder;
  const isDisabled = options.length === 0;

  const triggerBase =
    variant === 'toolbar'
      ? 'h-9 bevel-btn-dark rounded-[9px] px-3 text-xs font-medium text-[#f2f4f7]'
      : 'min-h-[36px] bevel-well rounded-[9px] px-3 py-2 text-xs text-[#f2f4f7] focus:border-[#3c4047]';

  return (
    <div ref={rootRef} className={`relative ${variant === 'well' ? 'w-full' : 'inline-block'} ${className}`}>
      <button
        id={id}
        type="button"
        disabled={isDisabled}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className={`flex w-full items-center justify-between gap-2 text-left saas-transition focus:outline-none disabled:opacity-50 ${triggerBase}`}
      >
        <span className="flex min-w-0 items-center gap-1.5">
          {icon && <span className="shrink-0 text-[#a1a7b0]">{icon}</span>}
          <span className="truncate">{displayLabel}</span>
        </span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 text-[#a1a7b0] transition-transform duration-150 ${
            open ? 'rotate-180' : ''
          }`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label={ariaLabel}
          className={`absolute top-[calc(100%+6px)] z-50 min-w-full w-max max-w-[300px] max-h-64 overflow-y-auto rounded-[10px] bevel-card p-1.5 shadow-2xl ${
            align === 'right' ? 'right-0' : 'left-0'
          } ${menuClassName}`}
        >
          {options.map((opt) => {
            const isSelected = opt.value === value;
            return (
              <button
                key={opt.value}
                type="button"
                role="option"
                aria-selected={isSelected}
                onClick={() => {
                  onChange(opt.value);
                  setOpen(false);
                }}
                className={`flex w-full items-center justify-between gap-3 rounded-[7px] px-2.5 py-1.5 text-left text-xs saas-transition ${
                  isSelected
                    ? 'bg-[#2e3032] font-medium text-[#f2f4f7]'
                    : 'text-[#a1a7b0] hover:bg-[#2e3032] hover:text-[#f2f4f7]'
                }`}
              >
                <span className="truncate">{opt.label}</span>
                {isSelected && <Check className="h-3.5 w-3.5 shrink-0 text-[#a9ff9d]" aria-hidden="true" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
