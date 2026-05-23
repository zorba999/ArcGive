"use client";

import { useEffect, useState } from "react";
import { usePublicClient } from "wagmi";
import {
  type CampaignSource,
  decimalsFor,
  currencySymbol,
} from "@/lib/contract";
import { arcTestnet } from "@/lib/arc";
import { fetchEventsChunked, contractForSource } from "@/lib/events";
import { formatAmount } from "@/lib/format";
import { AddressLabel } from "./AddressLabel";

type Row = {
  donor: `0x${string}` | "anon";
  total: bigint;
  count: number;
};

const LOOKBACK = 270_000n;

export function Leaderboard({
  source,
  campaignId,
  limit = 10,
}: {
  /** If provided, restrict to one ledger. Otherwise sums BOTH ledgers. */
  source?: CampaignSource;
  /** If provided, restrict to one campaign on that source. */
  campaignId?: bigint;
  limit?: number;
}) {
  const client = usePublicClient({ chainId: arcTestnet.id });
  const [rows, setRows] = useState<Row[] | null>(null);

  useEffect(() => {
    if (!client) return;
    let cancelled = false;
    async function load() {
      try {
        const sources: CampaignSource[] = source ? [source] : ["usdc", "eurc"];
        const all: any[] = [];
        for (const s of sources) {
          const logs = await fetchEventsChunked(client!, {
            contract: contractForSource(s),
            eventName: "DonationReceived",
            args: campaignId !== undefined ? { id: campaignId } : undefined,
            lookbackBlocks: LOOKBACK,
          });
          // Normalize EURC amounts (6 dec) up to 18 dec so we can sum
          // apples-to-apples for ranking. Display uses USDC formatting.
          const scale = decimalsFor(s) === 6 ? 10n ** 12n : 1n;
          for (const l of logs) {
            all.push({
              ...l,
              args: { ...l.args, amount: (l.args.amount as bigint) * scale },
            });
          }
        }
        if (cancelled) return;

        const agg = new Map<string, Row>();
        for (const l of all) {
          const isAnon: boolean = (l.args.message ?? "").startsWith("[anon]");
          const key: string = isAnon ? "anon" : (l.args.donor as string).toLowerCase();
          const existing = agg.get(key);
          if (existing) {
            existing.total += l.args.amount as bigint;
            existing.count += 1;
          } else {
            agg.set(key, {
              donor: isAnon ? "anon" : (l.args.donor as `0x${string}`),
              total: l.args.amount as bigint,
              count: 1,
            });
          }
        }
        const sorted = Array.from(agg.values())
          .sort((a, b) => (b.total > a.total ? 1 : b.total < a.total ? -1 : 0))
          .slice(0, limit);
        setRows(sorted);
      } catch (e) {
        console.warn("[Leaderboard] failed to load events:", e);
        setRows([]);
      }
    }
    load();
    const t = setInterval(load, 30_000);
    return () => { cancelled = true; clearInterval(t); };
  }, [client, source, campaignId, limit]);

  if (rows === null) {
    return <p className="opacity-60 text-sm font-serif italic">Tallying the ledger…</p>;
  }
  if (rows.length === 0) {
    return (
      <p className="opacity-60 font-serif italic">
        No donations on record yet.
      </p>
    );
  }

  // Display formatting: when scoped to a single source, format in that
  // source's currency; for the cross-ledger global view, total is already
  // normalized to 18 decimals and we render with "$" as the unifying unit.
  const dec = source ? decimalsFor(source) : 18;
  const sym = source ? currencySymbol(source) : "$";

  return (
    <ol className="divide-y divide-[var(--rule-dim)] border-y border-[var(--rule-dim)]">
      {rows.map((r, i) => (
        <li key={String(r.donor) + i} className="py-3 flex items-center gap-4">
          <span className="numeric text-xs opacity-60 w-6 shrink-0 text-right" aria-hidden>
            {String(i + 1).padStart(2, "0")}
          </span>
          <div className="flex-1 min-w-0">
            {r.donor === "anon" ? (
              <span className="italic opacity-80">Anonymous donors</span>
            ) : (
              <AddressLabel address={r.donor} showAvatar size={14} link />
            )}
            <div className="text-xs opacity-60 mt-0.5 numeric">
              {r.count} donation{r.count === 1 ? "" : "s"}
            </div>
          </div>
          <div className="font-serif text-lg numeric shrink-0">
            {sym}{formatAmount(r.total, dec)}
          </div>
        </li>
      ))}
    </ol>
  );
}
