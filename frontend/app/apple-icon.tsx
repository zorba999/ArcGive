import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%", height: "100%",
          display: "flex", alignItems: "center", justifyContent: "center",
          background: "#F5F1E8",
          color: "#0E0E0C",
        }}
      >
        <svg width="120" height="120" viewBox="-50 -50 100 100">
          {Array.from({ length: 8 }, (_, i) => (
            <line
              key={i}
              x1={0} y1={0} x2={0} y2={-42}
              stroke={i === 1 ? "#B98A4B" : "#0E0E0C"}
              strokeWidth={2.4}
              strokeLinecap="round"
              transform={`rotate(${(i * 360) / 8})`}
            />
          ))}
          <circle cx={0} cy={0} r={3.6} fill="#0E0E0C" />
        </svg>
      </div>
    ),
    { ...size }
  );
}
