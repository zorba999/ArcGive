import { campaignStatus, type Campaign } from "@/lib/contract";

export function StatusBadge({ campaign }: { campaign: Campaign }) {
  const s = campaignStatus(campaign);
  const label = (
    {
      "active":              "live",
      "expired-goal-met":    "goal met",
      "expired-goal-missed": "missed",
      "cancelled":           "cancelled",
    } as const
  )[s];
  const color =
    s === "active"
      ? "var(--accent)"
      : s === "expired-goal-met"
        ? "var(--slug)"
        : "var(--fg-soft)";
  return (
    <span className="pill" style={{ color, borderColor: color }}>
      <span
        style={{
          width: 6,
          height: 6,
          borderRadius: "50%",
          background: color,
          display: "inline-block",
        }}
      />
      {label}
    </span>
  );
}
