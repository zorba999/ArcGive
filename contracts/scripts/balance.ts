import { ethers, network } from "hardhat";

async function main() {
  const [signer] = await ethers.getSigners();
  const bal = await ethers.provider.getBalance(signer.address);
  console.log("network :", network.name, `(chainId ${network.config.chainId ?? "?"})`);
  console.log("address :", signer.address);
  console.log("balance :", ethers.formatEther(bal), "USDC (18-dec native)");
  console.log("approx  :", "$" + Number(ethers.formatEther(bal)).toFixed(2));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
