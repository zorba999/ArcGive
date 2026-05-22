import { formatUnits, parseUnits } from "viem";

/**
 * On ARC, msg.value (native balance) is denominated in 18-decimal USDC.
 * We treat the on-chain values as native and just pretty-print them as USD.
 */
const NATIVE_DECIMALS = 18;

export function formatUsdc(value: bigint, opts?: { maximumFractionDigits?: number }): string {
  const decimals = opts?.maximumFractionDigits ?? 2;
  const str = formatUnits(value, NATIVE_DECIMALS);
  const num = Number(str);
  if (!Number.isFinite(num)) return str;
  return num.toLocaleString("en-US", {
    minimumFractionDigits: 0,
    maximumFractionDigits: decimals,
  });
}

export function formatUsdcCompact(value: bigint): string {
  const num = Number(formatUnits(value, NATIVE_DECIMALS));
  if (!Number.isFinite(num)) return "0";
  if (num >= 1_000_000) return (num / 1_000_000).toFixed(1) + "M";
  if (num >= 10_000)    return (num / 1_000).toFixed(1) + "k";
  return num.toLocaleString("en-US", { maximumFractionDigits: 0 });
}

export function parseUsdc(value: string): bigint {
  return parseUnits(value.replace(/[, ]/g, "") || "0", NATIVE_DECIMALS);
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
