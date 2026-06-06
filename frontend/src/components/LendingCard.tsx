"use client";

import { useState } from "react";
import { useAccount, useReadContract } from "wagmi";
import { parseUnits, formatUnits, maxUint256 } from "viem";
import { contracts } from "@/lib/contracts";
import { useTx } from "@/lib/useTx";

export function LendingCard() {
  const { address } = useAccount();
  const { run, isPending } = useTx();

  const [borrowAmt, setBorrowAmt] = useState("500");
  const [collAmt, setCollAmt] = useState("1000");
  const [repayAmt, setRepayAmt] = useState("");

  const collParsed = collAmt ? parseUnits(collAmt, 18) : 0n;

  const { data: debt } = useReadContract({
    ...contracts.pool,
    functionName: "debtOf",
    args: [address!],
    query: { enabled: !!address, refetchInterval: 4000 },
  });

  const { data: maxBorrow } = useReadContract({
    ...contracts.pool,
    functionName: "maxBorrowFor",
    args: [address!, collParsed],
    query: { enabled: !!address, refetchInterval: 4000 },
  });

  const { data: liquidity } = useReadContract({
    ...contracts.pool,
    functionName: "availableLiquidity",
    query: { refetchInterval: 4000 },
  });

  const { data: aprBps } = useReadContract({
    ...contracts.pool,
    functionName: "borrowAprBps",
    query: { refetchInterval: 4000 },
  });

  const { data: util } = useReadContract({
    ...contracts.pool,
    functionName: "utilization",
    query: { refetchInterval: 4000 },
  });

  const { data: hf } = useReadContract({
    ...contracts.pool,
    functionName: "healthFactor",
    args: [address!],
    query: { enabled: !!address, refetchInterval: 4000 },
  });

  async function faucet() {
    if (!address) return;
    await run("Faucet 100k OPN", {
      ...contracts.collateral,
      functionName: "mint",
      args: [address, parseUnits("100000", 18)],
    });
  }

  async function approveAll() {
    if (!address) return;
    const ok = await run("Approve collateral", {
      ...contracts.collateral,
      functionName: "approve",
      args: [contracts.pool.address, maxUint256],
    });
    if (ok) {
      await run("Approve repay asset", {
        ...contracts.asset,
        functionName: "approve",
        args: [contracts.pool.address, maxUint256],
      });
    }
  }

  function borrow() {
    run("Borrow", {
      ...contracts.pool,
      functionName: "borrow",
      args: [parseUnits(borrowAmt || "0", 18), collParsed],
    });
  }

  function repay() {
    // Empty input => repay in full (max uint).
    const amt = repayAmt ? parseUnits(repayAmt, 18) : maxUint256;
    run("Repay loan", { ...contracts.pool, functionName: "repay", args: [amt] });
  }

  const fmt = (v?: bigint) =>
    v === undefined ? "—" : Number(formatUnits(v, 18)).toLocaleString(undefined, { maximumFractionDigits: 2 });

  const collValue = Number(collAmt || "0");
  const maxBorrowNum = maxBorrow ? Number(formatUnits(maxBorrow as bigint, 18)) : 0;
  const ltv = collValue > 0 ? Math.round((maxBorrowNum / collValue) * 100) : 0;
  const apr = aprBps !== undefined ? (Number(aprBps) / 100).toFixed(2) : "—";
  const utilPct = util !== undefined ? (Number(formatUnits(util as bigint, 18)) * 100).toFixed(1) : "—";

  // Health factor: cap display at 999 (uint max for no-debt loans).
  const hfNum = hf !== undefined ? Number(formatUnits(hf as bigint, 18)) : undefined;
  const hfDisplay = hfNum === undefined ? "—" : hfNum > 999 ? "∞" : hfNum.toFixed(2);
  const hfColor = hfNum === undefined || hfNum > 999 ? "var(--text)" : hfNum < 1 ? "var(--danger)" : hfNum < 1.2 ? "var(--warn)" : "var(--accent-2)";

  return (
    <div className="card full">
      <div className="card-head">
        <div className="card-icon">🏦</div>
        <h2>Reputation Lending</h2>
        {ltv > 100 && (
          <span className="pill ok" style={{ marginLeft: "auto" }}>
            ⚡ Undercollateralized · {ltv}% LTV
          </span>
        )}
      </div>
      <p className="hint">
        Your borrowing power scales with reputation. Prime users borrow above 100%
        of collateral value — only safe because identity is on-chain.
      </p>

      <div className="stat-grid">
        <div className="stat">
          <div className="value" style={{ color: "var(--accent-2)" }}>{fmt(maxBorrow as bigint)}</div>
          <div className="label">Max borrow · USDx</div>
        </div>
        <div className="stat">
          <div className="value">{fmt(debt as bigint)}</div>
          <div className="label">Your debt</div>
        </div>
        <div className="stat">
          <div className="value">{fmt(liquidity as bigint)}</div>
          <div className="label">Pool liquidity</div>
        </div>
        <div className="stat">
          <div className="value" style={{ color: "var(--accent-3)" }}>{apr}%</div>
          <div className="label">Borrow APR · dynamic</div>
        </div>
        <div className="stat">
          <div className="value">{utilPct}%</div>
          <div className="label">Utilization</div>
        </div>
        <div className="stat">
          <div className="value" style={{ color: hfColor }}>{hfDisplay}</div>
          <div className="label">Health factor</div>
        </div>
      </div>

      <div className="row">
        <button className="secondary" disabled={isPending} onClick={faucet}>
          💧 Faucet 100k OPN
        </button>
        <button className="secondary" disabled={isPending} onClick={approveAll}>
          ✓ Approve tokens
        </button>
      </div>

      <div className="row" style={{ alignItems: "flex-end" }}>
        <div className="field">
          <label>Collateral (OPN)</label>
          <input value={collAmt} onChange={(e) => setCollAmt(e.target.value)} placeholder="1000" />
        </div>
        <div className="field">
          <label>Borrow (USDx)</label>
          <input value={borrowAmt} onChange={(e) => setBorrowAmt(e.target.value)} placeholder="500" />
        </div>
        <button disabled={!address || isPending} onClick={borrow}>
          Borrow
        </button>
      </div>

      <div className="row" style={{ alignItems: "flex-end" }}>
        <div className="field">
          <label>Repay amount (blank = full)</label>
          <input value={repayAmt} onChange={(e) => setRepayAmt(e.target.value)} placeholder="full" />
        </div>
        <button className="secondary" disabled={!address || isPending} onClick={repay}>
          {repayAmt ? "Repay partial" : "Repay full"}
        </button>
      </div>
    </div>
  );
}
