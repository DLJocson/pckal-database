/*
    File: frontend/src/components/domain/RatingStars.tsx
    Target Object(s): UI module rendering vw_product_ratings / vw_vendor_ratings averages and review counts
    Description: Star-rating display component supporting read-only aggregate display and interactive input mode for the review form (product_rating and seller_rating).
    Prerequisites: frontend/src/types/api.types.ts rating fields, theme/tokens.css
*/

import { useState } from 'react';
import { Star } from 'lucide-react';

export function RatingStars({
  value,
  size = 13,
  onChange,
  label,
}: {
  value: number;
  size?: number;
  onChange?: (value: number) => void;
  label?: string;
}) {
  const [hover, setHover] = useState(0);
  const interactive = Boolean(onChange);

  return (
    <div className="flex items-center gap-0.5" role={interactive ? 'radiogroup' : undefined} aria-label={label}>
      {[1, 2, 3, 4, 5].map((n) => {
        const filled = (hover || value) >= n;
        return (
          <button
            key={n}
            type="button"
            disabled={!interactive}
            role={interactive ? 'radio' : undefined}
            aria-checked={interactive ? value === n : undefined}
            aria-label={interactive ? `${n} star${n === 1 ? '' : 's'}` : undefined}
            onMouseEnter={() => onChange && setHover(n)}
            onMouseLeave={() => onChange && setHover(0)}
            onClick={() => onChange && onChange(n)}
            className={
              interactive
                ? 'cursor-pointer rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-[#9929EA]/50'
                : 'cursor-default'
            }
          >
            <Star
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