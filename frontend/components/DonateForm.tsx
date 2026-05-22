"use client";

import { useState } from "react";
import {
  useAccount,
  useChainId,
  useSwitchChain,
  useWaitForTransactionReceipt,
  useWriteContract,
} from "wagmi";
import { arcGive } from "@/lib/contract";
import { arcTestnet } from "@/lib/arc";
import { parseUsdc } from "@/lib/format";

const QUICK = ["5", "25", "100", "500"];

export function DonateForm({
  campaignId,
  disabled,
  onDonated,
}: {
  campaignId: bigint;
  disabled?: boolean;
  onDonated?: () => void;
}) {
  const [amount, setAmount] = useState("25");
  const [message, setMessage] = useState("");
  const [error, setError] = useState<string | null>(null);

  const { isConnected } = useAccount();
  const chainId = useChainId();
  const { switchChainAsync } = useSwitchChain();
  const { writeContractAsync, isPending } = useWriteContract();
  const [txHash, setTxHash] = useState<`0x${string}` | undefined>();
  const { isLoading: confirming, isSuccess } = useWaitForTransactionReceipt({
    hash: txHash,
  });

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      if (chainId !== arcTestnet.id) {
        await switchChainAsync({ chainId: arcTestnet.id });
      }
      const value = parseUsdc(amount);
      if (value <= 0n) throw new Error("Amount must be greater than zero.");
      const hash = await writeContractAsync({
        ...arcGive,
        functionName: "donate",
        args: [campaignId, message],
        value,
      });
      setTxHash(hash);
      onDonated?.();
    } catch (err: any) {
      setError(err?.shortMessage ?? err?.message ?? "Donation failed.");
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-3">
      <div>
        <label className="label-eyebrow block mb-2">Amount (USDC)</label>
        <div className="flex gap-2">
          <div className="relative flex-1">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 font-serif text-lg opacity-70">$</span>
            <input
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              inputMode="decimal"
              pattern="[0-9]*\.?[0-9]*"
              className="field pl-7 numeric"
            />
          </div>
        </div>
        <div className="flex gap-1.5 mt-2">
          {QUICK.map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => setAmount(q)}
              className="pill hover:bg-[var(--bg-soft)]"
            >
              ${q}
            </button>
          ))}
        </div>
      </div>

      <div>
        <label className="label-eyebrow block mb-2">Public message (optional)</label>
        <textarea
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          rows={3}
          maxLength={240}
          placeholder="A note for the public ledger — kept forever."
          className="field font-serif italic"
        />
      </div>

      {error && (
        <p className="text-sm" style={{ color: "var(--slug)" }}>
          {error}
        </p>
      )}
      {isSuccess && (
        <p className="text-sm" style={{ color: "var(--accent)" }}>
          Donation recorded. Thank you.
        </p>
      )}

      <button
        type="submit"
        disabled={disabled || !isConnected || isPending || confirming}
        className="btn-primary w-full"
      >
        {!isConnected
          ? "Connect to donate"
          : isPending
            ? "Confirm in wallet…"
            : confirming
              ? "Settling onchain…"
              : `Donate $${amount || "0"}`}
      </button>

      <p className="text-xs opacity-60 numeric">
        Settles in seconds on ARC. Fee taken at withdrawal, not now —
        100% of your donation moves into the vault.
      </p>
    </form>
  );
}
