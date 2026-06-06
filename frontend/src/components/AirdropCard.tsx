"use client";

import { useAccount, useReadContracts } from "wagmi";
import { formatUnits } from "viem";
import { contracts } from "@/lib/contracts";
import { useTx } from "@/lib/useTx";

export function AirdropCard() {
  const { address } = useAccount();
  const { run, isPending } = useTx();

  const { data } = useReadContracts({
    contracts: [
      { ...contracts.airdrop, functionName: "baseAmount" },
      { ...contracts.airdrop, functionName: "claimed", args: [address!] },
      { ...contracts.airdrop, functionName: "hasIdentityActed", args: [address!] },
      { ...contracts.sbt, functionName: "tierOf", args: [address!] },
    ],
    query: { enabled: !!address, refetchInterval: 4000 },
  });

  const baseAmount = (data?.[0]?.result as bigint) ?? 0n;
  const claimed = (data?.[1]?.result as boolean) ?? false;
  const identityActed = (data?.[2]?.result as boolean) ?? false;
  const tier = Number((data?.[3]?.result as number) ?? 0);

  const base = Number(formatUnits(baseAmount, 18));
  const allocation = base * tier;
  const alreadyUsed = claimed || identityActed;

  function claim() {
    run("Claim airdrop", { ...contracts.airdrop, functionName: "claim", args: [] });
  }

  return (
    <div className="card">
      <div className="card-head">
        <div className="card-icon">🎁</div>
        <h2>Fair Airdrop</h2>
      </div>
      <p className="hint">
        Allocation scales with your reputation tier — and each human can claim only
        once, no matter how many wallets they control.
      </p>

      <div className="stat-grid">
        <div className="stat">
          <div className="value">{base.toLocaleString()}</div>
          <div className="label">Base / tier</div>
        </div>
        <div className="stat">
          <div className="value" style={{ color: "var(--accent-2)" }}>
            {allocation.toLocaleString()}
          </div>
          <div className="label">Your allocation</div>
        </div>
        <div className="stat">
          <div className="value">{alreadyUsed ? "Yes" : "No"}</div>
          <div className="label">Claimed</div>
        </div>
      </div>

      <button disabled={!address || isPending || alreadyUsed || tier < 1} onClick={claim}>
        {alreadyUsed
          ? "Already claimed"
          : tier < 1
          ? "Need Tier 1+ to claim"
          : `Claim ${allocation.toLocaleString()} USDx`}
      </button>
    </div>
  );
}
