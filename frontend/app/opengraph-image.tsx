import { ImageResponse } from "next/og";

export const alt = "ArcGive — Donations, transparent by default.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OG() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          background: "#F5F1E8",
          color: "#0E0E0C",
          padding: 64,
          fontFamily: "Georgia, serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <svg width="56" height="56" viewBox="-50 -50 100 100">
            {Array.from({ length: 8 }, (_, i) => (
              <line
                key={i}
                x1={0}
                y1={0}
                x2={0}
                y2={-42}
                stroke={i === 1 ? "#B98A4B" : "#0E0E0C"}
                strokeWidth={3}
                strokeLinecap="round"
                transform={`rotate(${(i * 360) / 8})`}
              />
            ))}
            <circle cx={0} cy={0} r={4} fill="#0E0E0C" />
          </svg>
          <span style={{ fontSize: 36, letterSpacing: -1 }}>ArcGive</span>
          <span
            style={{
              fontSize: 16,
              marginLeft: 24,
              letterSpacing: 4,
              textTransform: "uppercase",
              opacity: 0.6,
            }}
          >
            Vol. I · 2026
          </span>
        </div>

        <div
          style={{
            marginTop: "auto",
            display: "flex",
            flexDirection: "column",
            gap: 16,
          }}
        >
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              fontSize: 86,
              lineHeight: 0.95,
              letterSpacing: -3,
            }}
          >
            <span>Donations,</span>
            <span>
              <span style={{ fontStyle: "italic" }}>transparent</span> by default.
            </span>
          </div>
          <div
            style={{
              fontSize: 22,
              fontStyle: "italic",
              color: "#1B1B18",
              maxWidth: 900,
            }}
          >
            An onchain donation marketplace on ARC — Circle's stablecoin-native L1.
          </div>
        </div>

        <div
          style={{
            marginTop: 24,
            paddingTop: 16,
            borderTop: "1px solid rgba(14,14,12,0.18)",
            fontSize: 16,
            letterSpacing: 2,
            textTransform: "uppercase",
            display: "flex",
            justifyContent: "space-between",
            color: "#1B1B18",
          }}
        >
          <span>Pay in USDC · Settle in seconds</span>
          <span>arcgive.xyz</span>
        </div>
      </div>
    ),
    { ...size }
  );
}
