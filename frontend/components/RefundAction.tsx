"use client";

import { useState } from "react";
import {
  useAccount,
  useWaitForTransactionReceipt,
  useWriteContract,
} from "wagmi";
import {
  arcGive,
  type Campaign,
  CampaignMode,
  decimalsFor,
  currencySymbol,
} from "@/lib/contract";
import { arcGiveEurc } from "@/lib/contracts-extra";
import { useContributions, useIsRefundable, useRefunded } from "@/lib/hooks";
import { formatAmount } from "@/lib/format";

export function RefundAction({ c }: { c: Campaign }) {
  const { address } = useAccount();
  const { data: contributed } = useContributions(c.source, c.id, address);
  const { data: alreadyRefunded } = useRefunded(c.source, c.id, address);
  const { data: refundable } = useIsRefundable(c.source, c.id);
  const { writeContractAsync, isPending } = useWriteContract();
  const [hash, setHash] = useState<`0x${string}` | undefined>();
  const { isLoading: confirming, isSuccess } = useWaitForTransactionReceipt({ hash });
  const [err, setErr] = useState<string | null>(null);

  if (
    c.mode !== CampaignMode.AllOrNothing ||
    !refundable ||
    !address ||
    !contributed ||
    (contributed as bigint) === 0n
  ) {
    return null;
  }

  const contract: { address: `0x${string}`; abi: any } =
    c.source === "eurc"
      ? { address: arcGiveEurc.address, abi: arcGiveEurc.abi as any }
      : { address: arcGive.address,     abi: arcGive.abi as any };

  async function refund() {
    setErr(null);
    try {
      const h = await writeContractAsync({
        ...contract,
        functionName: "refund",
        args: [c.id],
      });
      setHash(h);
    } catch (e: any) {
      setErr(e?.shortMessage ?? e?.message ?? "Refund failed.");
    }
  }

  const amount = contributed as bigint;
  const dec = decimalsFor(c.source);
  const sym = currencySymbol(c.source);
  return (
    <div className="border border-[var(--rule)] p-5 space-y-3">
      <div className="flex items-center justify-between">
        <span className="label-eyebrow">Refund available</span>
        <span className="pill" style={{ color: "var(--slug)", borderColor: "var(--slug)" }}>
          AON missed
        </span>
      </div>
      <p className="text-sm opacity-75 font-serif italic">
        This campaign closed without reaching its goal. Donors recover 100% of
        their contribution.
      </p>
      <div className="numeric text-sm">
        Your refund:{" "}
        <span className="font-serif text-lg">{sym}{formatAmount(amount, dec)}</span>
      </div>
      <button
        onClick={refund}
        disabled={!!alreadyRefunded || isPending || confirming}
        className="btn-primary w-full"
      >
        {alreadyRefunded
          ? "Already refunded"
          : isPending
            ? "Confirm in wallet…"
            : confirming
              ? "Settling…"
              : "Reclaim my contribution"}
      </button>
      {err && <p className="text-xs" style={{ color: "var(--slug)" }}>{err}</p>}
      {isSuccess && <p className="text-xs" style={{ color: "var(--accent)" }}>Refunded.</p>}
    </div>
  );
}
