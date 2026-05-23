"use client";

import type { Abi, PublicClient } from "viem";
import { arcGive, type CampaignSource } from "./contract";
import { arcGiveEurc } from "./contracts-extra";

/** ARC RPC limit: 10,000 blocks per eth_getLogs call. Stay safely under. */
const CHUNK = 9_000n;

/** Max concurrent eth_getLogs requests to the RPC. */
const CONCURRENCY = 6;

type ContractRef = { address: `0x${string}`; abi: Abi };

export function contractForSource(source: CampaignSource): ContractRef {
  return source === "eurc"
    ? { address: arcGiveEurc.address, abi: arcGiveEurc.abi as unknown as Abi }
    : { address: arcGive.address,     abi: arcGive.abi as unknown as Abi };
}

/**
 * Fetch contract events by paging through the chain in <=10k-block chunks
 * with bounded concurrency, to respect ARC's eth_getLogs range limit.
 * If `contract` is omitted, defaults to the USDC ArcGive ledger.
 */
export async function fetchEventsChunked(
  client: PublicClient,
  params: {
    contract?: ContractRef;
    eventName: string;
    args?: Record<string, unknown>;
    /** total blocks to look back from the latest block */
    lookbackBlocks: bigint;
  }
): Promise<Array<{
  args: any;
  blockNumber: bigint;
  transactionHash: `0x${string}`;
  logIndex: number;
}>> {
  const target = params.contract ?? {
    address: arcGive.address,
    abi: arcGive.abi as unknown as Abi,
  };
  const latest = await client.getBlockNumber();
  const earliest = params.lookbackBlocks >= latest ? 0n : latest - params.lookbackBlocks;

  const ranges: { from: bigint; to: bigint }[] = [];
  for (let from = earliest; from <= latest; from += CHUNK + 1n) {
    const to = from + CHUNK > latest ? latest : from + CHUNK;
    ranges.push({ from, to });
  }

  // newest → oldest so the UI lights up fast on recent activity
  ranges.reverse();

  const out: any[] = [];
  for (let i = 0; i < ranges.length; i += CONCURRENCY) {
    const batch = ranges.slice(i, i + CONCURRENCY);
    const results = await Promise.all(
      batch.map((r) =>
        client
          .getContractEvents({
            address: target.address,
            abi: target.abi,
            eventName: params.eventName as any,
            args: params.args as any,
            fromBlock: r.from,
            toBlock: r.to,
          })
          .catch((e) => {
            console.warn(
              `[events] ${target.address} ${r.from}..${r.to} failed:`,
              e?.shortMessage ?? e?.message ?? e
            );
            return [];
          })
      )
    );
    for (const logs of results) out.push(...(logs as any[]));
  }

  out.sort((a, b) => {
    const db = Number(a.blockNumber - b.blockNumber);
    return db !== 0 ? db : a.logIndex - b.logIndex;
  });
  return out as any;
}
