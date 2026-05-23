"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useAllCampaigns } from "@/lib/hooks";
import { campaignStatus, type Campaign } from "@/lib/contract";
import { CampaignCard } from "@/components/CampaignCard";
import { CampaignFilters, type Sort } from "@/components/CampaignFilters";
import { Marquee } from "@/components/Marquee";
import { Leaderboard } from "@/components/Leaderboard";
import { formatAmountCompact } from "@/lib/format";

export default function HomePage() {
  const { campaigns, total, isLoading } = useAllCampaigns();

  const [q, setQ] = useState("");
  const [category, setCategory] = useState("");
  const [status, setStatus] = useState("");
  const [sort, setSort] = useState<Sort>("newest");

  const filtered = useMemo(() => {
    const ql = q.trim().toLowerCase();
    const now = Math.floor(Date.now() / 1000);
    const arr = campaigns.filter((c) => {
      if (category && c.category !== category) return false;
      if (status && campaignStatus(c, now) !== status) return false;
      if (ql) {
        const hay = [c.title, c.description, c.category, c.beneficiary]
          .join(" ").toLowerCase();
        if (!hay.includes(ql)) return false;
      }
      return true;
    });
    arr.sort((a, b) => sortFn(sort, a, b));
    return arr;
  }, [campaigns, q, category, status, sort]);

  const usdcRaised = useMemo(
    () => campaigns.filter((c) => c.source === "usdc").reduce((a, c) => a + c.raised, 0n),
    [campaigns]
  );
  const eurcRaised = useMemo(
    () => campaigns.filter((c) => c.source === "eurc").reduce((a, c) => a + c.raised, 0n),
    [campaigns]
  );
  const liveCount = useMemo(
    () => campaigns.filter((c) => campaignStatus(c) === "active").length,
    [campaigns]
  );

  return (
    <>
      <section className="border-b border-[var(--rule)]">
        <div className="container-edit pt-14 pb-10">
          <div className="grid md:grid-cols-12 gap-8 items-end">
            <div className="md:col-span-8">
              <span className="label-eyebrow">
                Vol. I · Issue 01 · ARC Testnet
              </span>
              <h1 className="masthead mt-3 text-balance">
                Donations,<br />
                <span className="italic">transparent</span> by default.
              </h1>
              <p className="standfirst mt-5 max-w-prose">
                An onchain donation marketplace on{" "}
                <span className="font-serif not-italic">ARC</span> — Circle's
                stablecoin-native L1. Anyone can launch a campaign for any
                cause and accept native USDC. Every transaction settles in
                seconds and is verifiable on the public ledger.
              </p>
              <div className="mt-7 flex flex-wrap gap-3">
                <Link href="/new" className="btn-primary">
                  Publish a campaign <ArrowRight size={16} />
                </Link>
                <Link href="#browse" className="btn-ghost">
                  Browse the ledger
                </Link>
              </div>
            </div>

            <div className="md:col-span-4 grid grid-cols-2 gap-x-4 gap-y-5 border-l md:pl-8 border-[var(--rule-dim)]">
              <Stat label="Campaigns" value={total.toString()} />
              <Stat label="Live"      value={liveCount.toString()} />
              <Stat label="USDC raised" value={`$${formatAmountCompact(usdcRaised, 18)}`} />
              <Stat label="EURC raised" value={`€${formatAmountCompact(eurcRaised, 6)}`} />
            </div>
          </div>
        </div>
      </section>

      <Marquee />

      <section id="browse" className="container-edit pt-10">
        <div className="flex items-baseline justify-between mb-5">
          <h2 className="font-serif text-2xl">The ledger</h2>
          <span className="label-eyebrow">{filtered.length} of {total.toString()}</span>
        </div>
        <CampaignFilters
          q={q} setQ={setQ}
          category={category} setCategory={setCategory}
          status={status} setStatus={setStatus}
          sort={sort} setSort={setSort}
          campaigns={campaigns}
        />

        {isLoading ? (
          <div className="mt-10 opacity-60 font-serif italic">Reading the ledger…</div>
        ) : filtered.length === 0 ? (
          <div className="mt-10 opacity-60 font-serif italic text-center py-10 border border-[var(--rule-dim)]">
            No campaigns matched. Adjust the filters above.
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {filtered.map((c) => (
              <CampaignCard key={c.id.toString()} c={c} />
            ))}
          </div>
        )}
      </section>

      <section className="container-edit mt-16 pb-20">
        <div className="border-t border-[var(--rule)] pt-10 grid md:grid-cols-3 gap-10">
          <div className="md:col-span-1">
            <span className="label-eyebrow">Letters from</span>
            <h2 className="font-serif text-3xl mt-2">Top supporters</h2>
            <p className="standfirst mt-3">
              The donors moving the most onchain across the last 36 hours.
              Anonymous donations are tallied as one shared row.
            </p>
          </div>
          <div className="md:col-span-2">
            <Leaderboard limit={10} />
          </div>
        </div>
      </section>
    </>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="label-eyebrow">{label}</div>
      <div className="font-serif text-2xl mt-1 numeric">{value}</div>
    </div>
  );
}

function sortFn(s: Sort, a: Campaign, b: Campaign): number {
  switch (s) {
    case "newest":          return Number(b.createdAt - a.createdAt);
    case "ending-soon":     return Number(a.deadline - b.deadline);
    case "most-raised":     return Number(b.raised - a.raised);
    case "closest-to-goal": {
      const ra = a.goal === 0n ? 0n : (a.raised * 10_000n) / a.goal;
      const rb = b.goal === 0n ? 0n : (b.raised * 10_000n) / b.goal;
      return Number(rb - ra);
    }
  }
}
