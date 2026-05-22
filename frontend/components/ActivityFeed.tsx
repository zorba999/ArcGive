"use client";

import { useEffect, useState } from "react";
import { usePublicClient } from "wagmi";
import { formatUsdc, shortAddress, formatDateTime } from "@/lib/format";
import { fetchEventsChunked } from "@/lib/events";
import { Jazzicon } from "./Jazzicon";

type Item = {
  donor: `0x${string}`;
  amount: bigint;
  message: string;
  timestamp: bigint;
};

/** ~36 hours of ARC blocks @ 0.48s. */
const LOOKBACK = 270_000n;

export function ActivityFeed({ campaignId }: { campaignId: bigint }) {
  const client = usePublicClient();
  const [items, setItems] = useState<Item[] | null>(null);

  useEffect(() => {
    if (!client) return;
    let cancelled = false;

    async function load() {
      try {
        const logs = await fetchEventsChunked(client!, {
          eventName: "DonationReceived",
          args: { id: campaignId },
          lookbackBlocks: LOOKBACK,
        });
        if (cancelled) return;
        const it: Item[] = (logs as any[])
          .map((l) => ({
            donor:     l.args.donor,
            amount:    l.args.amount,
            message:   l.args.message ?? "",
            timestamp: l.args.timestamp ?? 0n,
          }))
          .reverse();
        setItems(it);
      } catch (e) {
        console.warn("[ActivityFeed] failed to load events:", e);
        setItems([]);
      }
    }
    load();
    const t = setInterval(load, 15_000);
    return () => { cancelled = true; clearInterval(t); };
  }, [client, campaignId]);

  if (items === null) {
    return <p className="opacity-60 text-sm">Loading the ledger…</p>;
  }

  if (items.length === 0) {
    return (
      <p className="opacity-60 font-serif italic">
        No donations yet. Be the first footnote on the public ledger.
      </p>
    );
  }

  return (
    <ol className="divide-y divide-[var(--rule-dim)]">
      {items.map((it, i) => (
        <li key={i} className="py-4 flex gap-3">
          <Jazzicon address={it.donor} size={28} />
          <div className="flex-1 min-w-0">
            <div className="flex items-baseline justify-between gap-3">
              <span className="numeric text-sm">
                {shortAddress(it.donor)}
                <span className="opacity-50"> donated </span>
                <span className="font-serif text-base">${formatUsdc(it.amount)}</span>
              </span>
              <span className="text-xs opacity-50 numeric">
                {formatDateTime(it.timestamp)}
              </span>
            </div>
            {it.message && (
              <p className="mt-1 font-serif italic opacity-85 text-balance">
                “{it.message}”
              </p>
            )}
          </div>
        </li>
      ))}
    </ol>
  );
}
