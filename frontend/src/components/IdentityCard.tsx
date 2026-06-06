"use client";

import { useAccount } from "wagmi";
import { keccak256, toHex } from "viem";
import { contracts } from "@/lib/contracts";
import { useTx } from "@/lib/useTx";

export function IdentityCard() {
  const { address } = useAccount();
  const { run, isPending } = useTx();

  function verify() {
    if (!address) return;
    const didHash = keccak256(toHex(`did:opn:${address}`));
    run("Verify identity", {
      ...contracts.identity,
      functionName: "verify",
      args: [address, didHash],
    });
  }

  function mintSbt() {
    if (!address) return;
    run("Mint reputation SBT", {
      ...contracts.sbt,
      functionName: "mint",
      args: [address],
    });
  }

  return (
    <div className="card">
      <div className="card-head">
        <div className="card-icon">🆔</div>
        <h2>Sovereign Identity</h2>
      </div>
      <p className="hint">
        Bind your wallet to an IOPn DID, then mint a soulbound reputation token.
        One human, one identity — the root of trust for everything below.
      </p>
      <div className="row">
        <button disabled={!address || isPending} onClick={verify}>
          1 · Verify identity
        </button>
        <button className="secondary" disabled={!address || isPending} onClick={mintSbt}>
          2 · Mint reputation SBT
        </button>
      </div>
      <p className="hint" style={{ marginTop: 14, marginBottom: 0 }}>
        Demo note: uses a mock DID registry. <code>verify</code> is sent by the
        registry owner (Hardhat account #0).
      </p>
    </div>
  );
}
