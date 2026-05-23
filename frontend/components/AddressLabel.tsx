"use client";

import Link from "next/link";
import { useEnsName } from "wagmi";
import { mainnet } from "viem/chains";
import { shortAddress } from "@/lib/format";
import { Jazzicon } from "./Jazzicon";

/**
 * Renders an Ethereum address with its ENS name when available, falling
 * back to the truncated hex. Optional avatar + explorer link.
 */
export function AddressLabel({
  address,
  size = 16,
  showAvatar = false,
  link = false,
  className,
}: {
  address?: `0x${string}` | string;
  size?: number;
  showAvatar?: boolean;
  link?: boolean;
  className?: string;
}) {
  const addr = address as `0x${string}` | undefined;
  const { data: ensName } = useEnsName({
    address: addr,
    chainId: mainnet.id,
    query: { enabled: !!addr, staleTime: 60 * 60 * 1000 }, // 1h
  });

  if (!addr) return null;
  const label = ensName ?? shortAddress(addr);

  const body = (
    <span className={"inline-flex items-center gap-2 " + (className ?? "")}>
      {showAvatar && <Jazzicon address={addr} size={size + 4} />}
      <span className={ensName ? "" : "numeric"}>{label}</span>
    </span>
  );

  if (link) {
    return (
      <Link
        href={`https://testnet.arcscan.app/address/${addr}`}
        target="_blank"
        rel="noreferrer"
        className="hover:text-[var(--slug)] transition"
      >
        {body}
      </Link>
    );
  }
  return body;
}
