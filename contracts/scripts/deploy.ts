import { ethers, network } from "hardhat";
import * as fs from "fs";
import * as path from "path";

async function main() {
  const [deployer] = await ethers.getSigners();
  const initialFeeBps = BigInt(process.env.DEFAULT_FEE_BPS ?? "200");
  const owner = process.env.OWNER_ADDRESS?.trim() || deployer.address;

  const bal = await ethers.provider.getBalance(deployer.address);
  console.log("───────────────────────────────────────────────────────────");
  console.log("Deploying ArcGive");
  console.log("  network        :", network.name, `(chainId ${network.config.chainId ?? "?"})`);
  console.log("  deployer       :", deployer.address);
  console.log("  balance        :", ethers.formatEther(bal), "(native USDC, 18 dec)");
  console.log("  initial owner  :", owner);
  console.log("  initial feeBps :", initialFeeBps.toString());
  console.log("───────────────────────────────────────────────────────────");

  if (bal === 0n && network.name !== "hardhat") {
    throw new Error(
      "Deployer has zero balance. Fund the address at https://faucet.circle.com (select Arc Testnet)."
    );
  }

  const Factory = await ethers.getContractFactory("ArcGive");
  const c = await Factory.deploy(owner, initialFeeBps);
  const tx = c.deploymentTransaction();
  console.log("deploy tx       :", tx?.hash);
  await c.waitForDeployment();
  const address = await c.getAddress();
  console.log("ArcGive at      :", address);

  // Write deployment artifact for the frontend
  const root = path.resolve(__dirname, "..", "..");
  const deploymentsDir = path.join(__dirname, "..", "deployments");
  if (!fs.existsSync(deploymentsDir)) fs.mkdirSync(deploymentsDir, { recursive: true });

  const record = {
    contract: "ArcGive",
    network: network.name,
    chainId: Number(network.config.chainId ?? 0),
    address,
    owner,
    feeBps: Number(initialFeeBps),
    deployer: deployer.address,
    txHash: tx?.hash ?? null,
    deployedAt: new Date().toISOString(),
  };

  fs.writeFileSync(
    path.join(deploymentsDir, `${network.name}.json`),
    JSON.stringify(record, null, 2)
  );

  // Mirror to the frontend so the UI picks up the address automatically.
  const frontendDir = path.join(root, "frontend", "lib");
  if (fs.existsSync(frontendDir)) {
    fs.writeFileSync(
      path.join(frontendDir, "deployment.json"),
      JSON.stringify(record, null, 2)
    );
    console.log("wrote           : frontend/lib/deployment.json");
  }

  console.log("───────────────────────────────────────────────────────────");
  console.log("Explorer        : https://testnet.arcscan.app/address/" + address);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
