"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { useParams } from "next/navigation";
import { useCampaign } from "@/lib/hooks";
import { type Campaign, modeLabel, modeShort } from "@/lib/contract";
import { categoryLabel } from "@/lib/categories";
import {
  formatUsdc,
  formatUsdcCompact,
  shortAddress,
  timeUntil,
  formatDateTime,
} from "@/lib/format";
import { ProgressBar } from "@/components/ProgressBar";
import { StatusBadge } from "@/components/StatusBadge";
import { DonateForm } from "@/components/DonateForm";
import { ActivityFeed } from "@/components/ActivityFeed";
import { BeneficiaryActions } from "@/components/BeneficiaryActions";
import { RefundAction } from "@/components/RefundAction";
import { Jazzicon } from "@/components/Jazzicon";
import { CONTRACT_ADDRESS } from "@/lib/contract";

export default function CampaignPage() {
  const params = useParams<{ id: string }>();
  const id = params?.id ? BigInt(params.id) : undefined;
  const { data, isLoading, isError } = useCampaign(id);

  if (id === undefined) return null;

  if (isLoading) {
    return (
      <div className="container-edit py-16 opacity-60 font-serif italic">
        Reading from the ledger…
      </div>
    );
  }
  if (isError || !data) {
    return (
      <div className="container-edit py-16">
        <Link href="/" className="btn-ghost"><ArrowLeft size={16} /> Back</Link>
        <p className="mt-6 font-serif italic opacity-70">
          That campaign isn't on the ledger.
        </p>
      </div>
    );
  }

  const c = data as unknown as Campaign;

  return (
    <article className="container-edit py-10">
      <div className="flex items-center justify-between mb-6">
        <Link href="/" className="label-eyebrow inline-flex items-center gap-2 hover:text-[var(--slug)]">
          <ArrowLeft size={14} /> Back to the ledger
        </Link>
        <span className="numeric text-xs opacity-60">
          campaign #{c.id.toString()}
        </span>
      </div>

      <div className="grid lg:grid-cols-12 gap-10">
        {/* Left — body */}
        <div className="lg:col-span-8">
          <div className="flex items-center gap-2 mb-3">
            <StatusBadge campaign={c} />
            <span className="pill">{categoryLabel(c.category)}</span>
            <span className="pill" title={modeLabel(c.mode)}>{modeShort(c.mode)}</span>
          </div>

          <h1 className="font-serif text-4xl md:text-5xl leading-[1.05] tracking-tight text-balance">
            {c.title}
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

          <div className="standfirst mt-7 whitespace-pre-line">
            {c.description}
          </div>

          <div className="mt-10 border-t border-[var(--rule-dim)] pt-6">
            <h2 className="font-serif text-2xl">Activity</h2>
            <p className="label-eyebrow mt-1 opacity-70">
              Read from the public ledger
            </p>
            <div className="mt-5">
              <ActivityFeed campaignId={c.id} />
            </div>
          </div>
        </div>

        {/* Right — sidebar */}
        <aside className="lg:col-span-4 space-y-5">
          <div className="border border-[var(--rule)] p-5">
            <div className="space-y-1">
              <div className="numeric text-xs opacity-70">
                raised
              </div>
              <div className="font-serif text-3xl numeric">
                ${formatUsdc(c.raised)}
              </div>
              <div className="numeric text-sm opacity-70">
                of ${formatUsdcCompact(c.goal)} goal · ends {timeUntil(c.deadline)}
              </div>
            </div>
            <div className="mt-4">
              <ProgressBar raised={c.raised} goal={c.goal} segments={40} />
            </div>
          </div>

          <DonateForm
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
              <div className="mt-1.5 flex items-center gap-2 numeric">
                <Jazzicon address={c.beneficiary} size={20} />
                <a
                  href={`https://testnet.arcscan.app/address/${c.beneficiary}`}
                  target="_blank" rel="noreferrer"
                  className="hover:text-[var(--slug)]"
                >
                  {shortAddress(c.beneficiary)}
                </a>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs numeric">
              <Field label="Mode"     value={modeLabel(c.mode)} />
              <Field label="Deadline" value={formatDateTime(c.deadline)} />
              <Field label="Created"  value={formatDateTime(c.createdAt)} />
              <Field label="Withdrawn"value={`$${formatUsdc(c.withdrawn)}`} />
            </div>
            <div className="pt-2 border-t border-[var(--rule-dim)]">
              <a
                href={`https://testnet.arcscan.app/address/${CONTRACT_ADDRESS}`}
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
