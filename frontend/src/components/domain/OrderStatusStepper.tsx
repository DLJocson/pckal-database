/*
    File: frontend/src/components/domain/OrderStatusStepper.tsx
    Target Object(s): UI module for order/suborder/shipment progress (pending, processing, shipped, completed, cancelled)
    Description: Stepper component rendering the derived overall_status progression for customer order detail and vendor fulfillment views.
    Prerequisites: frontend/src/types/api.types.ts overall_status, theme/tokens.css
*/

const STEPS = ['pending', 'processing', 'shipped', 'completed'] as const;
const RANK: Record<string, number> = { pending: 0, processing: 1, shipped: 2, partially_shipped: 2, completed: 3 };

export function OrderStatusStepper({
  status,
  showCancelled = true,
}: {
  status: string;
  showCancelled?: boolean;
}) {
  const rank = RANK[status];
  const cancelled = status === 'cancelled';
  const partially = status === 'partially_shipped';

  return (
    <div className="flex flex-wrap items-center gap-2 text-[11px]">
      {STEPS.map((step, idx) => {
        const done = !cancelled && rank !== undefined && rank >= idx;
        const current = !cancelled && rank === idx;
        return (
          <div
            key={step}
            className={`px-2.5 py-1 rounded-full capitalize ${
              done
                ? 'bg-[var(--pckal-purple-soft-bg)] text-[var(--pckal-accent-text)]'
                : 'bg-[var(--pckal-surface-2)] text-[var(--pckal-text-muted)]'
            } ${current ? 'ring-1 ring-[#9929EA]/50 font-semibold' : ''}`}
          >
            {done ? '✓ ' : ''}
            {step === 'shipped' && partially && idx === 2 ? 'partially shipped' : step}
          </div>
        );
      })}
      {cancelled && showCancelled && (
        <span className="px-2.5 py-1 rounded-full bg-[var(--pckal-rose-bg)] text-[var(--pckal-danger-text)]">
          cancelled
        </span>
      )}
    </div>
  );
}
