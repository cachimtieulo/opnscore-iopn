import { defineChain } from "viem";

// Local Hardhat node for the demo.
export const hardhatLocal = defineChain({
  id: 31337,
  name: "Hardhat Local",
  nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
  rpcUrls: { default: { http: ["http://127.0.0.1:8545"] } },
});

// OPN Testnet (IOPn) — official params from the IOPn developer docs.
export const opnChain = defineChain({
  id: Number(process.env.NEXT_PUBLIC_OPN_CHAIN_ID ?? 984),
  name: "OPN Testnet",
  nativeCurrency: { name: "OPN", symbol: "OPN", decimals: 18 },
  rpcUrls: {
    default: {
      http: [process.env.NEXT_PUBLIC_OPN_RPC_URL ?? "https://testnet-rpc.iopn.tech"],
    },
  },
});
