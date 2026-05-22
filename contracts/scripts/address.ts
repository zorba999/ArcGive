import { ethers } from "ethers";
import "dotenv/config";

const pk = process.env.PRIVATE_KEY;
if (!pk) {
  console.error("PRIVATE_KEY missing in .env");
  process.exit(1);
}
const w = new ethers.Wallet(pk);
console.log(w.address);
