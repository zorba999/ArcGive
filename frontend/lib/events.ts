"use client";

import type { PublicClient } from "viem";
import { arcGive } from "./contract";

/** ARC RPC limit: 10,000 blocks per eth_getLogs call. Stay safely under. */
const CHUNK = 9_000n;

/** Max concurrent eth_getLogs requests to the RPC. */
const CONCURRENCY = 6;

/**
 * Fetch contract events by paging through the chain in <=10k-block chunks
 * with bounded concurrency, to respect ARC's eth_getLogs range limit
 * and avoid rate-limiting from too many parallel requests.
 */
export async function fetchEventsChunked<TArgs extends object = any>(
  client: PublicClient,
  params: {
    eventName: string;
    args?: Record<string, unknown>;
    /** total blocks to look back from the latest block */
    lookbackBlocks: bigint;
  }
): Promise<Array<{
  args: TArgs;
  blockNumber: bigint;
  transactionHash: `0x${string}`;
  logIndex: number;
}>> {
  const latest = await client.getBlockNumber();
  const earliest = params.lookbackBlocks >= latest ? 0n : latest - params.lookbackBlocks;

  const ranges: { from: bigint; to: bigint }[] = [];
  for (let from = earliest; from <= latest; from += CHUNK + 1n) {
    const to = from + CHUNK > latest ? latest : from + CHUNK;
    ranges.push({ from, to });
  }

  // Walk newest → oldest so the UI lights up fast on recent activity.
  ranges.reverse();

  const out: any[] = [];
  for (let i = 0; i < ranges.length; i += CONCURRENCY) {
    const batch = ranges.slice(i, i + CONCURRENCY);
    const results = await Promise.all(
      batch.map((r) =>
        client
          .getContractEvents({
            address: arcGive.address,
            abi: arcGive.abi,
            eventName: params.eventName as any,
            args: params.args as any,
            fromBlock: r.from,
            toBlock: r.to,
          })
          .catch((e) => {
            console.warn(
              `[events] range ${r.from}..${r.to} failed:`,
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
