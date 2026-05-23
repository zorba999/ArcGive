"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  useAccount,
  useChainId,
  useSwitchChain,
  useWaitForTransactionReceipt,
  useWriteContract,
} from "wagmi";
import { decodeEventLog } from "viem";
import {
  arcGive,
  CampaignMode,
  modeLabel,
  type CampaignSource,
  composeId,
  decimalsFor,
  currencySymbol,
  currencyLabel,
} from "@/lib/contract";
import { arcGiveEurc } from "@/lib/contracts-extra";
import { arcTestnet } from "@/lib/arc";
import { CATEGORIES } from "@/lib/categories";
import { parseAmount, formatAmountCompact } from "@/lib/format";
import { arcGiveAbi } from "@/lib/arcgive-abi";
import { arcGiveErc20Abi } from "@/lib/arc-give-erc20-abi";
import { ProgressBar } from "@/components/ProgressBar";

const DAY = 24 * 60 * 60;

export default function NewCampaignPage() {
  const router = useRouter();

  const [currency, setCurrency] = useState<CampaignSource>("usdc");
  const [title, setTitle]       = useState("");
  const [standfirst, setStandfirst] = useState("");
  const [body, setBody]         = useState("");
  const [imageURI, setImageURI] = useState("");
  const [category, setCategory] = useState<string>(CATEGORIES[0].id);
  const [goalStr, setGoalStr]   = useState("1000");
  const [durationDays, setDuration] = useState("30");
  const [mode, setMode]         = useState<0 | 1>(CampaignMode.AllOrNothing);

  const { address, isConnected } = useAccount();
  const chainId = useChainId();
  const { switchChainAsync } = useSwitchChain();
  const { writeContractAsync, isPending } = useWriteContract();
  const [hash, setHash] = useState<`0x${string}` | undefined>();
  const { data: rcpt, isLoading: confirming, isSuccess } = useWaitForTransactionReceipt({ hash });
  const [err, setErr] = useState<string | null>(null);

  const description = useMemo(() => {
    if (standfirst && body) return `${standfirst}\n\n${body}`;
    return standfirst || body;
  }, [standfirst, body]);

  const dec = decimalsFor(currency);
  const goal = useMemo(() => {
    try { return parseAmount(goalStr, dec); } catch { return 0n; }
  }, [goalStr, dec]);

  const canSubmit =
    isConnected &&
    title.trim().length > 0 &&
    goal > 0n &&
    Number(durationDays) > 0;

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    try {
      if (!address) throw new Error("Connect a wallet first.");
      if (chainId !== arcTestnet.id) {
        await switchChainAsync({ chainId: arcTestnet.id });
      }
      const deadline = BigInt(Math.floor(Date.now() / 1000) + Number(durationDays) * DAY);
      const target: { address: `0x${string}`; abi: any } =
        currency === "eurc"
          ? { address: arcGiveEurc.address, abi: arcGiveEurc.abi as any }
          : { address: arcGive.address,     abi: arcGive.abi as any };
      const h = await writeContractAsync({
        address: target.address,
        abi: target.abi,
        functionName: "createCampaign",
        args: [
          address,
          title,
          description,
          imageURI,
          category,
          goal,
          deadline,
          mode,
        ],
      });
      setHash(h);
    } catch (e: any) {
      setErr(e?.shortMessage ?? e?.message ?? "Publish failed.");
    }
  }

  // Once mined, parse the CampaignCreated event for the new id and redirect.
  if (isSuccess && rcpt) {
    let newId: bigint | undefined;
    const abi = currency === "eurc" ? arcGiveErc20Abi : arcGiveAbi;
    for (const log of rcpt.logs) {
      try {
        const ev = decodeEventLog({ abi, data: log.data, topics: log.topics });
        if (ev.eventName === "CampaignCreated") {
          newId = (ev.args as any).id;
          break;
        }
      } catch { /* not our log */ }
    }
    if (newId !== undefined) {
      router.push(`/c/${composeId(currency, newId)}`);
    }
  }

  const sym = currencySymbol(currency);

  return (
    <div className="container-edit py-10">
      <div className="grid lg:grid-cols-12 gap-10">
        {/* Editor */}
        <form onSubmit={onSubmit} className="lg:col-span-7 space-y-6">
          <div>
            <span className="label-eyebrow">Publish a campaign</span>
            <h1 className="font-serif text-4xl mt-2 tracking-tight">
              The editor's desk.
            </h1>
            <p className="standfirst mt-3 max-w-prose">
              Lay out your campaign like a feature. Narrative metadata can be
              edited later — the contract terms (currency, mode, goal, deadline)
              are immutable to protect donors.
            </p>
          </div>

          <Field label="Currency">
            <div className="grid sm:grid-cols-2 gap-3">
              <CurrencyOption
                selected={currency === "usdc"}
                onSelect={() => setCurrency("usdc")}
                title="USDC"
                body="Accept native USDC on ARC. Gas is paid in USDC; donations settle in seconds."
              />
              <CurrencyOption
                selected={currency === "eurc"}
                onSelect={() => setCurrency("eurc")}
                title="EURC"
                body="Accept Euro Coin (EURC) — Circle's euro-denominated stablecoin. Donors approve once, then donate."
              />
            </div>
          </Field>

          <Field label="Title">
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={140}
              placeholder="A short, declarative title"
              className="field font-serif text-2xl"
            />
          </Field>

          <Field label="Standfirst (optional)">
            <textarea
              value={standfirst}
              onChange={(e) => setStandfirst(e.target.value)}
              rows={2}
              maxLength={280}
              placeholder="One or two sentences that summarize the cause."
              className="field font-serif italic"
            />
          </Field>

          <Field label="Body">
            <textarea
              value={body}
              onChange={(e) => setBody(e.target.value)}
              rows={8}
              placeholder="Tell the story. What, who, why, and what happens if you raise the funds."
              className="field"
            />
          </Field>

          <Field label="Header image URL (optional)">
            <input
              value={imageURI}
              onChange={(e) => setImageURI(e.target.value)}
              placeholder="https://… (or ipfs://…)"
              className="field numeric text-sm"
            />
          </Field>

          <div className="grid sm:grid-cols-3 gap-4">
            <Field label="Category">
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="field"
              >
                {CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>{c.label}</option>
                ))}
              </select>
            </Field>
            <Field label={`Goal (${currencyLabel(currency)})`}>
              <input
                value={goalStr}
                onChange={(e) => setGoalStr(e.target.value)}
                inputMode="decimal"
                className="field numeric"
              />
            </Field>
            <Field label="Duration (days)">
              <input
                value={durationDays}
                onChange={(e) => setDuration(e.target.value)}
                inputMode="numeric"
                className="field numeric"
              />
            </Field>
          </div>

          <Field label="Funding mode">
            <div className="grid sm:grid-cols-2 gap-3">
              <ModeOption
                selected={mode === CampaignMode.KeepWhatYouRaise}
                onSelect={() => setMode(CampaignMode.KeepWhatYouRaise)}
                title="Keep what you raise"
                body="Withdraw any amount, any time. No refunds. Best for ongoing operations."
              />
              <ModeOption
                selected={mode === CampaignMode.AllOrNothing}
                onSelect={() => setMode(CampaignMode.AllOrNothing)}
                title="All or nothing"
                body="Withdraw only if the goal is met by the deadline. Otherwise donors refund 100%."
              />
            </div>
          </Field>

          {err && <p className="text-sm" style={{ color: "var(--slug)" }}>{err}</p>}

          <div className="flex items-center gap-3">
            <button
              type="submit"
              disabled={!canSubmit || isPending || confirming}
              className="btn-primary"
            >
              {!isConnected
                ? "Connect wallet to publish"
                : isPending
                  ? "Confirm in wallet…"
                  : confirming
                    ? "Settling onchain…"
                    : "Publish to ledger"}
            </button>
            {isSuccess && (
              <span className="label-eyebrow" style={{ color: "var(--accent)" }}>
                Published — redirecting…
              </span>
            )}
          </div>
        </form>

        {/* Preview */}
        <aside className="lg:col-span-5 lg:sticky lg:top-24 self-start">
          <div className="label-eyebrow mb-3">Donor preview</div>
          <div className="border border-[var(--rule)]">
            <div className="relative aspect-[16/10] bg-[var(--bg-soft)]">
              {imageURI ? (
                <Image src={imageURI} alt="" fill className="object-cover" unoptimized />
              ) : (
                <div className="halftone w-full h-full" />
              )}
              <span
                className="pill absolute top-3 right-3 bg-[var(--bg)]/85 backdrop-blur"
              >
                {currencyLabel(currency)}
              </span>
            </div>
            <div className="p-5">
              <div className="flex items-center justify-between">
                <span className="label-eyebrow">
                  {CATEGORIES.find((c) => c.id === category)?.label}
                </span>
                <span className="label-eyebrow opacity-70">
                  ends in {durationDays}d
                </span>
              </div>
              <h3 className="mt-2 font-serif text-2xl leading-tight text-balance">
                {title || "Your title goes here"}
              </h3>
              <p className="standfirst mt-3 line-clamp-3">
                {standfirst || "A standfirst gives donors the gist in two sentences."}
              </p>
              <div className="mt-5">
                <ProgressBar raised={0n} goal={goal || 1n} segments={32} />
              </div>
              <div className="mt-3 numeric text-sm opacity-70">
                {sym}0 of {sym}{formatAmountCompact(goal, dec)} · {modeLabel(mode)}
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <div className="label-eyebrow mb-2">{label}</div>
      {children}
    </label>
  );
}

function ModeOption({
  selected, onSelect, title, body,
}: {
  selected: boolean; onSelect: () => void; title: string; body: string;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      className="text-left p-4 border transition"
      style={{
        borderColor: selected ? "var(--slug)" : "var(--rule)",
        background: selected ? "var(--bg-soft)" : "transparent",
      }}
    >
      <div className="font-serif text-lg">{title}</div>
      <div className="text-sm opacity-75 mt-1">{body}</div>
    </button>
  );
}

function CurrencyOption(props: {
  selected: boolean; onSelect: () => void; title: string; body: string;
}) {
  return <ModeOption {...props} />;
}
