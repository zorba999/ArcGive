"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useAccount, usePublicClient } from "wagmi";
import { useAllCampaigns } from "@/lib/hooks";
import { fetchEventsChunked, contractForSource } from "@/lib/events";
import { arcTestnet } from "@/lib/arc";
import {
  type CampaignSource,
  composeId,
  decimalsFor,
  currencySymbol,
} from "@/lib/contract";
import { CampaignCard } from "@/components/CampaignCard";
import { AddressLabel } from "@/components/AddressLabel";
import { cleanText, formatAmount, formatDateTime } from "@/lib/format";

type DonationRow = {
  source: CampaignSource;
  campaignId: bigint;
  amount: bigint;
  message: string;
  timestamp: bigint;
};

export default function MePage() {
  const { address, isConnected } = useAccount();
  const { campaigns } = useAllCampaigns();
  const client = usePublicClient({ chainId: arcTestnet.id });
  const [donations, setDonations] = useState<DonationRow[] | null>(null);

  const mine = useMemo(() => {
    if (!address) return [];
    return campaigns.filter(
      (c) => c.beneficiary.toLowerCase() === address.toLowerCase()
    );
  }, [campaigns, address]);

  useEffect(() => {
    if (!client || !address) return;
    let cancelled = false;
    async function load() {
      try {
        const all: DonationRow[] = [];
        for (const source of ["usdc", "eurc"] as CampaignSource[]) {
          const logs = await fetchEventsChunked(client!, {
            contract: contractForSource(source),
            eventName: "DonationReceived",
            args: { donor: address! as `0x${string}` },
            lookbackBlocks: 270_000n, // ~36 hours @ 0.48s
          });
          for (const l of logs as any[]) {
            all.push({
              source,
              campaignId: l.args.id,
              amount:     l.args.amount,
              message:    l.args.message ?? "",
              timestamp:  l.args.timestamp ?? 0n,
            });
          }
        }
        if (cancelled) return;
        all.sort((a, b) => (b.timestamp > a.timestamp ? 1 : b.timestamp < a.timestamp ? -1 : 0));
        setDonations(all);
      } catch (e) {
        console.warn("[/me] failed to load donations:", e);
        setDonations([]);
      }
    }
    load();
    return () => { cancelled = true; };
  }, [client, address]);

  if (!isConnected || !address) {
    return (
      <div className="container-edit py-20 text-center">
        <h1 className="font-serif text-4xl">Your dashboard</h1>
        <p className="standfirst mt-3">Connect a wallet to view your campaigns and donations.</p>
      </div>
    );
  }

  return (
    <div className="container-edit py-10">
      <div className="flex items-baseline justify-between">
        <div>
          <span className="label-eyebrow">Your dashboard</span>
          <h1 className="font-serif text-4xl mt-2">
            <AddressLabel address={address} />
          </h1>
        </div>
        <Link href="/new" className="btn-primary">Publish a campaign</Link>
      </div>

      <section className="mt-10">
        <h2 className="font-serif text-2xl mb-4">Campaigns you started</h2>
        {mine.length === 0 ? (
          <p className="opacity-60 font-serif italic">
            You haven't started a campaign yet.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {mine.map((c) => (
              <CampaignCard key={c.id.toString()} c={c} />
            ))}
          </div>
        )}
      </section>

      <section className="mt-14">
        <h2 className="font-serif text-2xl mb-4">Donations you made</h2>
        {donations === null ? (
          <p className="opacity-60 font-serif italic">Reading the ledger…</p>
        ) : donations.length === 0 ? (
          <p className="opacity-60 font-serif italic">
            No donations on record yet.
          </p>
        ) : (
          <ol className="divide-y divide-[var(--rule-dim)] border-y border-[var(--rule-dim)]">
            {donations.map((d, i) => {
              const dec = decimalsFor(d.source);
              const sym = currencySymbol(d.source);
              const cleanMessage = d.message.replace(/^\[anon\]\s?/, "");
              return (
                <li key={i} className="py-4 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <Link
                      href={`/c/${composeId(d.source, d.campaignId)}`}
                      className="font-serif text-lg hover:text-[var(--slug)]"
                    >
                      {composeId(d.source, d.campaignId)}
                    </Link>
                    {cleanMessage && (
                      <p className="font-serif italic opacity-75 mt-0.5">
                        “{cleanText(cleanMessage)}”
                      </p>
                    )}
                  </div>
                  <div className="text-right">
                    <div className="font-serif text-xl numeric">
                      {sym}{formatAmount(d.amount, dec)}
                    </div>
                    <div className="text-xs opacity-60 numeric">
                      {formatDateTime(d.timestamp)}
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </section>
    </div>
  );
}
