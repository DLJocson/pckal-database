/*
    File: frontend/src/components/domain/OrderStatusStepper.tsx
    Target Object(s): UI module for order/suborder/shipment progress (pending, processing, shipped, partially_shipped, completed, cancelled)
    Description: Semantic ordered-list stepper rendering supported backend order/suborder statuses with accessible current-step semantics and optional reduced-motion-safe active step indicator.
    Prerequisites: frontend/src/types/api.types.ts overall_status, theme/tokens.css
*/

const STEPS = ['pending', 'processing', 'shipped', 'completed'] as const;
const RANK: Record<string, number> = {
  pending: 0,
  processing: 1,
  shipped: 2,
  partially_shipped: 2,
  completed: 3,
};

export interface OrderStatusStepperProps {
  status: string;
  showCancelled?: boolean;
  animateActive?: boolean;
  ariaLabel?: string;
}

export function OrderStatusStepper({
  status,
  showCancelled = true,
  animateActive = true,
  ariaLabel = 'Order status progress',
}: OrderStatusStepperProps) {
  const rank = RANK[status];
  const cancelled = status === 'cancelled';
  const partially = status === 'partially_shipped';

  return (
    <ol aria-label={ariaLabel} className="flex flex-wrap items-center gap-2 text-[11px] list-none m-0 p-0">
      {STEPS.map((step, idx) => {
        const done = !cancelled && rank !== undefined && rank >= idx;
        const current = !cancelled && rank === idx;
        const activeInProgress = current && status !== 'completed';
        const label = step === 'shipped' && partially && idx === 2 ? 'partially shipped' : step;

        return (
          <li
            key={step}
            aria-current={current ? 'step' : undefined}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full capitalize ${
              done
                ? 'bg-[var(--pckal-purple-soft-bg)] text-[var(--pckal-accent-text)]'
                : 'bg-[var(--pckal-surface-2)] text-[var(--pckal-text-muted)]'
            } ${current ? 'ring-1 ring-[#9929EA]/50 font-semibold' : ''}`}
          >
            {activeInProgress ? (
              <span
                aria-hidden="true"
                className={`w-1.5 h-1.5 rounded-full bg-[#9929EA] ${
                  animateActive ? 'animate-pulse motion-reduce:animate-none' : ''
                }`}
              />
            ) : done ? (
              <span aria-hidden="true">✓</span>
            ) : null}
            <span>{label}</span>
          </li>
        );
      })}
      {cancelled && showCancelled && (
        <li
          aria-current="step"
          className="inline-flex items-center px-2.5 py-1 rounded-full bg-[var(--pckal-rose-bg)] text-[var(--pckal-danger-text)] ring-1 ring-[var(--pckal-rose-ring)] font-semibold capitalize"
        >
          cancelled
        </li>
      )}
    </ol>
  );
}
