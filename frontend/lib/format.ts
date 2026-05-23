import { formatUnits, parseUnits } from "viem";

/**
 * On ARC, msg.value (native balance) is denominated in 18-decimal USDC,
 * while EURC and other ERC-20s use 6 decimals. Pass the right one explicitly.
 */
const USDC_NATIVE_DECIMALS = 18;

/** Format a token amount with thousands separators and up to 2 decimal places. */
export function formatAmount(
  value: bigint,
  decimals: number = USDC_NATIVE_DECIMALS,
  opts?: { maximumFractionDigits?: number }
): string {
  const maxFrac = opts?.maximumFractionDigits ?? 2;
  const str = formatUnits(value, decimals);
  const num = Number(str);
  if (!Number.isFinite(num)) return str;
  return num.toLocaleString("en-US", {
    minimumFractionDigits: 0,
    maximumFractionDigits: maxFrac,
  });
}

export function formatAmountCompact(
  value: bigint,
  decimals: number = USDC_NATIVE_DECIMALS
): string {
  const num = Number(formatUnits(value, decimals));
  if (!Number.isFinite(num)) return "0";
  if (num >= 1_000_000) return (num / 1_000_000).toFixed(1) + "M";
  if (num >= 10_000)    return (num / 1_000).toFixed(1) + "k";
  return num.toLocaleString("en-US", { maximumFractionDigits: 0 });
}

export function parseAmount(value: string, decimals: number = USDC_NATIVE_DECIMALS): bigint {
  return parseUnits(value.replace(/[, ]/g, "") || "0", decimals);
}

// Back-compat aliases for USDC-specific call sites.
export const formatUsdc = (v: bigint, o?: { maximumFractionDigits?: number }) =>
  formatAmount(v, USDC_NATIVE_DECIMALS, o);
export const formatUsdcCompact = (v: bigint) =>
  formatAmountCompact(v, USDC_NATIVE_DECIMALS);
export const parseUsdc = (v: string) => parseAmount(v, USDC_NATIVE_DECIMALS);

/**
 * Strip em-dashes and en-dashes from arbitrary user/onchain text before
 * rendering. Em-dashes used as a separator become commas; bare occurrences
 * fall back to a regular hyphen-minus. Idempotent.
 */
export function cleanText(s: string | undefined | null): string {
  if (!s) return "";
  return s
    .replace(/\s+—\s+/g, ", ")
    .replace(/\s+–\s+/g, ", ")
    .replace(/—/g, "-")
    .replace(/–/g, "-");
}

export function shortAddress(addr: string): string {
  if (!addr) return "";
  return addr.slice(0, 6) + "…" + addr.slice(-4);
}

export function timeUntil(deadlineSec: bigint, nowSec: number = Math.floor(Date.now() / 1000)): string {
  const diff = Number(deadlineSec) - nowSec;
  if (diff <= 0) return "ended";
  const d = Math.floor(diff / 86400);
  if (d >= 2) return `${d}d`;
  const h = Math.floor(diff / 3600);
  if (h >= 2) return `${h}h`;
  const m = Math.floor(diff / 60);
  return `${m}m`;
}

export function formatDateTime(unixSec: bigint | number): string {
  const d = new Date(Number(unixSec) * 1000);
  return d.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export function percent(num: bigint, denom: bigint): number {
  if (denom === 0n) return 0;
  const x = Number((num * 10_000n) / denom) / 100;
  return Math.min(100, Math.max(0, x));
}
