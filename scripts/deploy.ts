import { ethers, network } from "hardhat";
import * as fs from "fs";
import * as path from "path";

/**
 * Deploys the OPNScore stack:
 *   Identity (mock for now) -> ReputationSBT -> ReputationLendingPool -> FairAirdrop
 *
 * On a network with IOPn's real DID registry, replace MockIdentityRegistry with
 * the production adapter address and skip its deployment.
 */
async function main() {
  const [deployer] = await ethers.getSigners();
  console.log(`Network : ${network.name}`);
  console.log(`Deployer: ${deployer.address}`);

  // 1. Identity (PoC mock).
  const Identity = await ethers.getContractFactory("MockIdentityRegistry");
  const identity = await Identity.deploy();
  await identity.waitForDeployment();
  console.log(`MockIdentityRegistry : ${await identity.getAddress()}`);

  // 2. Reputation SBT.
  const SBT = await ethers.getContractFactory("ReputationSBT");
  const sbt = await SBT.deploy(await identity.getAddress());
  await sbt.waitForDeployment();
  console.log(`ReputationSBT        : ${await sbt.getAddress()}`);

  // 3. Assets (mock ERC20s for non-production networks).
  const ERC20 = await ethers.getContractFactory("MockERC20");
  const asset = await ERC20.deploy("USD Stable", "USDx", 18);
  await asset.waitForDeployment();
  const collateral = await ERC20.deploy("OPN Token", "OPN", 18);
  await collateral.waitForDeployment();
  console.log(`Asset (USDx)         : ${await asset.getAddress()}`);
  console.log(`Collateral (OPN)     : ${await collateral.getAddress()}`);

  // 4. Lending stack: rate model + insurance pool + lending pool.
  const RateModel = await ethers.getContractFactory("InterestRateModel");
  // base 2%, slope1 +8% to kink, slope2 +60% above kink, kink at 80% utilization.
  const rateModel = await RateModel.deploy(200, 800, 6000, ethers.parseUnits("0.8", 18));
  await rateModel.waitForDeployment();
  console.log(`InterestRateModel    : ${await rateModel.getAddress()}`);

  const Insurance = await ethers.getContractFactory("InsurancePool");
  const insurance = await Insurance.deploy(await asset.getAddress(), await collateral.getAddress());
  await insurance.waitForDeployment();
  console.log(`InsurancePool        : ${await insurance.getAddress()}`);

  const Pool = await ethers.getContractFactory("ReputationLendingPool");
  const pool = await Pool.deploy(
    await asset.getAddress(),
    await collateral.getAddress(),
    await identity.getAddress(),
    await sbt.getAddress(),
    await rateModel.getAddress(),
    await insurance.getAddress()
  );
  await pool.waitForDeployment();
  console.log(`ReputationLendingPool: ${await pool.getAddress()}`);

  // Wire insurance to the pool so only the pool can draw on it.
  await (await insurance.setLendingPool(await pool.getAddress())).wait();

  // Authorize the pool to mutate reputation on repay/default.
  await (await sbt.setReporter(await pool.getAddress(), true)).wait();

  // 5. Example SDK consumer.
  const Airdrop = await ethers.getContractFactory("FairAirdrop");
  const airdrop = await Airdrop.deploy(
    await asset.getAddress(),
    ethers.parseUnits("100", 18),
    await identity.getAddress(),
    await sbt.getAddress()
  );
  await airdrop.waitForDeployment();
  console.log(`FairAirdrop          : ${await airdrop.getAddress()}`);

  // Fund the airdrop so claims can pay out (mock asset is freely mintable).
  await (await asset.mint(await airdrop.getAddress(), ethers.parseUnits("1000000", 18))).wait();

  // Write addresses for the frontend to consume.
  const deployment = {
    chainId: Number(network.config.chainId ?? 31337),
    network: network.name,
    contracts: {
      MockIdentityRegistry: await identity.getAddress(),
      ReputationSBT: await sbt.getAddress(),
      Asset: await asset.getAddress(),
      Collateral: await collateral.getAddress(),
      InterestRateModel: await rateModel.getAddress(),
      InsurancePool: await insurance.getAddress(),
      ReputationLendingPool: await pool.getAddress(),
      FairAirdrop: await airdrop.getAddress(),
    },
  };
  const outDir = path.join(__dirname, "..", "frontend", "src", "generated");
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(
    path.join(outDir, "deployment.json"),
    JSON.stringify(deployment, null, 2)
  );
  console.log(`\nWrote frontend/src/generated/deployment.json`);

  console.log("\nDeployment complete.");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
