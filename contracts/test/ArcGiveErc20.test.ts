import { expect } from "chai";
import { ethers } from "hardhat";
import { time } from "@nomicfoundation/hardhat-network-helpers";
import type { ArcGiveErc20, MockERC20 } from "../typechain-types";

const DEFAULT_FEE_BPS = 200n;
const BPS_DENOM = 10_000n;
const DAY = 24n * 60n * 60n;
const Mode = { KWYR: 0, AON: 1 } as const;

async function deploy() {
  const [owner, alice, bob, carol] = await ethers.getSigners();
  const ERC = await ethers.getContractFactory("MockERC20");
  const eurc = (await ERC.deploy("Euro Coin", "EURC", 6)) as unknown as MockERC20;
  await eurc.waitForDeployment();

  const F = await ethers.getContractFactory("ArcGiveErc20");
  const c = (await F.deploy(
    await eurc.getAddress(),
    "EURC",
    6,
    owner.address,
    DEFAULT_FEE_BPS
  )) as unknown as ArcGiveErc20;
  await c.waitForDeployment();

  // Mint test balances
  const one = 10n ** 6n; // 1 EURC
  for (const s of [alice, bob, carol]) {
    await eurc.mint(s.address, 1_000_000n * one);
    await eurc.connect(s).approve(await c.getAddress(), ethers.MaxUint256);
  }

  return { c, eurc, owner, alice, bob, carol, one };
}

async function deadline(daysFromNow: bigint = 7n) {
  return BigInt(await time.latest()) + daysFromNow * DAY;
}

describe("ArcGiveErc20", () => {
  it("creates campaigns, accepts donations, withdraws net (fee accrued in EURC)", async () => {
    const { c, eurc, alice, bob, one } = await deploy();
    await c.connect(alice).createCampaign(
      alice.address,
      "EURC campaign",
      "...",
      "",
      "humanitarian",
      100n * one,
      await deadline(),
      Mode.KWYR
    );

    const donation = 10n * one;
    await c.connect(bob).donate(0, donation, "for the cause");
    expect(await eurc.balanceOf(await c.getAddress())).to.equal(donation);

    const fee = (donation * DEFAULT_FEE_BPS) / BPS_DENOM;
    const net = donation - fee;
    const before = await eurc.balanceOf(alice.address);
    await c.connect(alice).withdraw(0);
    expect(await eurc.balanceOf(alice.address)).to.equal(before + net);
    expect(await c.accruedFees()).to.equal(fee);
  });

  it("AON refunds 100% in EURC when the goal is missed", async () => {
    const { c, eurc, alice, bob, one } = await deploy();
    const dl = await deadline(2n);
    await c.connect(alice).createCampaign(
      alice.address,
      "AON EURC",
      "",
      "",
      "",
      100n * one,
      dl,
      Mode.AON
    );
    await c.connect(bob).donate(0, 5n * one, "");
    await time.increaseTo(dl + 1n);
    const before = await eurc.balanceOf(bob.address);
    await c.connect(bob).refund(0);
    expect(await eurc.balanceOf(bob.address)).to.equal(before + 5n * one);

    await expect(c.connect(bob).refund(0)).to.be.revertedWithCustomError(
      c,
      "AlreadyRefunded"
    );
  });

  it("blocks donations without approval (or insufficient balance)", async () => {
    const [owner, dave] = await ethers.getSigners();
    const ERC = await ethers.getContractFactory("MockERC20");
    const eurc = (await ERC.deploy("EURC", "EURC", 6)) as unknown as MockERC20;
    await eurc.waitForDeployment();
    const F = await ethers.getContractFactory("ArcGiveErc20");
    const c = (await F.deploy(
      await eurc.getAddress(),
      "EURC",
      6,
      owner.address,
      DEFAULT_FEE_BPS
    )) as unknown as ArcGiveErc20;
    await c.waitForDeployment();
    await c.connect(owner).createCampaign(
      owner.address,
      "T",
      "",
      "",
      "",
      1n * 10n ** 6n,
      await deadline(),
      Mode.KWYR
    );

    // dave has 0 EURC and no approval — donate should revert in transferFrom
    await expect(
      c.connect(dave).donate(0, 1n * 10n ** 6n, "")
    ).to.be.reverted;
  });

  it("exposes token metadata for the frontend", async () => {
    const { c, eurc } = await deploy();
    expect(await c.token()).to.equal(await eurc.getAddress());
    expect(await c.tokenSymbol()).to.equal("EURC");
    expect(await c.tokenDecimals()).to.equal(6);
  });
});
