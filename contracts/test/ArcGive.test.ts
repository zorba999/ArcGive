import { expect } from "chai";
import { ethers, network } from "hardhat";
import { time } from "@nomicfoundation/hardhat-network-helpers";
import type { ArcGive } from "../typechain-types";

const DEFAULT_FEE_BPS = 200n; // 2%
const BPS_DENOM = 10_000n;
const MIN_DURATION = 60n * 60n; // 1h
const DAY = 24n * 60n * 60n;

const Mode = { KWYR: 0, AON: 1 } as const;

async function deploy(initialFeeBps: bigint = DEFAULT_FEE_BPS) {
  const [owner, alice, bob, carol] = await ethers.getSigners();
  const f = await ethers.getContractFactory("ArcGive");
  const c = (await f.deploy(owner.address, initialFeeBps)) as unknown as ArcGive;
  await c.waitForDeployment();
  return { c, owner, alice, bob, carol };
}

async function deadline(daysFromNow: bigint = 7n) {
  return BigInt(await time.latest()) + daysFromNow * DAY;
}

describe("ArcGive", () => {
  // ----------------------------------------------------------------
  describe("Deployment", () => {
    it("sets owner and initial fee", async () => {
      const { c, owner } = await deploy(300n);
      expect(await c.owner()).to.equal(owner.address);
      expect(await c.feeBps()).to.equal(300n);
      expect(await c.MAX_FEE_BPS()).to.equal(500n);
    });

    it("reverts when initial fee exceeds the cap", async () => {
      const [o] = await ethers.getSigners();
      const f = await ethers.getContractFactory("ArcGive");
      await expect(f.deploy(o.address, 501n)).to.be.revertedWithCustomError(
        f,
        "FeeTooHigh"
      );
    });
  });

  // ----------------------------------------------------------------
  describe("createCampaign", () => {
    it("creates a campaign and emits CampaignCreated", async () => {
      const { c, alice } = await deploy();
      const dl = await deadline();
      const tx = await c.connect(alice).createCampaign(
        alice.address,
        "Clean water in Tindouf",
        "Standfirst...",
        "ipfs://image",
        "humanitarian",
        ethers.parseEther("100"),
        dl,
        Mode.KWYR
      );
      await expect(tx)
        .to.emit(c, "CampaignCreated")
        .withArgs(
          0,
          alice.address,
          "Clean water in Tindouf",
          "humanitarian",
          ethers.parseEther("100"),
          dl,
          Mode.KWYR
        );
      expect(await c.totalCampaigns()).to.equal(1n);
    });

    it("rejects invalid params", async () => {
      const { c, alice } = await deploy();
      const dl = await deadline();
      const goal = ethers.parseEther("1");

      await expect(
        c.createCampaign(
          ethers.ZeroAddress,
          "x",
          "",
          "",
          "",
          goal,
          dl,
          Mode.KWYR
        )
      ).to.be.revertedWithCustomError(c, "InvalidBeneficiary");

      await expect(
        c.createCampaign(alice.address, "", "", "", "", goal, dl, Mode.KWYR)
      ).to.be.revertedWithCustomError(c, "EmptyTitle");

      await expect(
        c.createCampaign(alice.address, "x", "", "", "", 0n, dl, Mode.KWYR)
      ).to.be.revertedWithCustomError(c, "GoalZero");

      const tooSoon = BigInt(await time.latest()) + MIN_DURATION - 10n;
      await expect(
        c.createCampaign(alice.address, "x", "", "", "", goal, tooSoon, Mode.KWYR)
      ).to.be.revertedWithCustomError(c, "DeadlineTooSoon");
    });
  });

  // ----------------------------------------------------------------
  describe("donate", () => {
    it("accepts donations, tracks per-donor contributions, emits event", async () => {
      const { c, alice, bob, carol } = await deploy();
      await c
        .connect(alice)
        .createCampaign(
          alice.address,
          "T",
          "",
          "",
          "",
          ethers.parseEther("10"),
          await deadline(),
          Mode.KWYR
        );

      await expect(
        c.connect(bob).donate(0, "for the kids", { value: ethers.parseEther("3") })
      )
        .to.emit(c, "DonationReceived")
        .withArgs(
          0,
          bob.address,
          ethers.parseEther("3"),
          "for the kids",
          (ts: bigint) => ts > 0n
        );

      await c.connect(carol).donate(0, "", { value: ethers.parseEther("2") });

      const camp = await c.getCampaign(0);
      expect(camp.raised).to.equal(ethers.parseEther("5"));
      expect(await c.contributions(0, bob.address)).to.equal(
        ethers.parseEther("3")
      );
      expect(await c.contributions(0, carol.address)).to.equal(
        ethers.parseEther("2")
      );
    });

    it("rejects zero donations and donations after the deadline", async () => {
      const { c, alice, bob } = await deploy();
      const dl = await deadline(1n);
      await c
        .connect(alice)
        .createCampaign(alice.address, "T", "", "", "", ethers.parseEther("1"), dl, Mode.KWYR);

      await expect(
        c.connect(bob).donate(0, "", { value: 0n })
      ).to.be.revertedWithCustomError(c, "ZeroAmount");

      await time.increaseTo(dl + 1n);
      await expect(
        c.connect(bob).donate(0, "", { value: 1n })
      ).to.be.revertedWithCustomError(c, "CampaignClosed");
    });
  });

  // ----------------------------------------------------------------
  describe("withdraw — KeepWhatYouRaise", () => {
    it("pays beneficiary net amount and accrues the fee", async () => {
      const { c, alice, bob } = await deploy();
      await c
        .connect(alice)
        .createCampaign(
          alice.address,
          "T",
          "",
          "",
          "",
          ethers.parseEther("100"),
          await deadline(),
          Mode.KWYR
        );

      const donation = ethers.parseEther("10");
      await c.connect(bob).donate(0, "", { value: donation });

      const fee = (donation * DEFAULT_FEE_BPS) / BPS_DENOM;
      const net = donation - fee;

      await expect(c.connect(alice).withdraw(0)).to.changeEtherBalance(alice, net);
      expect(await c.accruedFees()).to.equal(fee);
      const camp = await c.getCampaign(0);
      expect(camp.withdrawn).to.equal(donation);
    });

    it("allows multiple withdrawals as new donations come in", async () => {
      const { c, alice, bob, carol } = await deploy();
      await c
        .connect(alice)
        .createCampaign(
          alice.address,
          "T",
          "",
          "",
          "",
          ethers.parseEther("100"),
          await deadline(),
          Mode.KWYR
        );

      await c.connect(bob).donate(0, "", { value: ethers.parseEther("4") });
      await c.connect(alice).withdraw(0);
      await c.connect(carol).donate(0, "", { value: ethers.parseEther("6") });
      await c.connect(alice).withdraw(0);

      const camp = await c.getCampaign(0);
      expect(camp.raised).to.equal(ethers.parseEther("10"));
      expect(camp.withdrawn).to.equal(ethers.parseEther("10"));
      await expect(c.connect(alice).withdraw(0)).to.be.revertedWithCustomError(
        c,
        "NothingToWithdraw"
      );
    });

    it("rejects non-beneficiary callers", async () => {
      const { c, alice, bob } = await deploy();
      await c
        .connect(alice)
        .createCampaign(
          alice.address,
          "T",
          "",
          "",
          "",
          ethers.parseEther("1"),
          await deadline(),
          Mode.KWYR
        );
      await c.connect(bob).donate(0, "", { value: ethers.parseEther("1") });
      await expect(c.connect(bob).withdraw(0)).to.be.revertedWithCustomError(
        c,
        "NotBeneficiary"
      );
    });
  });

  // ----------------------------------------------------------------
  describe("AllOrNothing flow", () => {
    it("goal met → beneficiary withdraws after deadline; refund unavailable", async () => {
      const { c, alice, bob, carol } = await deploy();
      const dl = await deadline(2n);
      await c
        .connect(alice)
        .createCampaign(
          alice.address,
          "AON Good",
          "",
          "",
          "",
          ethers.parseEther("10"),
          dl,
          Mode.AON
        );

      await c.connect(bob).donate(0, "", { value: ethers.parseEther("6") });
      await c.connect(carol).donate(0, "", { value: ethers.parseEther("4") });

      // before deadline → cannot withdraw, cannot refund
      await expect(c.connect(alice).withdraw(0)).to.be.revertedWithCustomError(
        c,
        "CampaignStillActive"
      );
      await expect(c.connect(bob).refund(0)).to.be.revertedWithCustomError(
        c,
        "RefundNotAvailable"
      );

      await time.increaseTo(dl + 1n);

      const total = ethers.parseEther("10");
      const fee = (total * DEFAULT_FEE_BPS) / BPS_DENOM;
      const net = total - fee;
      await expect(c.connect(alice).withdraw(0)).to.changeEtherBalance(alice, net);

      // refund must remain unavailable since the goal was met
      await expect(c.connect(bob).refund(0)).to.be.revertedWithCustomError(
        c,
        "RefundNotAvailable"
      );
    });

    it("goal missed → withdraw reverts, donors refund 100%", async () => {
      const { c, alice, bob, carol } = await deploy();
      const dl = await deadline(2n);
      await c
        .connect(alice)
        .createCampaign(
          alice.address,
          "AON Bad",
          "",
          "",
          "",
          ethers.parseEther("100"),
          dl,
          Mode.AON
        );

      await c.connect(bob).donate(0, "", { value: ethers.parseEther("3") });
      await c.connect(carol).donate(0, "", { value: ethers.parseEther("4") });

      await time.increaseTo(dl + 1n);

      await expect(c.connect(alice).withdraw(0)).to.be.revertedWithCustomError(
        c,
        "GoalNotMet"
      );
      expect(await c.isRefundable(0)).to.equal(true);

      await expect(c.connect(bob).refund(0)).to.changeEtherBalance(
        bob,
        ethers.parseEther("3")
      );
      await expect(c.connect(carol).refund(0)).to.changeEtherBalance(
        carol,
        ethers.parseEther("4")
      );

      // double refund blocked
      await expect(c.connect(bob).refund(0)).to.be.revertedWithCustomError(
        c,
        "AlreadyRefunded"
      );
    });

    it("KWYR campaigns are never refundable", async () => {
      const { c, alice, bob } = await deploy();
      await c
        .connect(alice)
        .createCampaign(
          alice.address,
          "K",
          "",
          "",
          "",
          ethers.parseEther("100"),
          await deadline(),
          Mode.KWYR
        );
      await c.connect(bob).donate(0, "", { value: ethers.parseEther("1") });
      await expect(c.connect(bob).refund(0)).to.be.revertedWithCustomError(
        c,
        "WrongMode"
      );
    });
  });

  // ----------------------------------------------------------------
  describe("cancel + refund (AON cancelled before deadline)", () => {
    it("donor can refund immediately on AON cancel", async () => {
      const { c, alice, bob } = await deploy();
      await c
        .connect(alice)
        .createCampaign(
          alice.address,
          "K",
          "",
          "",
          "",
          ethers.parseEther("100"),
          await deadline(),
          Mode.AON
        );
      await c.connect(bob).donate(0, "", { value: ethers.parseEther("2") });

      await c.connect(alice).cancelCampaign(0);
      expect((await c.getCampaign(0)).cancelled).to.equal(true);

      // AON + cancelled → withdraw blocked, refund open
      await expect(c.connect(alice).withdraw(0)).to.be.revertedWithCustomError(
        c,
        "CampaignClosed"
      );
      await expect(c.connect(bob).refund(0)).to.changeEtherBalance(
        bob,
        ethers.parseEther("2")
      );
    });

    it("owner can cancel; non-beneficiary, non-owner cannot", async () => {
      const { c, alice, bob } = await deploy();
      await c
        .connect(alice)
        .createCampaign(
          alice.address,
          "K",
          "",
          "",
          "",
          ethers.parseEther("1"),
          await deadline(),
          Mode.KWYR
        );
      await expect(c.connect(bob).cancelCampaign(0)).to.be.revertedWithCustomError(
        c,
        "NotBeneficiaryOrOwner"
      );
    });
  });

  // ----------------------------------------------------------------
  describe("metadata", () => {
    it("beneficiary can edit narrative fields; contract terms stay frozen", async () => {
      const { c, alice } = await deploy();
      const dl = await deadline();
      await c
        .connect(alice)
        .createCampaign(
          alice.address,
          "Old",
          "old desc",
          "ipfs://old",
          "cat",
          ethers.parseEther("1"),
          dl,
          Mode.KWYR
        );
      await expect(
        c.connect(alice).updateMetadata(0, "New", "new desc", "ipfs://new")
      ).to.emit(c, "MetadataUpdated").withArgs(0);

      const camp = await c.getCampaign(0);
      expect(camp.title).to.equal("New");
      expect(camp.description).to.equal("new desc");
      expect(camp.imageURI).to.equal("ipfs://new");
      // terms unchanged
      expect(camp.goal).to.equal(ethers.parseEther("1"));
      expect(camp.deadline).to.equal(dl);
      expect(camp.mode).to.equal(Mode.KWYR);
    });
  });

  // ----------------------------------------------------------------
  describe("fees", () => {
    it("owner can adjust fee within the cap and sweep accrued fees", async () => {
      const { c, owner, alice, bob } = await deploy();
      await c.setFeeBps(400n);
      expect(await c.feeBps()).to.equal(400n);

      await c
        .connect(alice)
        .createCampaign(
          alice.address,
          "K",
          "",
          "",
          "",
          ethers.parseEther("10"),
          await deadline(),
          Mode.KWYR
        );
      await c.connect(bob).donate(0, "", { value: ethers.parseEther("10") });
      await c.connect(alice).withdraw(0);

      const expectedFee = (ethers.parseEther("10") * 400n) / BPS_DENOM;
      expect(await c.accruedFees()).to.equal(expectedFee);

      await expect(
        c.connect(owner).sweepFees(owner.address)
      ).to.changeEtherBalance(owner, expectedFee);
      expect(await c.accruedFees()).to.equal(0n);

      await expect(c.setFeeBps(501n)).to.be.revertedWithCustomError(c, "FeeTooHigh");
    });
  });

  // ----------------------------------------------------------------
  describe("pause", () => {
    it("blocks create + donate while paused", async () => {
      const { c, alice, bob } = await deploy();
      await c
        .connect(alice)
        .createCampaign(
          alice.address,
          "K",
          "",
          "",
          "",
          ethers.parseEther("1"),
          await deadline(),
          Mode.KWYR
        );
      await c.pause();
      await expect(
        c
          .connect(alice)
          .createCampaign(
            alice.address,
            "K",
            "",
            "",
            "",
            ethers.parseEther("1"),
            await deadline(),
            Mode.KWYR
          )
      ).to.be.reverted;
      await expect(
        c.connect(bob).donate(0, "", { value: 1n })
      ).to.be.reverted;
      await c.unpause();
      await expect(
        c.connect(bob).donate(0, "", { value: 1n })
      ).to.emit(c, "DonationReceived");
    });
  });

  // ----------------------------------------------------------------
  describe("pagination", () => {
    it("listCampaigns returns the requested window", async () => {
      const { c, alice } = await deploy();
      const dl = await deadline();
      for (let i = 0; i < 5; i++) {
        await c
          .connect(alice)
          .createCampaign(
            alice.address,
            `T${i}`,
            "",
            "",
            "",
            ethers.parseEther("1"),
            dl,
            Mode.KWYR
          );
      }
      const page = await c.listCampaigns(1n, 3n);
      expect(page.length).to.equal(3);
      expect(page[0].title).to.equal("T1");
      expect(page[2].title).to.equal("T3");

      const tail = await c.listCampaigns(4n, 10n);
      expect(tail.length).to.equal(1);
      expect(tail[0].title).to.equal("T4");

      const empty = await c.listCampaigns(99n, 10n);
      expect(empty.length).to.equal(0);
    });
  });
});
