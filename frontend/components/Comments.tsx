"use client";

import { useEffect, useState } from "react";
import {
  useAccount,
  useChainId,
  usePublicClient,
  useSwitchChain,
  useWaitForTransactionReceipt,
  useWriteContract,
} from "wagmi";
import { type CampaignSource } from "@/lib/contract";
import { arcGiveComments } from "@/lib/contracts-extra";
import { fetchEventsChunked } from "@/lib/events";
import { arcTestnet } from "@/lib/arc";
import { cleanText, formatDateTime } from "@/lib/format";
import { AddressLabel } from "./AddressLabel";
import { Jazzicon } from "./Jazzicon";

/** ~7 days of ARC blocks @ 0.48s, since comments are longer-lived than donations. */
const LOOKBACK = 1_300_000n;

type Comment = {
  author: `0x${string}`;
  body: string;
  timestamp: bigint;
  source: CampaignSource;
};

/** Compose the indexable comment key from (source, id) to scope the topic
 *  without collisions across the two ledgers. EURC campaign #0 ≠ USDC #0. */
function topicId(source: CampaignSource, campaignId: bigint): bigint {
  // pack: high bit = source ("eurc" sets bit 255), low 255 = id
  const bit = source === "eurc" ? 1n << 255n : 0n;
  return bit | campaignId;
}

export function Comments({
  source,
  campaignId,
}: {
  source: CampaignSource;
  campaignId: bigint;
}) {
  const client = usePublicClient({ chainId: arcTestnet.id });
  const [items, setItems] = useState<Comment[] | null>(null);
  const [body, setBody] = useState("");
  const [err, setErr] = useState<string | null>(null);

  const { isConnected } = useAccount();
  const chainId = useChainId();
  const { switchChainAsync } = useSwitchChain();
  const { writeContractAsync, isPending } = useWriteContract();
  const [hash, setHash] = useState<`0x${string}` | undefined>();
  const { isLoading: confirming, isSuccess } = useWaitForTransactionReceipt({ hash });

  const tid = topicId(source, campaignId);

  useEffect(() => {
    if (!client) return;
    let cancelled = false;
    async function load() {
      try {
        const logs = await fetchEventsChunked(client!, {
          contract: { address: arcGiveComments.address, abi: arcGiveComments.abi as any },
          eventName: "Posted",
          args: { campaignId: tid },
          lookbackBlocks: LOOKBACK,
        });
        if (cancelled) return;
        const list: Comment[] = (logs as any[])
          .map((l) => ({
            author: l.args.author,
            body:   l.args.body,
            timestamp: l.args.timestamp ?? 0n,
            source,
          }))
          .reverse();
        setItems(list);
      } catch (e) {
        console.warn("[Comments] failed to load:", e);
        setItems([]);
      }
    }
    load();
    const t = setInterval(load, 20_000);
    return () => { cancelled = true; clearInterval(t); };
  }, [client, tid, source]);

  async function post(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    try {
      if (!body.trim()) return;
      if (chainId !== arcTestnet.id) {
        await switchChainAsync({ chainId: arcTestnet.id });
      }
      const h = await writeContractAsync({
        ...arcGiveComments,
        functionName: "post",
        args: [tid, body.trim()],
      });
      setHash(h);
      setBody("");
    } catch (e: any) {
      setErr(e?.shortMessage ?? e?.message ?? "Post failed.");
    }
  }

  return (
    <div className="space-y-6">
      <form onSubmit={post} className="border border-[var(--rule-dim)] p-4">
        <label className="label-eyebrow mb-2 block">
          Add a note for this campaign
        </label>
        <textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          rows={3}
          maxLength={1024}
          placeholder="A question for the beneficiary, an offer of help, or just encouragement."
          className="field font-serif italic"
        />
        <div className="flex items-center justify-between mt-3">
          <span className="text-xs opacity-50 numeric">
            {body.length}/1024 · signed with your wallet
          </span>
          <button
            type="submit"
            disabled={!isConnected || !body.trim() || isPending || confirming}
            className="btn-primary"
          >
            {!isConnected
              ? "Connect to post"
              : isPending
                ? "Confirm…"
                : confirming
                  ? "Posting…"
                  : "Post note"}
          </button>
        </div>
        {err && <p className="text-xs mt-2" style={{ color: "var(--slug)" }}>{err}</p>}
        {isSuccess && (
          <p className="text-xs mt-2" style={{ color: "var(--accent)" }}>
            Posted. It will appear below shortly.
          </p>
        )}
      </form>

      {items === null ? (
        <p className="opacity-60 font-serif italic">Loading comments…</p>
      ) : items.length === 0 ? (
        <p className="opacity-60 font-serif italic">
          No notes yet. Be the first to say something.
        </p>
      ) : (
        <ol className="space-y-5">
          {items.map((c, i) => (
            <li key={i} className="flex gap-3">
              <Jazzicon address={c.author} size={28} />
              <div className="flex-1 min-w-0">
                <div className="flex items-baseline justify-between gap-3">
                  <AddressLabel address={c.author} />
                  <span className="text-xs opacity-50 numeric">
                    {formatDateTime(c.timestamp)}
                  </span>
                </div>
                <p className="mt-1 font-serif text-balance whitespace-pre-line">
                  {cleanText(c.body)}
                </p>
              </div>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
