"use client";

import { useState } from "react";
import { isAddress, formatUnits } from "viem";
import { useAccount, useReadContract } from "wagmi";
import { contracts } from "@/lib/contracts";
import { useTx } from "@/lib/useTx";

export function LiquidationCard() {
  const { address } = useAccount();
  const { run, isPending } = useTx();
  const [target, setTarget] = useState("");

  const valid = isAddress(target);

  const { data: liquidatable } = useReadContract({
    ...contracts.pool,
    functionName: "isLiquidatable",
    args: [target as `0x${string}`],
    query: { enabled: valid, refetchInterval: 4000 },
  });

  const { data: hf } = useReadContract({
    ...contracts.pool,
    functionName: "healthFactor",
    args: [target as `0x${string}`],
    query: { enabled: valid, refetchInterval: 4000 },
  });

  const hfNum = hf !== undefined ? Number(formatUnits(hf as bigint, 18)) : undefined;
  const hfDisplay = hfNum === undefined ? "—" : hfNum > 999 ? "∞ (no debt)" : hfNum.toFixed(2);

  function liquidate() {
    run("Liquidate position", {
      ...contracts.pool,
      functionName: "liquidate",
      args: [target as `0x${string}`],
    });
  }

  return (
    <div className="card">
      <div className="card-head">
        <div className="card-icon">⚖️</div>
        <h2>Liquidations</h2>
      </div>
      <p className="hint">
        Anyone can liquidate an unhealthy loan (health factor &lt; 1): repay the
        borrower&apos;s debt and seize their collateral. Permissionless — no owner or
        keeper monopoly.
      </p>

      <div className="row" style={{ alignItems: "flex-end" }}>
        <div className="field">
          <label>Borrower address</label>
          <input
            value={target}
            onChange={(e) => setTarget(e.target.value)}
            placeholder="0x…"
          />
        </div>
        <button
          disabled={!address || isPending || !valid || !liquidatable}
          onClick={liquidate}
        >
          Liquidate
        </button>
      </div>

      {valid && (
        <div className="row" style={{ marginTop: 12 }}>
          <span className="pill">HF: {hfDisplay}</span>
          <span className={liquidatable ? "pill no" : "pill ok"}>
            {liquidatable ? "Liquidatable" : "Healthy / no loan"}
          </span>
        </div>
      )}
    </div>
  );
}
