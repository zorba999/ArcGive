import { ethers, network } from "hardhat";
import * as fs from "fs";
import * as path from "path";
import type { ArcGive } from "../typechain-types";

const DAY = 24 * 60 * 60;

type Seed = {
  title: string;
  description: string;
  imageURI: string;
  category: string;
  goalUsdc: string;
  durationDays: number;
  mode: 0 | 1; // 0 KWYR, 1 AON
};

const SEEDS: Seed[] = [
  {
    title: "Clean water for the Sahel",
    description:
      "Drilling and maintenance of three boreholes for villages cut off " +
      "during the dry season. Each well serves ~600 people.",
    imageURI:
      "https://images.unsplash.com/photo-1541544741938-0af808871cc0?auto=format&fit=crop&w=1200&q=80",
    category: "humanitarian",
    goalUsdc: "12000",
    durationDays: 45,
    mode: 1,
  },
  {
    title: "Open-source heart imaging toolkit",
    description:
      "A free, auditable software suite that lets community clinics " +
      "interpret echocardiograms without proprietary licenses.",
    imageURI:
      "https://images.unsplash.com/photo-1576091160550-2173dba999ef?auto=format&fit=crop&w=1200&q=80",
    category: "medical",
    goalUsdc: "8500",
    durationDays: 60,
    mode: 1,
  },
  {
    title: "Lighthouse public-radio archive",
    description:
      "Digitising 30 years of municipal radio recordings before the master " +
      "tapes deteriorate beyond recovery.",
    imageURI:
      "https://images.unsplash.com/photo-1485579149621-3123dd979885?auto=format&fit=crop&w=1200&q=80",
    category: "public-good",
    goalUsdc: "3200",
    durationDays: 90,
    mode: 0,
  },
  {
    title: "Field notebooks for the Atlas honeybee study",
    description:
      "Paper, pencils, and weatherproof folders for two graduate students " +
      "documenting native pollinator populations in the High Atlas.",
    imageURI:
      "https://images.unsplash.com/photo-1473973266408-ed4e27abdd47?auto=format&fit=crop&w=1200&q=80",
    category: "education",
    goalUsdc: "1500",
    durationDays: 30,
    mode: 0,
  },
  {
    title: "Letterpress residency for emerging poets",
    description:
      "A two-week residency in a working letterpress shop. Three poets, " +
      "one limited print run, all proceeds to the next cohort.",
    imageURI:
      "https://images.unsplash.com/photo-1535905557558-afc4877a26fc?auto=format&fit=crop&w=1200&q=80",
    category: "creators",
    goalUsdc: "5000",
    durationDays: 75,
    mode: 1,
  },
  {
    title: "Wildfire response: Chefchaouen ridge",
    description:
      "Emergency funds for the volunteer brigade responding to brush fires " +
      "on the Rif's southern ridge — fuel, water, gloves, two-way radios.",
    imageURI:
      "https://images.unsplash.com/photo-1574870111867-089730e5a72b?auto=format&fit=crop&w=1200&q=80",
    category: "emergency",
    goalUsdc: "2400",
    durationDays: 21,
    mode: 0,
  },
  {
    title: "Free dyslexia screening for rural schools",
    description:
      "A mobile screening van visiting twelve schools, providing free " +
      "diagnostics and a follow-up tutoring referral for every child flagged.",
    imageURI:
      "https://images.unsplash.com/photo-1503676260728-1c00da094a0b?auto=format&fit=crop&w=1200&q=80",
    category: "education",
    goalUsdc: "9000",
    durationDays: 50,
    mode: 1,
  },
  {
    title: "Onchain typography journal — issue 03",
    description:
      "A printed, hand-bound issue exploring stablecoin-native financial " +
      "documents. Editorial, technical, and a little obsessive.",
    imageURI:
      "https://images.unsplash.com/photo-1519682337058-a94d519337bc?auto=format&fit=crop&w=1200&q=80",
    category: "creators",
    goalUsdc: "4200",
    durationDays: 40,
    mode: 0,
  },
];

async function main() {
  const [signer] = await ethers.getSigners();
  const deployFile = path.join(__dirname, "..", "deployments", `${network.name}.json`);
  if (!fs.existsSync(deployFile)) {
    throw new Error(
      `No deployment found at ${deployFile}. Run \`npm run deploy:arc-testnet\` first.`
    );
  }
  const { address } = JSON.parse(fs.readFileSync(deployFile, "utf-8")) as {
    address: string;
  };
  const c = (await ethers.getContractAt("ArcGive", address)) as unknown as ArcGive;

  console.log("seeding", SEEDS.length, "campaigns into", address);
  for (const [i, s] of SEEDS.entries()) {
    const goal = ethers.parseEther(s.goalUsdc); // USDC native = 18 dec
    const deadline = Math.floor(Date.now() / 1000) + s.durationDays * DAY;
    const tx = await c
      .connect(signer)
      .createCampaign(
        signer.address,
        s.title,
        s.description,
        s.imageURI,
        s.category,
        goal,
        BigInt(deadline),
        s.mode
      );
    const rcpt = await tx.wait();
    console.log(`  [${i + 1}/${SEEDS.length}] "${s.title}"  block ${rcpt?.blockNumber}`);
  }
  console.log("done.");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
