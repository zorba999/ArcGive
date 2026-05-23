"use client";

import { useMemo } from "react";
import {
  useReadContract,
  useReadContracts,
  useWatchContractEvent,
} from "wagmi";
import {
  arcGive,
  type Campaign,
  type CampaignSource,
  withSource,
} from "./contract";
import { arcGiveEurc } from "./contracts-extra";
import { arcTestnet } from "./arc";

const PAGE = 100n;
/** Pin every contract read to ARC's transport, regardless of which chain
 *  the connected wallet currently has selected. Without this, a user whose
 *  wallet is on Ethereum mainnet sees empty results because wagmi defaults
 *  to the connected chain. */
const ARC = arcTestnet.id;

/** The two ledger ABIs aren't structurally identical at the type level even
 *  though every function we call is shared. Narrow to `any` here so the
 *  source switch is ergonomic at call sites. */
function contractFor(source: CampaignSource): { address: `0x${string}`; abi: any } {
  return source === "eurc"
    ? { address: arcGiveEurc.address, abi: arcGiveEurc.abi as any }
    : { address: arcGive.address,     abi: arcGive.abi as any };
}

/** Fetch ALL campaigns from both ledgers (USDC + EURC), merged. */
export function useAllCampaigns() {
  const usdcTotal = useReadContract({
    ...arcGive,
    chainId: ARC,
    functionName: "totalCampaigns",
    query: { staleTime: 15_000 },
  });
  const eurcTotal = useReadContract({
    ...arcGiveEurc,
    chainId: ARC,
    functionName: "totalCampaigns",
    query: { staleTime: 15_000 },
  });

  const nU = usdcTotal.data ?? 0n;
  const nE = eurcTotal.data ?? 0n;

  const pages = useMemo(() => {
    const out: { source: CampaignSource; offset: bigint; limit: bigint }[] = [];
    for (let o = 0n; o < nU; o += PAGE) out.push({ source: "usdc", offset: o, limit: PAGE });
    for (let o = 0n; o < nE; o += PAGE) out.push({ source: "eurc", offset: o, limit: PAGE });
    return out;
  }, [nU, nE]);

  const list = useReadContracts({
    allowFailure: false,
    contracts: pages.map((p) => ({
      ...contractFor(p.source),
      chainId: ARC,
      functionName: "listCampaigns",
      args: [p.offset, p.limit],
    })) as any,
    query: { enabled: pages.length > 0, staleTime: 10_000 },
  });

  const campaigns: Campaign[] = useMemo(() => {
    if (!list.data) return [];
    const flat: Campaign[] = [];
    (list.data as unknown as any[]).forEach((page, i) => {
      const source = pages[i]?.source ?? "usdc";
      for (const raw of page) flat.push(withSource(raw, source));
    });
    return flat;
  }, [list.data, pages]);

  return {
    campaigns,
    total: nU + nE,
    usdcTotal: nU,
    eurcTotal: nE,
    isLoading: usdcTotal.isLoading || eurcTotal.isLoading || list.isLoading,
    refetch: () => {
      usdcTotal.refetch();
      eurcTotal.refetch();
      list.refetch();
    },
  };
}

/** Reads a single campaign by source + id. */
export function useCampaign(source: CampaignSource | undefined, id: bigint | undefined) {
  const cfg = source ? contractFor(source) : arcGive;
  const r = useReadContract({
    ...cfg,
    chainId: ARC,
    functionName: "getCampaign",
    args: id !== undefined && source !== undefined ? [id] : undefined,
    query: { enabled: id !== undefined && source !== undefined, staleTime: 10_000 },
  });
  return {
    ...r,
    campaign: r.data && source ? withSource(r.data, source) : undefined,
  };
}

export function useContributions(
  source: CampaignSource | undefined,
  id: bigint | undefined,
  donor?: `0x${string}`
) {
  const cfg = source ? contractFor(source) : arcGive;
  return useReadContract({
    ...cfg,
    chainId: ARC,
    functionName: "contributions",
    args: id !== undefined && donor ? [id, donor] : undefined,
    query: { enabled: id !== undefined && !!donor && !!source },
  });
}

export function useRefunded(
  source: CampaignSource | undefined,
  id: bigint | undefined,
  donor?: `0x${string}`
) {
  const cfg = source ? contractFor(source) : arcGive;
  return useReadContract({
    ...cfg,
    chainId: ARC,
    functionName: "refunded",
    args: id !== undefined && donor ? [id, donor] : undefined,
    query: { enabled: id !== undefined && !!donor && !!source },
  });
}

export function useIsRefundable(
  source: CampaignSource | undefined,
  id: bigint | undefined
) {
  const cfg = source ? contractFor(source) : arcGive;
  return useReadContract({
    ...cfg,
    chainId: ARC,
    functionName: "isRefundable",
    args: id !== undefined ? [id] : undefined,
    query: { enabled: id !== undefined && !!source, staleTime: 5_000 },
  });
}

/** Subscribe to live DonationReceived events on the USDC ledger. */
export function useDonationStream(
  onDonation: (args: {
    id: bigint;
    donor: `0x${string}`;
    amount: bigint;
    message: string;
    timestamp: bigint;
  }) => void
) {
  useWatchContractEvent({
    ...arcGive,
    eventName: "DonationReceived",
    onLogs: (logs) => {
      for (const log of logs) {
        const a = (log as any).args ?? {};
        if (a.id === undefined) continue;
        onDonation({
          id:        a.id,
          donor:     a.donor,
          amount:    a.amount,
          message:   a.message ?? "",
          timestamp: a.timestamp ?? 0n,
        });
      }
    },
  });
}
