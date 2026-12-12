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
  return (
    <div className="flex items-center gap-0.5" role={label ? 'radiogroup' : undefined} aria-label={label}>
      {[1, 2, 3, 4, 5].map((n) => {
        const filled = (hover || value) >= n;
        return (
          <button
            key={n}
            type="button"
            disabled={!onChange}
            aria-label={onChange ? `${n} star${n === 1 ? '' : 's'}` : undefined}
            onMouseEnter={() => onChange && setHover(n)}
            onMouseLeave={() => onChange && setHover(0)}
            onClick={() => onChange && onChange(n)}
            className={onChange ? 'cursor-pointer' : 'cursor-default'}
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
