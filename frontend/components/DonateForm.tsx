"use client";

import { useMemo, useState } from "react";
import { EyeOff } from "lucide-react";
import {
  useAccount,
  useChainId,
  useReadContract,
  useSwitchChain,
  useWaitForTransactionReceipt,
  useWriteContract,
} from "wagmi";
import { maxUint256 } from "viem";
import {
  arcGive,
  type CampaignSource,
  decimalsFor,
  currencyLabel,
} from "@/lib/contract";
import {
  arcGiveEurc,
  EURC_TOKEN_ADDRESS,
  erc20Abi,
} from "@/lib/contracts-extra";
import { arcTestnet } from "@/lib/arc";
import { parseAmount } from "@/lib/format";

const QUICK = ["5", "25", "100", "500"];
const ANON_MARKER = "[anon]";

export function DonateForm({
  source,
  campaignId,
  disabled,
  onDonated,
}: {
  source: CampaignSource;
  campaignId: bigint;
  disabled?: boolean;
  onDonated?: () => void;
}) {
  const [amount, setAmount]   = useState("25");
  const [message, setMessage] = useState("");
  const [anon, setAnon]       = useState(false);
  const [error, setError]     = useState<string | null>(null);

  const { address, isConnected } = useAccount();
  const chainId = useChainId();
  const { switchChainAsync } = useSwitchChain();
  const { writeContractAsync, isPending } = useWriteContract();
  const [txHash, setTxHash] = useState<`0x${string}` | undefined>();
  const { isLoading: confirming, isSuccess } = useWaitForTransactionReceipt({
    hash: txHash,
  });

  const dec = decimalsFor(source);
  const currency = currencyLabel(source);
  const isEurc = source === "eurc";
  const targetContract = isEurc ? arcGiveEurc : arcGive;

  const wei = useMemo(() => {
    try { return parseAmount(amount, dec); } catch { return 0n; }
  }, [amount, dec]);

  // For EURC, read current allowance to decide if we need approve first.
  const allowance = useReadContract({
    address: EURC_TOKEN_ADDRESS,
    abi: erc20Abi,
    chainId: arcTestnet.id,
    functionName: "allowance",
    args: address ? [address, targetContract.address] : undefined,
    query: { enabled: isEurc && !!address, staleTime: 5_000 },
  });
  const needsApprove =
    isEurc && (allowance.data === undefined || (allowance.data as bigint) < wei);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      if (chainId !== arcTestnet.id) {
        await switchChainAsync({ chainId: arcTestnet.id });
      }
      if (wei <= 0n) throw new Error("Amount must be greater than zero.");
      const finalMessage = anon ? `${ANON_MARKER} ${message}`.trim() : message;

      let hash: `0x${string}`;
      if (isEurc) {
        if (needsApprove) {
          // 1) approve a generous allowance (one-time per token+contract)
          const approveHash = await writeContractAsync({
            address: EURC_TOKEN_ADDRESS,
            abi: erc20Abi,
            functionName: "approve",
            args: [targetContract.address, maxUint256],
          });
          setTxHash(approveHash); // surface the receipt for the approve too
          // Wait for approval to land before issuing donate
          // (wagmi useWaitForTransactionReceipt will pick this up)
        }
        // 2) donate (no msg.value; explicit amount param)
        hash = await writeContractAsync({
          ...arcGiveEurc,
          functionName: "donate",
          args: [campaignId, wei, finalMessage],
        });
      } else {
        // Native USDC path
        hash = await writeContractAsync({
          ...arcGive,
          functionName: "donate",
          args: [campaignId, finalMessage],
          value: wei,
        });
      }
      setTxHash(hash);
      onDonated?.();
      allowance.refetch();
    } catch (err: any) {
      setError(err?.shortMessage ?? err?.message ?? "Donation failed.");
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-3">
      <div>
        <label className="label-eyebrow block mb-2">
          Amount ({currency})
        </label>
        <div className="flex gap-2">
          <div className="relative flex-1">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 font-serif text-lg opacity-70">
              {isEurc ? "€" : "$"}
            </span>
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
              {isEurc ? "€" : "$"}{q}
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
          placeholder="A note for the public ledger, kept forever."
          className="field font-serif italic"
        />
      </div>

      <label className="flex items-start gap-3 p-3 border border-[var(--rule-dim)] cursor-pointer hover:bg-[var(--bg-soft)] transition">
        <input
          type="checkbox"
          checked={anon}
          onChange={(e) => setAnon(e.target.checked)}
          className="mt-1 accent-[var(--slug)]"
        />
        <div className="flex-1">
          <div className="flex items-center gap-2 text-sm">
            <EyeOff size={14} />
            <span>Hide my address from the public feed</span>
          </div>
          <div className="text-xs opacity-60 mt-1 font-serif italic">
            Soft privacy: the transaction itself stays on the public ledger;
            ArcGive's UI will display "Anonymous" instead of your address.
            True cryptographic privacy arrives when ARC's confidential
            execution (ArcaneVM) goes live.
          </div>
        </div>
      </label>

      {error && (
        <p className="text-sm" style={{ color: "var(--slug)" }}>{error}</p>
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
              : isEurc && needsApprove
                ? `Approve & donate €${amount || "0"}`
                : `Donate ${isEurc ? "€" : "$"}${amount || "0"}`}
      </button>

      <p className="text-xs opacity-60 numeric">
        {isEurc
          ? "EURC donations require a one-time approval for this contract before the first donation."
          : "Settles in seconds on ARC. Fee taken at withdrawal, not now. 100% of your donation moves into the vault."}
      </p>
    </form>
  );
}
