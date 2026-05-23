import { expect } from "chai";
import { ethers } from "hardhat";
import type { ArcGiveComments } from "../typechain-types";

describe("ArcGiveComments", () => {
  async function deploy() {
    const F = await ethers.getContractFactory("ArcGiveComments");
    const c = (await F.deploy()) as unknown as ArcGiveComments;
    await c.waitForDeployment();
    const [, alice] = await ethers.getSigners();
    return { c, alice };
  }

  it("emits Posted with sender, body, and timestamp", async () => {
    const { c, alice } = await deploy();
    await expect(c.connect(alice).post(7n, "Good cause, I gave."))
      .to.emit(c, "Posted")
      .withArgs(7n, alice.address, "Good cause, I gave.", (t: bigint) => t > 0n);
  });

  it("rejects empty bodies", async () => {
    const { c } = await deploy();
    await expect(c.post(0n, "")).to.be.revertedWithCustomError(c, "EmptyBody");
  });

  it("rejects bodies above MAX_BODY", async () => {
    const { c } = await deploy();
    const big = "x".repeat(1025);
    await expect(c.post(0n, big)).to.be.revertedWithCustomError(c, "BodyTooLong");
  });
});
