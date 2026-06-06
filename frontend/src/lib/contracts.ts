import deployment from "../generated/deployment.json";
import { identityAbi, sbtAbi, poolAbi, erc20Abi, airdropAbi, insuranceAbi } from "./abis";

export const addresses = deployment.contracts as Record<string, `0x${string}`>;
export const deployedChainId = deployment.chainId;

export const contracts = {
  identity: { address: addresses.MockIdentityRegistry, abi: identityAbi },
  sbt: { address: addresses.ReputationSBT, abi: sbtAbi },
  asset: { address: addresses.Asset, abi: erc20Abi },
  collateral: { address: addresses.Collateral, abi: erc20Abi },
  pool: { address: addresses.ReputationLendingPool, abi: poolAbi },
  airdrop: { address: addresses.FairAirdrop, abi: airdropAbi },
  insurance: { address: addresses.InsurancePool, abi: insuranceAbi },
} as const;

export const isConfigured =
  addresses.ReputationLendingPool !== "0x0000000000000000000000000000000000000000";
