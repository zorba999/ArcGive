import { ethers, network } from "hardhat";
import * as fs from "fs";
import * as path from "path";

const EURC_TESTNET = "0x89B50855Aa3bE2F677cD6303Cec089B5F319D72a";

async function main() {
  const [deployer] = await ethers.getSigners();
  const initialFeeBps = BigInt(process.env.DEFAULT_FEE_BPS ?? "200");
  const owner = process.env.OWNER_ADDRESS?.trim() || deployer.address;

  const bal = await ethers.provider.getBalance(deployer.address);
  console.log("───────────────────────────────────────────────────────────");
  console.log("Deploying ArcGiveComments + ArcGiveErc20 (EURC)");
  console.log("  network   :", network.name, `(chainId ${network.config.chainId ?? "?"})`);
  console.log("  deployer  :", deployer.address);
  console.log("  balance   :", ethers.formatEther(bal), "USDC native");
  console.log("───────────────────────────────────────────────────────────");

  // 1) Comments
  const CommentsF = await ethers.getContractFactory("ArcGiveComments");
  const comments = await CommentsF.deploy();
  await comments.waitForDeployment();
  const commentsAddr = await comments.getAddress();
  console.log("ArcGiveComments :", commentsAddr);

  // 2) ArcGiveErc20 (EURC)
  const Erc20F = await ethers.getContractFactory("ArcGiveErc20");
  const erc20 = await Erc20F.deploy(EURC_TESTNET, "EURC", 6, owner, initialFeeBps);
  await erc20.waitForDeployment();
  const erc20Addr = await erc20.getAddress();
  console.log("ArcGiveErc20    :", erc20Addr, "(EURC)");

  // Write deployment artifacts
  const deploymentsDir = path.join(__dirname, "..", "deployments");
  if (!fs.existsSync(deploymentsDir)) fs.mkdirSync(deploymentsDir, { recursive: true });

  const commentsRecord = {
    contract: "ArcGiveComments",
    network: network.name,
    chainId: Number(network.config.chainId ?? 0),
    address: commentsAddr,
    deployer: deployer.address,
    deployedAt: new Date().toISOString(),
  };
  const erc20Record = {
    contract: "ArcGiveErc20",
    network: network.name,
    chainId: Number(network.config.chainId ?? 0),
    address: erc20Addr,
    token: EURC_TESTNET,
    tokenSymbol: "EURC",
    tokenDecimals: 6,
    owner,
    feeBps: Number(initialFeeBps),
    deployer: deployer.address,
    deployedAt: new Date().toISOString(),
  };

  fs.writeFileSync(
    path.join(deploymentsDir, `${network.name}.comments.json`),
    JSON.stringify(commentsRecord, null, 2)
  );
  fs.writeFileSync(
    path.join(deploymentsDir, `${network.name}.eurc.json`),
    JSON.stringify(erc20Record, null, 2)
  );

  // Mirror to frontend
  const root = path.resolve(__dirname, "..", "..");
  const frontendDir = path.join(root, "frontend", "lib");
  if (fs.existsSync(frontendDir)) {
    fs.writeFileSync(
      path.join(frontendDir, "comments-deployment.json"),
      JSON.stringify(commentsRecord, null, 2)
    );
    fs.writeFileSync(
      path.join(frontendDir, "eurc-deployment.json"),
      JSON.stringify(erc20Record, null, 2)
    );
    console.log("wrote     : frontend/lib/comments-deployment.json");
    console.log("wrote     : frontend/lib/eurc-deployment.json");
  }

  console.log("───────────────────────────────────────────────────────────");
  console.log("Explorer  : https://testnet.arcscan.app/address/" + commentsAddr);
  console.log("          : https://testnet.arcscan.app/address/" + erc20Addr);
}

main().catch((e) => { console.error(e); process.exit(1); });
