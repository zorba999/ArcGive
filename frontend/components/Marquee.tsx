"use client";

import { useEffect, useState } from "react";
import { usePublicClient } from "wagmi";
import { formatUsdc, shortAddress, formatDateTime } from "@/lib/format";
import { fetchEventsChunked } from "@/lib/events";

type Donation = {
  id: bigint;
  donor: `0x${string}`;
  amount: bigint;
  message: string;
  timestamp: bigint;
  campaignId: bigint;
};

/** ~12 hours of ARC blocks @ 0.48s — comfortably covers recent activity. */
const LOOKBACK = 90_000n;

export function Marquee() {
  const client = usePublicClient();
  const [items, setItems] = useState<Donation[]>([]);

  useEffect(() => {
    if (!client) return;
    let cancelled = false;

    async function load() {
      try {
        const logs = await fetchEventsChunked(client!, {
          eventName: "DonationReceived",
          lookbackBlocks: LOOKBACK,
        });
        if (cancelled) return;
        const ds: Donation[] = logs
          .map((l: any) => ({
            id:         l.args.id,
            donor:      l.args.donor,
            amount:     l.args.amount,
            message:    l.args.message ?? "",
            timestamp:  l.args.timestamp ?? 0n,
            campaignId: l.args.id,
          }))
          .filter((d) => typeof d.amount === "bigint");
        // newest first
        ds.reverse();
        setItems(ds);
      } catch (e) {
        console.warn("[Marquee] failed to load events:", e);
      }
    }
    load();
    const t = setInterval(load, 20_000);
    return () => { cancelled = true; clearInterval(t); };
  }, [client]);

  // Padding strip so the marquee always has *something* even when fresh.
  const display = items.length > 0
    ? items
    : Array.from({ length: 6 }, (_, i) => ({
        id: BigInt(i),
        donor: "0x0000000000000000000000000000000000000000" as `0x${string}`,
        amount: 0n,
        message: "Awaiting first donations on this contract.",
        timestamp: BigInt(Math.floor(Date.now() / 1000)),
        campaignId: 0n,
      }));

  const doubled = [...display, ...display];

  return (
    <div className="border-y border-[var(--rule)] overflow-hidden">
      <div className="container-edit flex items-center gap-4 py-2 text-xs label-eyebrow">
        <span className="text-[var(--slug)]">▍</span>
        <span>Live ledger</span>
      </div>
      <div className="border-t border-[var(--rule-dim)]">
        <div className="flex gap-12 animate-marquee whitespace-nowrap py-3 numeric text-sm">
          {doubled.map((d, i) => (
            <span key={i} className="flex items-center gap-3">
              <span className="opacity-50">{formatDateTime(d.timestamp)}</span>
              <span className="text-[var(--slug)]">⁂</span>
              <span>
                {d.amount > 0n ? (
                  <>
                    <span className="font-serif">${formatUsdc(d.amount)}</span>
                    <span className="opacity-50"> from </span>
                    {shortAddress(d.donor)}
                    <span className="opacity-50"> → campaign #{d.campaignId.toString()}</span>
                  </>
                ) : (
                  <span className="opacity-60 italic font-serif">{d.message}</span>
                )}
              </span>
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
