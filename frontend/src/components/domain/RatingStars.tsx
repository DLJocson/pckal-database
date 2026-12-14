/*
    File: frontend/src/components/domain/RatingStars.tsx
    Target Object(s): UI module rendering vw_product_ratings / vw_vendor_ratings averages and interactive review inputs
    Description: Star-rating component supporting accessible read-only img display (with screen-reader labels) and full WAI-ARIA radiogroup keyboard navigation for interactive product_rating and seller_rating inputs.
    Prerequisites: frontend/src/types/api.types.ts rating fields, theme/tokens.css
*/

import { useRef, useState, type KeyboardEvent } from 'react';
import { Star } from 'lucide-react';

export interface RatingStarsProps {
  value: number;
  size?: number;
  onChange?: (value: number) => void;
  label?: string;
  id?: string;
  ariaDescribedBy?: string;
  ariaInvalid?: boolean;
  className?: string;
}

export function RatingStars({
  value,
  size = 13,
  onChange,
  label,
  id,
  ariaDescribedBy,
  ariaInvalid = false,
  className = '',
}: RatingStarsProps) {
  const [hover, setHover] = useState(0);
  const buttonRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const interactive = Boolean(onChange);

  const clampedValue = Math.max(0, Math.min(5, Number.isFinite(value) ? value : 0));
  const formattedValue = Number.isInteger(clampedValue) ? String(clampedValue) : clampedValue.toFixed(1);

  if (!interactive) {
    const rounded = Math.round(clampedValue);
    const readOnlyLabel = `${label ? `${label}: ` : ''}${formattedValue} out of 5 stars`;
    return (
      <span
        id={id}
        role="img"
        aria-label={readOnlyLabel}
        className={`inline-flex items-center gap-0.5 ${className}`}
      >
        {[1, 2, 3, 4, 5].map((n) => {
          const filled = rounded >= n;
          return (
            <Star
              key={n}
              aria-hidden="true"
              style={{ width: size, height: size }}
              className={
                filled
                  ? 'text-[var(--pckal-gold-text)] fill-[var(--pckal-gold-text)]'
                  : 'text-[var(--pckal-text-secondary)]'
              }
            />
          );
        })}
      </span>
    );
  }

  const activeStar = clampedValue >= 1 && clampedValue <= 5 ? Math.round(clampedValue) : 1;

  const selectAndFocus = (next: number) => {
    const normalized = Math.max(1, Math.min(5, next));
    onChange?.(normalized);
    buttonRefs.current[normalized - 1]?.focus();
  };

  const handleKeyDown = (n: number, ev: KeyboardEvent<HTMLButtonElement>) => {
    switch (ev.key) {
      case 'ArrowRight':
      case 'ArrowUp':
        ev.preventDefault();
        selectAndFocus(n >= 5 ? 1 : n + 1);
        break;
      case 'ArrowLeft':
      case 'ArrowDown':
        ev.preventDefault();
        selectAndFocus(n <= 1 ? 5 : n - 1);
        break;
      case 'Home':
        ev.preventDefault();
        selectAndFocus(1);
        break;
      case 'End':
        ev.preventDefault();
        selectAndFocus(5);
        break;
      case '1':
      case '2':
      case '3':
      case '4':
      case '5':
        ev.preventDefault();
        selectAndFocus(Number(ev.key));
        break;
      default:
        break;
    }
  };

  return (
    <div
      id={id}
      role="radiogroup"
      aria-label={label ?? 'Rating'}
      aria-describedby={ariaDescribedBy}
      aria-invalid={ariaInvalid || undefined}
      className={`inline-flex items-center gap-0.5 ${className}`}
    >
      {[1, 2, 3, 4, 5].map((n) => {
        const filled = (hover || clampedValue) >= n;
        const checked = Math.round(clampedValue) === n;
        return (
          <button
            key={n}
            ref={(el) => {
              buttonRefs.current[n - 1] = el;
            }}
            type="button"
            role="radio"
            aria-checked={checked}
            aria-label={`${n} out of 5 star${n === 1 ? '' : 's'}`}
            tabIndex={activeStar === n ? 0 : -1}
            onMouseEnter={() => setHover(n)}
            onMouseLeave={() => setHover(0)}
            onClick={() => onChange?.(n)}
            onKeyDown={(ev) => handleKeyDown(n, ev)}
            className="cursor-pointer rounded p-0.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#9929EA]/60"
          >
            <Star
              aria-hidden="true"
              style={{ width: size, height: size }}
              className={
                filled
                  ? 'text-[var(--pckal-gold-text)] fill-[var(--pckal-gold-text)]'
                  : 'text-[var(--pckal-text-secondary)]'
              }
            />
          </button>
        );
      })}
    </div>
  );
}
