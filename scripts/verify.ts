import { run, ethers } from "hardhat";
import { parseUnits } from "ethers";
import * as fs from "fs";
import * as path from "path";

/**
 * Verifies every deployed contract on OPN's Blockscout explorer, reading
 * addresses from frontend/src/generated/deployment.json and supplying the
 * exact constructor arguments used at deploy time.
 */
async function verifyOne(name: string, address: string, args: any[]) {
  try {
    console.log(`\n→ Verifying ${name} @ ${address}`);
    await run("verify:verify", { address, constructorArguments: args });
    console.log(`✓ ${name} verified`);
  } catch (e: any) {
    const msg = (e?.message || "").toLowerCase();
    if (msg.includes("already verified")) {
      console.log(`✓ ${name} already verified`);
    } else {
      console.log(`✗ ${name} failed: ${e?.message?.split("\n")[0]}`);
    }
  }
}

async function main() {
  const file = path.join(__dirname, "..", "frontend", "src", "generated", "deployment.json");
  const { contracts: c } = JSON.parse(fs.readFileSync(file, "utf8"));

  // Constructor args must match scripts/deploy.ts exactly.
  await verifyOne("MockIdentityRegistry", c.MockIdentityRegistry, []);
  await verifyOne("ReputationSBT", c.ReputationSBT, [c.MockIdentityRegistry]);
  await verifyOne("MockERC20 (Asset)", c.Asset, ["USD Stable", "USDx", 18]);
  await verifyOne("MockERC20 (Collateral)", c.Collateral, ["OPN Token", "OPN", 18]);
  await verifyOne("InterestRateModel", c.InterestRateModel, [
    200,
    800,
    6000,
    parseUnits("0.8", 18),
  ]);
  await verifyOne("InsurancePool", c.InsurancePool, [c.Asset, c.Collateral]);
  await verifyOne("ReputationLendingPool", c.ReputationLendingPool, [
    c.Asset,
    c.Collateral,
    c.MockIdentityRegistry,
    c.ReputationSBT,
    c.InterestRateModel,
    c.InsurancePool,
  ]);
  await verifyOne("FairAirdrop", c.FairAirdrop, [
    c.Asset,
    parseUnits("100", 18),
    c.MockIdentityRegistry,
    c.ReputationSBT,
  ]);

  console.log("\nDone. View at https://testnet.iopn.tech/address/<address>");
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
