"use client";

import { useBlockNumber } from "wagmi";
import { arcTestnet } from "@/lib/arc";

export function BlockHeight() {
  const { data, isError } = useBlockNumber({
    chainId: arcTestnet.id,
    watch: true,
  });
  if (isError || data === undefined) {
    return (
      <span className="numeric text-xs opacity-50">
        block <span className="tabular-nums">···</span>
      </span>
    );
  }
  return (
    <span className="numeric text-xs opacity-70" title="Latest ARC testnet block">
      <span className="opacity-50 mr-1">block</span>
      <span className="tabular-nums">{data.toString()}</span>
    </span>
  );
}
