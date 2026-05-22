import { ethers, network } from "hardhat";
import * as fs from "fs";
import * as path from "path";

async function main() {
  const dep = JSON.parse(
    fs.readFileSync(
      path.join(__dirname, "..", "deployments", `${network.name}.json`),
      "utf8"
    )
  );
  const c = await ethers.getContractAt("ArcGive", dep.address);
  const latest = await ethers.provider.getBlockNumber();
  console.log("latest block:", latest);
  console.log("contract     :", dep.address);

  for (const window of [1000, 5000, 10000, 20000, 50000, 100000]) {
    try {
      const from = latest - window;
      const events = await c.queryFilter(c.filters.DonationReceived(), from, latest);
      console.log(`✓ range ${window}: ${events.length} events`);
      for (const e of events.slice(0, 5)) {
        const args = (e as any).args;
        console.log(
          `   block ${e.blockNumber}  id=${args.id}  amt=${ethers.formatEther(args.amount)}  msg="${args.message}"`
        );
      }
    } catch (err: any) {
      console.log(`✗ range ${window}: ${(err?.shortMessage ?? err?.message ?? err).toString().slice(0, 140)}`);
    }
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
