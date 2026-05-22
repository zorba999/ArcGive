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

/** Mirror of the on-chain Campaign struct. */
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
};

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
