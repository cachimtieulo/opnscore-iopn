import { ethers } from "hardhat";
import * as fs from "fs";
import * as path from "path";

/** Seeds the lending pool with USDx liquidity so borrowers have funds to draw. */
async function main() {
  const file = path.join(__dirname, "..", "frontend", "src", "generated", "deployment.json");
  const { contracts: c } = JSON.parse(fs.readFileSync(file, "utf8"));
  const [signer] = await ethers.getSigners();

  const asset = await ethers.getContractAt("MockERC20", c.Asset);
  const pool = await ethers.getContractAt("ReputationLendingPool", c.ReputationLendingPool);

  const amount = ethers.parseUnits("500000", 18);
  await (await asset.mint(signer.address, amount)).wait();
  await (await asset.approve(c.ReputationLendingPool, amount)).wait();
  await (await pool.deposit(amount)).wait();

  const liq = await pool.availableLiquidity();
  console.log(`Pool seeded. Available liquidity: ${ethers.formatUnits(liq, 18)} USDx`);
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
