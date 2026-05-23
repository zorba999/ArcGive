"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { useParams } from "next/navigation";
import { useCampaign } from "@/lib/hooks";
import {
  modeLabel,
  modeShort,
  parseId,
  currencyLabel,
  currencySymbol,
  decimalsFor,
} from "@/lib/contract";
import { categoryLabel } from "@/lib/categories";
import {
  cleanText,
  formatAmount,
  formatAmountCompact,
  timeUntil,
  formatDateTime,
} from "@/lib/format";
import { ProgressBar } from "@/components/ProgressBar";
import { StatusBadge } from "@/components/StatusBadge";
import { DonateForm } from "@/components/DonateForm";
import { ActivityFeed } from "@/components/ActivityFeed";
import { BeneficiaryActions } from "@/components/BeneficiaryActions";
import { RefundAction } from "@/components/RefundAction";
import { AddressLabel } from "@/components/AddressLabel";
import { Leaderboard } from "@/components/Leaderboard";
import { Comments } from "@/components/Comments";
import { arcGive, type Campaign } from "@/lib/contract";
import { arcGiveEurc } from "@/lib/contracts-extra";

export default function CampaignPage() {
  const params = useParams<{ id: string }>();
  const parsed = params?.id ? parseId(params.id) : null;
  const { campaign, isLoading, isError } = useCampaign(
    parsed?.source,
    parsed?.id
  );

  if (!parsed) {
    return (
      <div className="container-edit py-16">
        <Link href="/" className="btn-ghost"><ArrowLeft size={16} /> Back</Link>
        <p className="mt-6 font-serif italic opacity-70">Invalid campaign ID.</p>
      </div>
    );
  }
  if (isLoading) {
    return (
      <div className="container-edit py-16 opacity-60 font-serif italic">
        Reading from the ledger…
      </div>
    );
  }
  if (isError || !campaign) {
    return (
      <div className="container-edit py-16">
        <Link href="/" className="btn-ghost"><ArrowLeft size={16} /> Back</Link>
        <p className="mt-6 font-serif italic opacity-70">
          That campaign isn't on the ledger.
        </p>
      </div>
    );
  }

  const c: Campaign = campaign;
  const dec = decimalsFor(c.source);
  const sym = currencySymbol(c.source);
  const contractAddress =
    c.source === "eurc" ? arcGiveEurc.address : arcGive.address;

  return (
    <article className="container-edit py-10">
      <div className="flex items-center justify-between mb-6">
        <Link
          href="/"
          className="label-eyebrow inline-flex items-center gap-2 hover:text-[var(--slug)]"
        >
          <ArrowLeft size={14} /> Back to the ledger
        </Link>
        <span className="numeric text-xs opacity-60">
          {currencyLabel(c.source).toLowerCase()} · campaign #{c.id.toString()}
        </span>
      </div>

      <div className="grid lg:grid-cols-12 gap-10">
        {/* Left: body */}
        <div className="lg:col-span-8">
          <div className="flex items-center gap-2 mb-3 flex-wrap">
            <StatusBadge campaign={c} />
            <span className="pill">{categoryLabel(c.category)}</span>
            <span className="pill" title={modeLabel(c.mode)}>{modeShort(c.mode)}</span>
            <span
              className="pill"
              style={{ color: "var(--slug)", borderColor: "var(--slug)" }}
              title={c.source === "eurc" ? "Denominated in EURC" : "Denominated in USDC"}
            >
              {currencyLabel(c.source)}
            </span>
          </div>

          <h1 className="font-serif text-4xl md:text-5xl leading-[1.05] tracking-tight text-balance">
            {cleanText(c.title)}
          </h1>

          {c.imageURI && (
            <div className="relative aspect-[16/9] mt-7 border border-[var(--rule)] overflow-hidden">
              <Image
                src={c.imageURI}
                alt={c.title}
                fill
                sizes="(min-width: 1024px) 800px, 100vw"
                className="object-cover"
                unoptimized
              />
            </div>
          )}

          <div className="standfirst mt-7 whitespace-pre-line">{cleanText(c.description)}</div>

          <div className="mt-10 border-t border-[var(--rule-dim)] pt-6 grid md:grid-cols-3 gap-8">
            <div className="md:col-span-2">
              <h2 className="font-serif text-2xl">Activity</h2>
              <p className="label-eyebrow mt-1 opacity-70">Read from the public ledger</p>
              <div className="mt-5">
                <ActivityFeed source={c.source} campaignId={c.id} />
              </div>
            </div>
            <div>
              <h2 className="font-serif text-2xl">Top supporters</h2>
              <p className="label-eyebrow mt-1 opacity-70">Last 36 hours</p>
              <div className="mt-5">
                <Leaderboard source={c.source} campaignId={c.id} limit={8} />
              </div>
            </div>
          </div>

          <div className="mt-12 border-t border-[var(--rule-dim)] pt-6">
            <h2 className="font-serif text-2xl">Discussion</h2>
            <p className="label-eyebrow mt-1 opacity-70">
              Q&amp;A and notes from readers
            </p>
            <div className="mt-5">
              <Comments source={c.source} campaignId={c.id} />
            </div>
          </div>
        </div>

        {/* Right: sidebar */}
        <aside className="lg:col-span-4 space-y-5">
          <div className="border border-[var(--rule)] p-5">
            <div className="space-y-1">
              <div className="numeric text-xs opacity-70">raised</div>
              <div className="font-serif text-3xl numeric">
                {sym}{formatAmount(c.raised, dec)}
              </div>
              <div className="numeric text-sm opacity-70">
                of {sym}{formatAmountCompact(c.goal, dec)} goal · ends {timeUntil(c.deadline)}
              </div>
            </div>
            <div className="mt-4">
              <ProgressBar raised={c.raised} goal={c.goal} segments={40} />
            </div>
          </div>

          <DonateForm
            source={c.source}
            campaignId={c.id}
            disabled={
              c.cancelled || BigInt(Math.floor(Date.now() / 1000)) >= c.deadline
            }
          />

          <BeneficiaryActions c={c} />
          <RefundAction c={c} />

          <div className="border border-[var(--rule-dim)] p-5 text-sm space-y-3">
            <div>
              <div className="label-eyebrow">Beneficiary</div>
              <div className="mt-1.5">
                <AddressLabel address={c.beneficiary} showAvatar size={16} link />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs numeric">
              <Field label="Currency" value={currencyLabel(c.source)} />
              <Field label="Mode"     value={modeLabel(c.mode)} />
              <Field label="Deadline" value={formatDateTime(c.deadline)} />
              <Field label="Created"  value={formatDateTime(c.createdAt)} />
              <Field label="Withdrawn" value={`${sym}${formatAmount(c.withdrawn, dec)}`} />
            </div>
            <div className="pt-2 border-t border-[var(--rule-dim)]">
              <a
                href={`https://testnet.arcscan.app/address/${contractAddress}`}
                target="_blank" rel="noreferrer"
                className="label-eyebrow inline-flex items-center gap-2 hover:text-[var(--slug)]"
              >
                Contract on Arcscan <ExternalLink size={12} />
              </a>
            </div>
          </div>
        </aside>
      </div>
    </article>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="opacity-50">{label}</div>
      <div className="mt-0.5">{value}</div>
    </div>
  );
}
