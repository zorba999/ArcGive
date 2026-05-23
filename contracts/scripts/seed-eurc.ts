import { ethers, network } from "hardhat";
import * as fs from "fs";
import * as path from "path";
import type { ArcGiveErc20 } from "../typechain-types";

const DAY = 24 * 60 * 60;

type Seed = {
  title: string;
  description: string;
  imageURI: string;
  category: string;
  goalEurc: string; // 6 decimals
  durationDays: number;
  mode: 0 | 1;
};

const SEEDS: Seed[] = [
  {
    title: "Lille bookbinding cooperative — winter heating",
    description:
      "A small workers' cooperative running a hand-bindery in Lille " +
      "needs help covering this winter's heating bills so the studio can " +
      "keep training apprentices through the cold months.",
    imageURI:
      "https://images.unsplash.com/photo-1456513080510-7bf3a84b82f8?auto=format&fit=crop&w=1200&q=80",
    category: "creators",
    goalEurc: "2400",
    durationDays: 35,
    mode: 1,
  },
  {
    title: "Refugee language school — Athens",
    description:
      "Volunteer-run Greek and English classes for refugee families in " +
      "central Athens. Funds cover rent, textbooks, and childcare during " +
      "evening sessions so parents can attend.",
    imageURI:
      "https://images.unsplash.com/photo-1497633762265-9d179a990aa6?auto=format&fit=crop&w=1200&q=80",
    category: "education",
    goalEurc: "6800",
    durationDays: 50,
    mode: 1,
  },
  {
    title: "Open data atlas of Mediterranean fisheries",
    description:
      "A volunteer research collective publishing an open, free atlas of " +
      "Mediterranean fishery catches by month, region, and species. " +
      "Funds pay for the dataset hosting and a single editor's stipend.",
    imageURI:
      "https://images.unsplash.com/photo-1500375592092-40eb2168fd21?auto=format&fit=crop&w=1200&q=80",
    category: "public-good",
    goalEurc: "5200",
    durationDays: 80,
    mode: 0,
  },
  {
    title: "Mobile dental van — Andalusia farmlands",
    description:
      "A mobile clinic offering free dental checks to seasonal agricultural " +
      "workers across rural Andalusia. Donations cover fuel, supplies, and " +
      "two dentists' day rates for one full season.",
    imageURI:
      "https://images.unsplash.com/photo-1606811971618-4486d14f3f99?auto=format&fit=crop&w=1200&q=80",
    category: "medical",
    goalEurc: "11000",
    durationDays: 45,
    mode: 1,
  },
];

async function main() {
  const [signer] = await ethers.getSigners();
  const deployFile = path.join(
    __dirname, "..", "deployments", `${network.name}.eurc.json`
  );
  if (!fs.existsSync(deployFile)) {
    throw new Error(`No EURC deployment at ${deployFile}. Run deploy-companions first.`);
  }
  const { address } = JSON.parse(fs.readFileSync(deployFile, "utf-8")) as { address: string };
  const c = (await ethers.getContractAt("ArcGiveErc20", address)) as unknown as ArcGiveErc20;

  console.log("seeding", SEEDS.length, "EURC campaigns into", address);
  for (const [i, s] of SEEDS.entries()) {
    const goal = BigInt(s.goalEurc) * 10n ** 6n; // EURC = 6 decimals
    const deadline = BigInt(Math.floor(Date.now() / 1000) + s.durationDays * DAY);
    const tx = await c.connect(signer).createCampaign(
      signer.address,
      s.title,
      s.description,
      s.imageURI,
      s.category,
      goal,
      deadline,
      s.mode
    );
    const rcpt = await tx.wait();
    console.log(`  [${i + 1}/${SEEDS.length}] "${s.title}"  block ${rcpt?.blockNumber}`);
  }
  console.log("done.");
}

main().catch((e) => { console.error(e); process.exit(1); });
