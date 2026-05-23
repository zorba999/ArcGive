import { arcGiveAbi } from "./arcgive-abi";
import deployment from "./deployment.json";

export const CONTRACT_ADDRESS = (
  process.env.NEXT_PUBLIC_CONTRACT_ADDRESS ?? deployment.address
) as `0x${string}`;

export const CONTRACT_DEPLOYED_AT = deployment.deployedAt;
export const CONTRACT_OWNER = deployment.owner as `0x${string}`;
export const CONTRACT_FEE_BPS = deployment.feeBps;
export const CONTRACT_CHAIN_ID = deployment.chainId;

export const arcGive = {
  address: CONTRACT_ADDRESS,
  abi: arcGiveAbi,
} as const;

export type CampaignSource = "usdc" | "eurc";

/** Mirror of the on-chain Campaign struct, augmented with the source ledger
 *  so the UI can render the right currency and route to the right contract.
 */
export type Campaign = {
  id: bigint;
  beneficiary: `0x${string}`;
  title: string;
  description: string;
  imageURI: string;
  category: string;
  goal: bigint;
  deadline: bigint;
  raised: bigint;
  withdrawn: bigint;
  createdAt: bigint;
  mode: 0 | 1;
  cancelled: boolean;
  /** which ledger this campaign lives on. Defaults to USDC for compatibility. */
  source: CampaignSource;
};

/** Native USDC on ARC = 18 decimals; EURC ERC-20 on ARC = 6 decimals. */
export function decimalsFor(source: CampaignSource): number {
  return source === "eurc" ? 6 : 18;
}

export function currencyLabel(source: CampaignSource): string {
  return source === "eurc" ? "EURC" : "USDC";
}

export function currencySymbol(source: CampaignSource): string {
  return source === "eurc" ? "€" : "$";
}

/** Compose a URL-safe ID like `usdc-0` or `eurc-3`. Bare integers default
 *  to USDC for backward compatibility with the original `/c/<n>` URLs. */
export function composeId(source: CampaignSource, id: bigint): string {
  return `${source}-${id.toString()}`;
}

export function parseId(s: string): { source: CampaignSource; id: bigint } | null {
  if (/^\d+$/.test(s)) return { source: "usdc", id: BigInt(s) };
  const m = s.match(/^(usdc|eurc)-(\d+)$/);
  if (!m) return null;
  return { source: m[1] as CampaignSource, id: BigInt(m[2]) };
}

export const CampaignMode = {
  KeepWhatYouRaise: 0,
  AllOrNothing: 1,
} as const;

export type CampaignModeId = (typeof CampaignMode)[keyof typeof CampaignMode];

export function modeLabel(mode: number): string {
  return mode === CampaignMode.AllOrNothing ? "All or nothing" : "Keep what you raise";
}

export function modeShort(mode: number): string {
  return mode === CampaignMode.AllOrNothing ? "AON" : "KWYR";
}

export type CampaignStatus =
  | "active"
  | "expired-goal-met"
  | "expired-goal-missed"
  | "cancelled";

export function campaignStatus(c: Campaign, now = Math.floor(Date.now() / 1000)): CampaignStatus {
  if (c.cancelled) return "cancelled";
  if (BigInt(now) < c.deadline) return "active";
  return c.raised >= c.goal ? "expired-goal-met" : "expired-goal-missed";
}

/** Decorate a raw on-chain Campaign with its source ledger. */
export function withSource(c: any, source: CampaignSource): Campaign {
  return { ...(c as Campaign), source };
}
