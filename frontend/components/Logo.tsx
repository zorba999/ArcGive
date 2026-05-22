/**
 * ArcGive — editorial asterism mark.
 *
 * Eight hairline arms with a pinned compass-pivot center. One arm is rendered
 * in warm tan/gold (the "brass slug") as a single concession to color.
 *
 * Geometry-driven: same component drives the in-app mark, favicon, iOS icon,
 * OG share, and every static export. Tweak the constants below and re-run
 * `npm run brand` to regenerate every asset.
 */
export type LogoProps = {
  size?: number;
  /** 0..7 — which arm gets the slug color. Defaults to 1 (1 o'clock). */
  slugIndex?: number;
  /** stroke width of the arms, in the 100-unit coordinate space. */
  stroke?: number;
  /** override colors. */
  ink?: string;
  slug?: string;
  /** if false, the slug arm uses the same ink color (for monochrome contexts). */
  showSlug?: boolean;
  className?: string;
  title?: string;
};

export const LOGO_VIEWBOX = { x: -50, y: -50, w: 100, h: 100 } as const;
export const ARM_COUNT = 8;
export const ARM_LENGTH = 42;
export const PIVOT_RADIUS = 2.6;

export function Logo({
  size = 28,
  slugIndex = 1,
  stroke = 1.6,
  ink,
  slug,
  showSlug = true,
  className,
  title = "ArcGive",
}: LogoProps) {
  const armPaths = Array.from({ length: ARM_COUNT }, (_, i) => {
    const angle = (i * 360) / ARM_COUNT;
    const isSlug = showSlug && i === slugIndex;
    const color = isSlug ? (slug ?? "var(--slug)") : (ink ?? "currentColor");
    return (
      <line
        key={i}
        x1={0}
        y1={0}
        x2={0}
        y2={-ARM_LENGTH}
        stroke={color}
        strokeWidth={stroke}
        strokeLinecap="round"
        transform={`rotate(${angle})`}
      />
    );
  });

  return (
    <svg
      width={size}
      height={size}
      viewBox={`${LOGO_VIEWBOX.x} ${LOGO_VIEWBOX.y} ${LOGO_VIEWBOX.w} ${LOGO_VIEWBOX.h}`}
      role="img"
      aria-label={title}
      className={className}
    >
      <title>{title}</title>
      {armPaths}
      <circle cx={0} cy={0} r={PIVOT_RADIUS} fill={ink ?? "currentColor"} />
    </svg>
  );
}
