"use client";

import { useState } from "react";
import { useAccount, useReadContracts } from "wagmi";
import { parseUnits, formatUnits, maxUint256 } from "viem";
import { contracts } from "@/lib/contracts";
import { useTx } from "@/lib/useTx";

export function InsuranceCard() {
  const { address } = useAccount();
  const { run, isPending } = useTx();
  const [amount, setAmount] = useState("1000");

  const { data } = useReadContracts({
    contracts: [
      { ...contracts.insurance, functionName: "totalAssets" },
      { ...contracts.insurance, functionName: "shares", args: [address!] },
      { ...contracts.insurance, functionName: "pricePerShare" },
    ],
    query: { enabled: !!address, refetchInterval: 4000 },
  });

  const totalAssets = (data?.[0]?.result as bigint) ?? 0n;
  const myShares = (data?.[1]?.result as bigint) ?? 0n;
  const pps = (data?.[2]?.result as bigint) ?? parseUnits("1", 18);
  const myValue = (myShares * pps) / parseUnits("1", 18);

  const fmt = (v: bigint) =>
    Number(formatUnits(v, 18)).toLocaleString(undefined, { maximumFractionDigits: 2 });

  function approve() {
    run("Approve insurance", {
      ...contracts.asset,
      functionName: "approve",
      args: [contracts.insurance.address, maxUint256],
    });
  }

  function stake() {
    run("Stake to insurance", {
      ...contracts.insurance,
      functionName: "stake",
      args: [parseUnits(amount || "0", 18)],
    });
  }

  function unstake() {
    run("Unstake from insurance", {
      ...contracts.insurance,
      functionName: "unstake",
      args: [myShares],
    });
  }

  return (
    <div className="card">
      <div className="card-head">
        <div className="card-icon">🛡️</div>
        <h2>Insurance Backstop</h2>
      </div>
      <p className="hint">
        Stake USDx to backstop the protocol. You earn a share of borrower interest
        as premiums, and absorb default losses before lenders are hit.
      </p>

      <div className="stat-grid">
        <div className="stat">
          <div className="value">{fmt(totalAssets)}</div>
          <div className="label">Pool TVL · USDx</div>
        </div>
        <div className="stat">
          <div className="value" style={{ color: "var(--accent-2)" }}>{fmt(myValue)}</div>
          <div className="label">Your stake</div>
        </div>
        <div className="stat">
          <div className="value">{Number(formatUnits(pps, 18)).toFixed(3)}</div>
          <div className="label">Price / share</div>
        </div>
      </div>

      <div className="row" style={{ alignItems: "flex-end" }}>
        <div className="field">
          <label>Amount (USDx)</label>
          <input value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="1000" />
        </div>
        <button className="secondary" disabled={!address || isPending} onClick={approve}>
          Approve
        </button>
        <button disabled={!address || isPending} onClick={stake}>
          Stake
        </button>
        <button
          className="secondary"
          disabled={!address || isPending || myShares === 0n}
          onClick={unstake}
        >
          Unstake all
        </button>
      </div>
    </div>
  );
}
