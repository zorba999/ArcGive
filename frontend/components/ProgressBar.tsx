import { percent } from "@/lib/format";

/**
 * 40-segment progress bar with milestone ticks at every quarter.
 * Lit segments use ink color (or slug if the goal is met).
 */
export function ProgressBar({
  raised,
  goal,
  segments = 40,
}: {
  raised: bigint;
  goal: bigint;
  segments?: number;
}) {
  const pct = percent(raised, goal);
  const lit = Math.round((pct / 100) * segments);
  const goalMet = raised >= goal;

  return (
    <div>
      <div className="flex gap-[2px]">
        {Array.from({ length: segments }, (_, i) => {
          const isLit = i < lit;
          const isMilestone = i === segments / 4 - 1 || i === segments / 2 - 1 || i === (3 * segments) / 4 - 1;
          return (
            <span
              key={i}
              className="flex-1"
              style={{
                height: isMilestone ? 14 : 10,
                background: isLit
                  ? goalMet
                    ? "var(--slug)"
                    : "var(--fg)"
                  : "var(--rule-dim)",
              }}
              aria-hidden
            />
          );
        })}
      </div>
      <div className="mt-2 flex items-baseline justify-between text-xs numeric opacity-75">
        <span>{pct.toFixed(1)}% funded</span>
        <span>{goalMet ? "goal met" : `${(100 - pct).toFixed(1)}% remaining`}</span>
      </div>
    </div>
  );
}
