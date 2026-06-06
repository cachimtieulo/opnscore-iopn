import { expect } from "chai";
import { ethers } from "hardhat";
import { time } from "@nomicfoundation/hardhat-network-helpers";
import { HardhatEthersSigner } from "@nomicfoundation/hardhat-ethers/signers";

const E18 = (n: number | bigint) => ethers.parseUnits(n.toString(), 18);

describe("OPNScore — identity-native credit & DeFi layer", () => {
  let deployer: HardhatEthersSigner;
  let alice: HardhatEthersSigner; // prime borrower
  let bob: HardhatEthersSigner; // fresh human
  let lender: HardhatEthersSigner;
  let mallory: HardhatEthersSigner; // unverified

  let identity: any;
  let sbt: any;
  let asset: any;
  let collateral: any;
  let pool: any;
  let rateModel: any;
  let insurance: any;

  const didAlice = ethers.id("did:opn:alice");
  const didBob = ethers.id("did:opn:bob");

  beforeEach(async () => {
    [deployer, alice, bob, lender, mallory] = await ethers.getSigners();

    const Identity = await ethers.getContractFactory("MockIdentityRegistry");
    identity = await Identity.deploy();

    const SBT = await ethers.getContractFactory("ReputationSBT");
    sbt = await SBT.deploy(await identity.getAddress());

    const ERC20 = await ethers.getContractFactory("MockERC20");
    asset = await ERC20.deploy("USD Stable", "USDx", 18);
    collateral = await ERC20.deploy("OPN Token", "OPN", 18);

    const RateModel = await ethers.getContractFactory("InterestRateModel");
    // base 2%, slope1 +8%, slope2 +60%, kink 80%.
    rateModel = await RateModel.deploy(200, 800, 6000, E18(0.8));

    const Insurance = await ethers.getContractFactory("InsurancePool");
    insurance = await Insurance.deploy(await asset.getAddress(), await collateral.getAddress());

    const Pool = await ethers.getContractFactory("ReputationLendingPool");
    pool = await Pool.deploy(
      await asset.getAddress(),
      await collateral.getAddress(),
      await identity.getAddress(),
      await sbt.getAddress(),
      await rateModel.getAddress(),
      await insurance.getAddress()
    );

    await insurance.setLendingPool(await pool.getAddress());

    // Lending pool may report repay/default to the SBT.
    await sbt.setReporter(await pool.getAddress(), true);

    // 1 collateral = 1 asset for tests.
    await pool.setCollateralPrice(E18(1));

    // Fund lender and seed the pool.
    await asset.mint(lender.address, E18(1_000_000));
    await asset.connect(lender).approve(await pool.getAddress(), ethers.MaxUint256);
    await pool.connect(lender).deposit(E18(500_000));
  });

  describe("Identity", () => {
    it("verifies and revokes humans, enforcing one DID per address", async () => {
      await identity.verify(alice.address, didAlice);
      expect(await identity.isVerifiedHuman(alice.address)).to.equal(true);
      expect(await identity.didOf(alice.address)).to.equal(didAlice);

      await expect(identity.verify(bob.address, didAlice)).to.be.revertedWith("did already used");

      await identity.revoke(alice.address);
      expect(await identity.isVerifiedHuman(alice.address)).to.equal(false);
    });

    it("lets any wallet self-verify (public demo path)", async () => {
      expect(await identity.isVerifiedHuman(bob.address)).to.equal(false);
      await identity.connect(bob).selfVerify();
      expect(await identity.isVerifiedHuman(bob.address)).to.equal(true);
      expect(await identity.didOf(bob.address)).to.not.equal(ethers.ZeroHash);
    });
  });

  describe("Reputation SBT", () => {
    it("is soulbound and only mints for verified humans", async () => {
      await expect(sbt.mint(mallory.address)).to.be.revertedWith("identity not verified");

      await identity.verify(bob.address, didBob);
      await sbt.mint(bob.address);
      expect(await sbt.locked(1)).to.equal(true);

      await expect(sbt.mint(bob.address)).to.be.revertedWith("already minted");
    });

    it("awards humanity + age bonus and tiers up", async () => {
      await identity.verify(alice.address, didAlice);
      await sbt.mint(alice.address);

      // Right after mint: humanity bonus only -> tier 1.
      expect(await sbt.scoreOf(alice.address)).to.equal(200n);
      expect(await sbt.tierOf(alice.address)).to.equal(1);

      // Age the identity ~1 year -> age bonus = floor(365/30)*10 = 120 => 320 => tier 2.
      await time.increase(365 * 24 * 60 * 60);
      expect(await sbt.scoreOf(alice.address)).to.equal(320n);
      expect(await sbt.tierOf(alice.address)).to.equal(2);
    });
  });

  describe("Reputation lending", () => {
    beforeEach(async () => {
      await identity.verify(alice.address, didAlice);
      await sbt.mint(alice.address);
      await collateral.mint(alice.address, E18(100_000));
      await collateral.connect(alice).approve(await pool.getAddress(), ethers.MaxUint256);
      await asset.connect(alice).approve(await pool.getAddress(), ethers.MaxUint256);
    });

    it("blocks borrowing without verified identity", async () => {
      await expect(pool.connect(mallory).borrow(E18(100), 0)).to.be.revertedWith(
        "identity required"
      );
    });

    it("enforces tier-based max LTV (tier 1 = 50%)", async () => {
      // Tier 1, collateral 1000 -> max borrow 500.
      await expect(pool.connect(alice).borrow(E18(501), E18(1000))).to.be.revertedWith(
        "exceeds max LTV"
      );
      await expect(pool.connect(alice).borrow(E18(500), E18(1000))).to.not.be.reverted;
    });

    it("repays with interest, returns collateral, and boosts reputation", async () => {
      await pool.connect(alice).borrow(E18(500), E18(1000));

      // Accrue ~1 year of interest at the dynamic rate.
      await time.increase(365 * 24 * 60 * 60);
      const debt = await pool.debtOf(alice.address);
      expect(debt).to.be.greaterThan(E18(500));

      // Give Alice enough to cover interest.
      await asset.mint(alice.address, E18(1000));
      const balBefore = await collateral.balanceOf(alice.address);
      await pool.connect(alice).repay(ethers.MaxUint256);
      const balAfter = await collateral.balanceOf(alice.address);

      expect(balAfter - balBefore).to.equal(E18(1000)); // collateral returned
      const [repayments] = await sbt.statsOf(alice.address);
      expect(repayments).to.equal(1n);
    });

    it("allows undercollateralized borrowing for prime (tier 4) users", async () => {
      // Push Alice to tier 4 (score >= 800).
      // 200 humanity + 150 age cap + repays*40. Age >= 450d caps the age bonus.
      await time.increase(450 * 24 * 60 * 60);
      // Fund Alice so she can cover accruing interest across many repay cycles.
      await asset.mint(alice.address, E18(10_000));
      for (let i = 0; i < 12; i++) {
        await pool.connect(alice).borrow(E18(100), E18(1000));
        await pool.connect(alice).repay(ethers.MaxUint256);
      }
      expect(await sbt.tierOf(alice.address)).to.equal(4);

      // Tier 4 LTV = 120%: 1000 collateral -> borrow up to 1200 (undercollateralized).
      await expect(pool.connect(alice).borrow(E18(1200), E18(1000))).to.not.be.reverted;
    });

    it("records a permanent reputation penalty on default", async () => {
      await pool.connect(alice).borrow(E18(500), E18(1000));
      const scoreBefore = await sbt.scoreOf(alice.address);

      await pool.reportDefault(alice.address);

      const scoreAfter = await sbt.scoreOf(alice.address);
      expect(scoreAfter).to.be.lessThan(scoreBefore);
      const [, defaults] = await sbt.statsOf(alice.address);
      expect(defaults).to.equal(1n);
    });
  });

  describe("Dynamic interest rate", () => {
    it("rises with utilization (kinked model)", async () => {
      await identity.verify(alice.address, didAlice);
      await sbt.mint(alice.address);
      await collateral.mint(alice.address, E18(1_000_000));
      await collateral.connect(alice).approve(await pool.getAddress(), ethers.MaxUint256);

      const rateAtZero = await pool.borrowAprBps();
      expect(rateAtZero).to.equal(200n); // base 2% at 0% utilization

      // Borrow a large chunk to push utilization up.
      await pool.connect(alice).borrow(E18(200_000), E18(400_000));
      const rateAfter = await pool.borrowAprBps();
      expect(rateAfter).to.be.greaterThan(rateAtZero);
    });
  });

  describe("Partial repayment", () => {
    beforeEach(async () => {
      await identity.verify(alice.address, didAlice);
      await sbt.mint(alice.address);
      await collateral.mint(alice.address, E18(100_000));
      await collateral.connect(alice).approve(await pool.getAddress(), ethers.MaxUint256);
      await asset.connect(alice).approve(await pool.getAddress(), ethers.MaxUint256);
    });

    it("reduces principal without closing the loan or returning collateral", async () => {
      await pool.connect(alice).borrow(E18(500), E18(1000));
      await asset.mint(alice.address, E18(1000));

      const collBefore = await collateral.balanceOf(alice.address);
      await pool.connect(alice).repay(E18(200));
      const collAfter = await collateral.balanceOf(alice.address);

      // Loan still active, collateral not returned yet.
      expect(collAfter).to.equal(collBefore);
      const loan = await pool.loans(alice.address);
      expect(loan.active).to.equal(true);
      expect(loan.principal).to.be.lessThan(E18(500));

      // No reputation reward until fully closed.
      const [repayments] = await sbt.statsOf(alice.address);
      expect(repayments).to.equal(0n);
    });
  });

  describe("Insurance backstop", () => {
    it("accrues premiums from interest and absorbs default shortfall", async () => {
      await identity.verify(alice.address, didAlice);
      await sbt.mint(alice.address);
      await collateral.mint(alice.address, E18(100_000));
      await collateral.connect(alice).approve(await pool.getAddress(), ethers.MaxUint256);
      await asset.connect(alice).approve(await pool.getAddress(), ethers.MaxUint256);

      // Bob stakes into the insurance pool.
      await asset.mint(bob.address, E18(10_000));
      await asset.connect(bob).approve(await insurance.getAddress(), ethers.MaxUint256);
      await insurance.connect(bob).stake(E18(10_000));
      const insBalStart = await asset.balanceOf(await insurance.getAddress());
      expect(insBalStart).to.equal(E18(10_000));

      // Alice borrows, accrues interest, repays in full -> premium flows to insurance.
      await pool.connect(alice).borrow(E18(500), E18(1000));
      await time.increase(365 * 24 * 60 * 60);
      await asset.mint(alice.address, E18(1000));
      await pool.connect(alice).repay(ethers.MaxUint256);

      const insBalAfterPremium = await asset.balanceOf(await insurance.getAddress());
      expect(insBalAfterPremium).to.be.greaterThan(insBalStart); // earned premium

      // Now an undercollateralized loan defaults -> insurance covers shortfall.
      // Drop collateral price so seized value < principal.
      await pool.connect(alice).borrow(E18(400), E18(1000));
      await pool.setCollateralPrice(E18(0.1)); // collateral now worth 100 vs 400 principal
      await pool.reportDefault(alice.address);

      const insBalAfterDefault = await asset.balanceOf(await insurance.getAddress());
      // Insurance paid out to cover the shortfall, so its asset balance dropped.
      expect(insBalAfterDefault).to.be.lessThan(insBalAfterPremium);
    });
  });

  describe("Liquidation engine (health factor)", () => {
    beforeEach(async () => {
      await identity.verify(alice.address, didAlice);
      await sbt.mint(alice.address);
      await collateral.mint(alice.address, E18(100_000));
      await collateral.connect(alice).approve(await pool.getAddress(), ethers.MaxUint256);
      await asset.connect(alice).approve(await pool.getAddress(), ethers.MaxUint256);
    });

    it("stays healthy at origination and lets a third party liquidate when unhealthy", async () => {
      // Tier 1: maxLtv 50%, liq threshold 60%. Borrow 500 vs 1000 collateral.
      await pool.connect(alice).borrow(E18(500), E18(1000));
      expect(await pool.isLiquidatable(alice.address)).to.equal(false);
      expect(await pool.healthFactor(alice.address)).to.be.greaterThan(E18(1));

      // Collateral price drops -> position becomes unhealthy.
      // At price 0.7: collateralValue = 700, threshold 60% => 420 < 500 debt => HF < 1.
      await pool.setCollateralPrice(E18(0.7));
      expect(await pool.isLiquidatable(alice.address)).to.equal(true);

      // Bob (a liquidator) repays the debt and seizes the collateral.
      await asset.mint(bob.address, E18(1000));
      await asset.connect(bob).approve(await pool.getAddress(), ethers.MaxUint256);
      const bobCollBefore = await collateral.balanceOf(bob.address);

      await pool.connect(bob).liquidate(alice.address);

      const bobCollAfter = await collateral.balanceOf(bob.address);
      expect(bobCollAfter - bobCollBefore).to.equal(E18(1000)); // seized collateral

      // Loan closed and borrower took a reputation hit.
      const loan = await pool.loans(alice.address);
      expect(loan.active).to.equal(false);
      const [, defaults] = await sbt.statsOf(alice.address);
      expect(defaults).to.equal(1n);
    });

    it("reverts when trying to liquidate a healthy loan", async () => {
      await pool.connect(alice).borrow(E18(400), E18(1000));
      await asset.mint(bob.address, E18(1000));
      await asset.connect(bob).approve(await pool.getAddress(), ethers.MaxUint256);
      await expect(pool.connect(bob).liquidate(alice.address)).to.be.revertedWith("healthy");
    });
  });

  describe("NeoID adapter (real IOPn identity integration path)", () => {
    it("maps NeoID holders into IIdentityRegistry and drives reputation", async () => {
      // Deploy a NeoID stand-in + the production adapter.
      const NeoID = await ethers.getContractFactory("MockNeoID");
      const neoID = await NeoID.deploy();

      const Adapter = await ethers.getContractFactory("NeoIDRegistryAdapter");
      const adapter = await Adapter.deploy(await neoID.getAddress());

      // Reputation engine wired to the NeoID-backed adapter.
      const SBT2 = await ethers.getContractFactory("ReputationSBT");
      const sbt2 = await SBT2.deploy(await adapter.getAddress());

      // Before issuance: not a verified human.
      expect(await adapter.isVerifiedHuman(alice.address)).to.equal(false);
      await expect(sbt2.mint(alice.address)).to.be.revertedWith("identity not verified");

      // Issue a NeoID to Alice -> she becomes a verified human via the adapter.
      await neoID.issue(alice.address, 500);
      expect(await adapter.isVerifiedHuman(alice.address)).to.equal(true);
      expect(await adapter.didOf(alice.address)).to.not.equal(ethers.ZeroHash);
      expect(await adapter.neoReputationOf(alice.address)).to.equal(500n);

      // Reputation SBT now mints and scores on top of the real identity.
      await sbt2.mint(alice.address);
      expect(await sbt2.scoreOf(alice.address)).to.equal(200n);
      expect(await sbt2.tierOf(alice.address)).to.equal(1);
    });
  });

  describe("Sybil-resistant FairAirdrop SDK", () => {
    let airdrop: any;

    beforeEach(async () => {
      await identity.verify(alice.address, didAlice);
      await sbt.mint(alice.address);

      const Airdrop = await ethers.getContractFactory("FairAirdrop");
      airdrop = await Airdrop.deploy(
        await asset.getAddress(),
        E18(100),
        await identity.getAddress(),
        await sbt.getAddress()
      );
      await asset.mint(await airdrop.getAddress(), E18(100_000));
    });

    it("allocates by tier and blocks a second claim from the same DID", async () => {
      // Alice tier 1 -> 100 tokens.
      const before = await asset.balanceOf(alice.address);
      await airdrop.connect(alice).claim();
      const after = await asset.balanceOf(alice.address);
      expect(after - before).to.equal(E18(100));

      await expect(airdrop.connect(alice).claim()).to.be.revertedWithCustomError(
        airdrop,
        "IdentityAlreadyUsed"
      );
    });

    it("rejects unverified humans", async () => {
      await expect(airdrop.connect(mallory).claim()).to.be.revertedWithCustomError(
        airdrop,
        "NotVerifiedHuman"
      );
    });
  });
});
