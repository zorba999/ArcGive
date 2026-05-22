"use client";

import { useMemo } from "react";
import {
  useReadContract,
  useReadContracts,
  useWatchContractEvent,
} from "wagmi";
import { arcGive, type Campaign } from "./contract";

const PAGE = 100n;

/** Returns ALL campaigns by paging via listCampaigns. */
export function useAllCampaigns() {
  const total = useReadContract({
    ...arcGive,
    functionName: "totalCampaigns",
    query: { staleTime: 15_000 },
  });

  const n = total.data ?? 0n;
  const pages = useMemo(() => {
    const out: { offset: bigint; limit: bigint }[] = [];
    for (let off = 0n; off < n; off += PAGE) {
      out.push({ offset: off, limit: PAGE });
    }
    return out;
  }, [n]);

  const list = useReadContracts({
    allowFailure: false,
    contracts: pages.map((p) => ({
      ...arcGive,
      functionName: "listCampaigns",
      args: [p.offset, p.limit],
    })) as any,
    query: { enabled: pages.length > 0, staleTime: 10_000 },
  });

  const campaigns: Campaign[] = useMemo(() => {
    if (!list.data) return [];
    return (list.data as unknown as Campaign[][]).flat();
  }, [list.data]);

  return {
    campaigns,
    total: n,
    isLoading: total.isLoading || list.isLoading,
    refetch: () => {
      total.refetch();
      list.refetch();
    },
  };
}

/** Reads a single campaign by id. */
export function useCampaign(id: bigint | undefined) {
  return useReadContract({
    ...arcGive,
    functionName: "getCampaign",
    args: id !== undefined ? [id] : undefined,
    query: { enabled: id !== undefined, staleTime: 10_000 },
  });
}

export function useContributions(id: bigint | undefined, donor?: `0x${string}`) {
  return useReadContract({
    ...arcGive,
    functionName: "contributions",
    args: id !== undefined && donor ? [id, donor] : undefined,
    query: { enabled: id !== undefined && !!donor },
  });
}

export function useRefunded(id: bigint | undefined, donor?: `0x${string}`) {
  return useReadContract({
    ...arcGive,
    functionName: "refunded",
    args: id !== undefined && donor ? [id, donor] : undefined,
    query: { enabled: id !== undefined && !!donor },
  });
}

export function useIsRefundable(id: bigint | undefined) {
  return useReadContract({
    ...arcGive,
    functionName: "isRefundable",
    args: id !== undefined ? [id] : undefined,
    query: { enabled: id !== undefined, staleTime: 5_000 },
  });
}

/** Subscribe to live DonationReceived events. */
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
