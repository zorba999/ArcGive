"use client";

import { useEffect, useState } from "react";
import { usePublicClient } from "wagmi";
import {
  type CampaignSource,
  composeId,
  currencySymbol,
  decimalsFor,
} from "@/lib/contract";
import { arcTestnet } from "@/lib/arc";
import { cleanText, formatAmount, formatDateTime } from "@/lib/format";
import { fetchEventsChunked, contractForSource } from "@/lib/events";
import { AddressLabel } from "./AddressLabel";

type Donation = {
  source: CampaignSource;
  id: bigint;
  donor: `0x${string}`;
  amount: bigint;
  message: string;
  timestamp: bigint;
};

/** ~12 hours of ARC blocks @ 0.48s, comfortably covering recent activity. */
const LOOKBACK = 90_000n;

export function Marquee() {
  const client = usePublicClient({ chainId: arcTestnet.id });
  const [items, setItems] = useState<Donation[]>([]);

  useEffect(() => {
    if (!client) return;
    let cancelled = false;

    async function load() {
      try {
        const all: Donation[] = [];
        for (const source of ["usdc", "eurc"] as CampaignSource[]) {
          const logs = await fetchEventsChunked(client!, {
            contract: contractForSource(source),
            eventName: "DonationReceived",
            lookbackBlocks: LOOKBACK,
          });
          for (const l of logs as any[]) {
            if (typeof l.args.amount !== "bigint") continue;
            all.push({
              source,
              id:        l.args.id,
              donor:     l.args.donor,
              amount:    l.args.amount,
              message:   l.args.message ?? "",
              timestamp: l.args.timestamp ?? 0n,
            });
          }
        }
        if (cancelled) return;
        // newest first across both ledgers
        all.sort((a, b) => (b.timestamp > a.timestamp ? 1 : b.timestamp < a.timestamp ? -1 : 0));
        setItems(all);
      } catch (e) {
        console.warn("[Marquee] failed to load events:", e);
      }
    }
    load();
    const t = setInterval(load, 20_000);
    return () => { cancelled = true; clearInterval(t); };
  }, [client]);

  const display: Donation[] = items.length > 0
    ? items
    : Array.from({ length: 6 }, (_, i) => ({
        source: "usdc" as CampaignSource,
        id: BigInt(i),
        donor: "0x0000000000000000000000000000000000000000" as `0x${string}`,
        amount: 0n,
        message: "Awaiting first donations on this contract.",
        timestamp: BigInt(Math.floor(Date.now() / 1000)),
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
          {doubled.map((d, i) => {
            const sym = currencySymbol(d.source);
            const dec = decimalsFor(d.source);
            return (
              <span key={i} className="flex items-center gap-3">
                <span className="opacity-50">{formatDateTime(d.timestamp)}</span>
                <span className="text-[var(--slug)]">⁂</span>
                <span>
                  {d.amount > 0n ? (
                    <>
                      <span className="font-serif">{sym}{formatAmount(d.amount, dec)}</span>
                      <span className="opacity-50"> from </span>
                      {d.message.startsWith("[anon]") ? (
                        <span className="italic opacity-80">Anonymous</span>
                      ) : (
                        <AddressLabel address={d.donor} />
                      )}
                      <span className="opacity-50"> → {composeId(d.source, d.id)}</span>
                    </>
                  ) : (
                    <span className="opacity-60 italic font-serif">{cleanText(d.message)}</span>
                  )}
                </span>
              </span>
            );
          })}
        </div>
      </div>
    </div>
  );
}
