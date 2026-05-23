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
import { formatAmount } from "@/lib/format";

export function BeneficiaryActions({ c }: { c: Campaign }) {
  const { address } = useAccount();
  const { writeContractAsync, isPending } = useWriteContract();
  const [hash, setHash] = useState<`0x${string}` | undefined>();
  const { isLoading: confirming, isSuccess } = useWaitForTransactionReceipt({ hash });
  const [err, setErr] = useState<string | null>(null);

  const isBeneficiary = address?.toLowerCase() === c.beneficiary.toLowerCase();
  if (!isBeneficiary) return null;

  const available = c.raised - c.withdrawn;
  const now = BigInt(Math.floor(Date.now() / 1000));
  const aon = c.mode === CampaignMode.AllOrNothing;
  const canWithdraw =
    available > 0n &&
    !c.cancelled &&
    (!aon || (now >= c.deadline && c.raised >= c.goal));

  const contract: { address: `0x${string}`; abi: any } =
    c.source === "eurc"
      ? { address: arcGiveEurc.address, abi: arcGiveEurc.abi as any }
      : { address: arcGive.address,     abi: arcGive.abi as any };
  const dec = decimalsFor(c.source);
  const sym = currencySymbol(c.source);

  async function action(name: "withdraw" | "cancelCampaign") {
    setErr(null);
    try {
      const h = await writeContractAsync({
        ...contract,
        functionName: name,
        args: [c.id],
      });
      setHash(h);
    } catch (e: any) {
      setErr(e?.shortMessage ?? e?.message ?? "Transaction failed.");
    }
  }

  return (
    <div className="border border-[var(--rule)] p-5 space-y-3">
      <div className="flex items-center justify-between">
        <span className="label-eyebrow">Beneficiary controls</span>
        <span className="pill">you</span>
      </div>

      <div className="text-sm numeric">
        Available to withdraw:{" "}
        <span className="font-serif text-lg">{sym}{formatAmount(available, dec)}</span>
      </div>

      <div className="flex gap-2">
        <button
          onClick={() => action("withdraw")}
          disabled={!canWithdraw || isPending || confirming}
          className="btn-primary flex-1"
        >
          {isPending || confirming ? "Working…" : "Withdraw"}
        </button>
        <button
          onClick={() => action("cancelCampaign")}
          disabled={c.cancelled || isPending || confirming}
          className="btn-ghost"
        >
          Cancel
        </button>
      </div>

      {!canWithdraw && available > 0n && aon && (
        <p className="text-xs opacity-70">
          All-or-nothing: withdrawal opens after the deadline if the goal is met.
        </p>
      )}
      {err && <p className="text-xs" style={{ color: "var(--slug)" }}>{err}</p>}
      {isSuccess && <p className="text-xs" style={{ color: "var(--accent)" }}>Confirmed.</p>}
    </div>
  );
}
