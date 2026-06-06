import { ethers } from "hardhat";
import * as fs from "fs";
import * as path from "path";

/**
 * End-to-end exercise of every feature against the live testnet deployment,
 * using the configured wallet (the .env PRIVATE_KEY). Read-only on funds beyond
 * minting mock test tokens; demonstrates the full user journey.
 */
const E = (n: string) => ethers.parseUnits(n, 18);
const fmt = (v: bigint) => ethers.formatUnits(v, 18);

async function main() {
  const file = path.join(__dirname, "..", "frontend", "src", "generated", "deployment.json");
  const { contracts: c } = JSON.parse(fs.readFileSync(file, "utf8"));
  const [me] = await ethers.getSigners();
  console.log("Actor:", me.address, "\n");

  const identity = await ethers.getContractAt("MockIdentityRegistry", c.MockIdentityRegistry);
  const sbt = await ethers.getContractAt("ReputationSBT", c.ReputationSBT);
  const asset = await ethers.getContractAt("MockERC20", c.Asset);
  const collateral = await ethers.getContractAt("MockERC20", c.Collateral);
  const pool = await ethers.getContractAt("ReputationLendingPool", c.ReputationLendingPool);
  const insurance = await ethers.getContractAt("InsurancePool", c.InsurancePool);
  const airdrop = await ethers.getContractAt("FairAirdrop", c.FairAirdrop);

  const step = async (label: string, p: Promise<any>) => {
    const tx = await p;
    await tx.wait();
    console.log(`✓ ${label}  (tx ${tx.hash.slice(0, 12)}…)`);
  };

  // 1. Identity
  if (!(await identity.isVerifiedHuman(me.address))) {
    const did = ethers.id(`did:opn:${me.address}`);
    await step("verify identity", identity.verify(me.address, did));
  } else {
    console.log("✓ identity already verified");
  }

  // 2. Reputation SBT
  const [, , minted] = await sbt.statsOf(me.address);
  if (!minted) {
    await step("mint reputation SBT", sbt.mint(me.address));
  } else {
    console.log("✓ SBT already minted");
  }
  console.log(`  score=${await sbt.scoreOf(me.address)} tier=${await sbt.tierOf(me.address)}\n`);

  // 3. Tokens + approvals
  await step("faucet collateral (100k OPN)", collateral.mint(me.address, E("100000")));
  await step("faucet asset (5k USDx for interest)", asset.mint(me.address, E("5000")));
  await step("approve collateral", collateral.approve(c.ReputationLendingPool, ethers.MaxUint256));
  await step("approve asset (pool)", asset.approve(c.ReputationLendingPool, ethers.MaxUint256));
  console.log();

  // 4. Borrow (tier 1 => 50% LTV, 1000 collateral -> up to 500)
  console.log(`  borrow APR now: ${Number(await pool.borrowAprBps()) / 100}%`);
  await step("borrow 300 USDx vs 1000 OPN", pool.borrow(E("300"), E("1000")));
  console.log(`  debt: ${fmt(await pool.debtOf(me.address))} USDx`);

  // 5. Partial repay
  await step("partial repay 100 USDx", pool.repay(E("100")));
  const loan = await pool.loans(me.address);
  console.log(`  remaining principal: ${fmt(loan.principal)} USDx (active=${loan.active})`);

  // 6. Full repay (closes loan, returns collateral, +reputation)
  await step("full repay (max)", pool.repay(ethers.MaxUint256));
  const [reps] = await sbt.statsOf(me.address);
  console.log(`  repayments recorded: ${reps}, new score=${await sbt.scoreOf(me.address)}\n`);

  // 7. Insurance staking
  await step("approve asset (insurance)", asset.approve(c.InsurancePool, ethers.MaxUint256));
  await step("stake 1000 USDx to insurance", insurance.stake(E("1000")));
  console.log(`  insurance TVL: ${fmt(await insurance.totalAssets())} USDx, my shares: ${fmt(await insurance.shares(me.address))}\n`);

  // 8. Fair airdrop (tier-scaled, once per identity)
  const claimed = await airdrop.claimed(me.address);
  if (!claimed && Number(await sbt.tierOf(me.address)) >= 1) {
    const before = await asset.balanceOf(me.address);
    await step("claim fair airdrop", airdrop.claim());
    const after = await asset.balanceOf(me.address);
    console.log(`  airdrop received: ${fmt(after - before)} USDx`);
  } else {
    console.log(`✓ airdrop already claimed or tier too low`);
  }

  console.log("\nAll features exercised successfully on OPN Testnet.");
}

main().catch((e) => {
  console.error("DEMO_FAILED:", e.message);
  process.exitCode = 1;
});
