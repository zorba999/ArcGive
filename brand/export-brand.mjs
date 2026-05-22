#!/usr/bin/env node
/**
 * ArcGive — brand asset exporter.
 *
 * Generates the asterism mark in every shape the site, app stores, and
 * social platforms expect, from a single source of geometry. Run after
 * tweaking any of the constants below:
 *
 *     npm run brand
 *
 * Output is written to `frontend/public/brand/`.
 */

import { writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const OUT  = join(here, "..", "frontend", "public", "brand");
mkdirSync(OUT, { recursive: true });

// ----- Geometry (matches components/Logo.tsx) ----------------------------
const ARM_COUNT     = 8;
const ARM_LENGTH    = 42;
const ARM_STROKE    = 1.6;
const PIVOT_RADIUS  = 2.6;
const SLUG_INDEX    = 1;   // which arm gets the brass-slug color
const VIEWBOX       = { x: -50, y: -50, w: 100, h: 100 };

// ----- Themes ------------------------------------------------------------
const THEMES = {
  light: { bg: "#F5F1E8", ink: "#0E0E0C", slug: "#B98A4B" },
  dark:  { bg: "#0E0E0C", ink: "#F5F1E8", slug: "#D4AC7B" },
};

// ----- Sizes -------------------------------------------------------------
const SIZES = [16, 32, 48, 64, 128, 256, 512];

// ----- Renderer ----------------------------------------------------------
function arms({ ink, slug }, opts = {}) {
  const stroke = opts.stroke ?? ARM_STROKE;
  const lines = [];
  for (let i = 0; i < ARM_COUNT; i++) {
    const color = i === SLUG_INDEX ? slug : ink;
    const rot   = (i * 360) / ARM_COUNT;
    lines.push(
      `<line x1="0" y1="0" x2="0" y2="-${ARM_LENGTH}" ` +
      `stroke="${color}" stroke-width="${stroke}" stroke-linecap="round" ` +
      `transform="rotate(${rot})" />`
    );
  }
  return lines.join("\n  ");
}

function svgMark(theme, { withBg = false, padding = 0 } = {}) {
  const t = THEMES[theme];
  const vb = withBg
    ? `${VIEWBOX.x - padding} ${VIEWBOX.y - padding} ${VIEWBOX.w + padding * 2} ${VIEWBOX.h + padding * 2}`
    : `${VIEWBOX.x} ${VIEWBOX.y} ${VIEWBOX.w} ${VIEWBOX.h}`;
  const bg = withBg
    ? `<rect x="${VIEWBOX.x - padding}" y="${VIEWBOX.y - padding}" ` +
      `width="${VIEWBOX.w + padding * 2}" height="${VIEWBOX.h + padding * 2}" ` +
      `fill="${t.bg}" />`
    : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" width="100%" height="100%" role="img" aria-label="ArcGive">
  <title>ArcGive</title>
  ${bg}
  ${arms(t)}
  <circle cx="0" cy="0" r="${PIVOT_RADIUS}" fill="${t.ink}" />
</svg>
`;
}

function svgFavicon(theme) {
  return svgMark(theme, { withBg: true, padding: 8 });
}

function svgAppleIcon(theme) {
  // Apple wants a square with no transparency, generous margin.
  return svgMark(theme, { withBg: true, padding: 18 });
}

function svgOG(theme) {
  // 1200x630 newsstand card.
  const t = THEMES[theme];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 630" width="1200" height="630">
  <rect width="1200" height="630" fill="${t.bg}" />
  <g transform="translate(96 96)">
    <g transform="scale(0.7) translate(50 50)">
      ${arms(t, { stroke: 3 }).replace(/<line /g, '<line stroke-width="3" ')}
      <circle cx="0" cy="0" r="4" fill="${t.ink}" />
    </g>
    <text x="120" y="60" font-family="Fraunces, Georgia, serif"
          font-size="48" fill="${t.ink}" letter-spacing="-1">ArcGive</text>
    <text x="380" y="60" font-family="JetBrains Mono, monospace"
          font-size="18" fill="${t.ink}" opacity="0.6"
          letter-spacing="3" text-transform="uppercase">VOL. I · 2026</text>
  </g>
  <g transform="translate(96 420)" fill="${t.ink}" font-family="Fraunces, Georgia, serif">
    <text font-size="90" letter-spacing="-3">Donations,</text>
    <text y="100" font-size="90" letter-spacing="-3">
      <tspan font-style="italic">transparent</tspan> by default.
    </text>
  </g>
  <line x1="96" y1="560" x2="1104" y2="560" stroke="${t.ink}" stroke-opacity="0.18" />
  <text x="96"   y="588" font-family="JetBrains Mono, monospace"
        font-size="14" fill="${t.ink}" opacity="0.7" letter-spacing="2">
    PAY IN USDC · SETTLE IN SECONDS
  </text>
  <text x="1104" y="588" font-family="JetBrains Mono, monospace"
        font-size="14" fill="${t.ink}" opacity="0.7" letter-spacing="2" text-anchor="end">
    ARCGIVE.XYZ
  </text>
</svg>
`;
}

// ----- Write -------------------------------------------------------------
const files = [];

for (const theme of /** @type {const} */ (["light", "dark"])) {
  files.push([`mark.${theme}.svg`, svgMark(theme)]);
  for (const size of SIZES) {
    const svg = svgMark(theme).replace(
      "width=\"100%\" height=\"100%\"",
      `width="${size}" height="${size}"`
    );
    files.push([`mark.${theme}.${size}.svg`, svg]);
  }
  files.push([`favicon.${theme}.svg`,    svgFavicon(theme)]);
  files.push([`apple-icon.${theme}.svg`, svgAppleIcon(theme)]);
  files.push([`og.${theme}.svg`,         svgOG(theme)]);
}

// Top-level convenience symlinks (just copies, plain).
files.push(["mark.svg",       svgMark("light")]);
files.push(["favicon.svg",    svgFavicon("light")]);
files.push(["apple-icon.svg", svgAppleIcon("light")]);
files.push(["og.svg",         svgOG("light")]);

for (const [name, body] of files) {
  writeFileSync(join(OUT, name), body, "utf8");
}

writeFileSync(
  join(OUT, ".gitkeep"),
  "# Brand exports — regenerated by `npm run brand`\n"
);

console.log(`wrote ${files.length} files to ${OUT}`);
for (const [name] of files) console.log("  " + name);
