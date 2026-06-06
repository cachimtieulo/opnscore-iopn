import { ethers } from "hardhat";
import * as fs from "fs";
import * as path from "path";

/** Mints mock asset into the FairAirdrop contract so claims can pay out. */
async function main() {
  const file = path.join(__dirname, "..", "frontend", "src", "generated", "deployment.json");
  const { contracts: c } = JSON.parse(fs.readFileSync(file, "utf8"));

  const asset = await ethers.getContractAt("MockERC20", c.Asset);
  const tx = await asset.mint(c.FairAirdrop, ethers.parseUnits("1000000", 18));
  await tx.wait();

  const bal = await asset.balanceOf(c.FairAirdrop);
  console.log(`FairAirdrop funded: ${ethers.formatUnits(bal, 18)} USDx`);
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
