import { ethers } from "hardhat";

// Pre-deploy sanity check: confirms a signer is configured and has gas,
// without ever printing the private key.
async function main() {
  const signers = await ethers.getSigners();
  if (signers.length === 0) {
    console.log("NO_SIGNER: PRIVATE_KEY is empty or invalid in .env");
    return;
  }
  const signer = signers[0];
  const address = await signer.getAddress();
  const balance = await ethers.provider.getBalance(address);
  const net = await ethers.provider.getNetwork();

  console.log("Address  :", address);
  console.log("ChainId  :", net.chainId.toString());
  console.log("Balance  :", ethers.formatEther(balance), "OPN");

  if (balance === 0n) {
    console.log("NO_GAS: balance is 0 — get test OPN at https://faucet.iopn.tech");
  } else {
    console.log("READY: signer funded, safe to deploy.");
  }
}

main().catch((e) => {
  console.error("CHECK_FAILED:", e.message);
  process.exitCode = 1;
});
