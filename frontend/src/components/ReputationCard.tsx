"use client";

import { useAccount, useReadContracts } from "wagmi";
import { contracts } from "@/lib/contracts";

const TIERS = [
  { name: "Unranked", color: "#9aa0bd", emoji: "○" },
  { name: "Basic", color: "#7a8cff", emoji: "◔" },
  { name: "Established", color: "#4dd0ff", emoji: "◑" },
  { name: "Trusted", color: "#00e6c3", emoji: "◕" },
  { name: "Prime", color: "#ffcf6b", emoji: "★" },
];

const MAX_SCORE = 1000;

export function ReputationCard() {
  const { address } = useAccount();

  const { data, refetch, isFetching } = useReadContracts({
    contracts: [
      { ...contracts.identity, functionName: "isVerifiedHuman", args: [address!] },
      { ...contracts.sbt, functionName: "scoreOf", args: [address!] },
      { ...contracts.sbt, functionName: "tierOf", args: [address!] },
      { ...contracts.sbt, functionName: "statsOf", args: [address!] },
    ],
    query: { enabled: !!address, refetchInterval: 4000 },
  });

  const verified = (data?.[0]?.result as boolean) ?? false;
  const score = Number((data?.[1]?.result as bigint) ?? 0n);
  const tier = Number((data?.[2]?.result as number) ?? 0);
  const stats = data?.[3]?.result as [bigint, bigint, boolean] | undefined;

  const tierInfo = TIERS[tier] ?? TIERS[0];
  const pct = Math.min(100, (score / MAX_SCORE) * 100);

  return (
    <div className="card">
      <div className="card-head">
        <div className="card-icon">📊</div>
        <h2>Credit Reputation</h2>
      </div>
      <p className="hint">
        A soulbound, non-transferable score bound to your identity. It can&apos;t be
        bought, sold, or farmed across wallets.
      </p>

      <div className="row" style={{ marginBottom: 4 }}>
        <span className={verified ? "pill ok" : "pill no"}>
          {verified ? "Verified human" : "Not verified"}
        </span>
        <span
          className="tier-badge"
          style={{
            background: tierInfo.color + "1f",
            color: tierInfo.color,
            borderColor: tierInfo.color + "55",
          }}
        >
          {tierInfo.emoji} Tier {tier} · {tierInfo.name}
        </span>
      </div>

      <div className="score-bar">
        <div style={{ width: `${pct}%` }} />
      </div>
      <div className="row" style={{ justifyContent: "space-between" }}>
        <span className="hint" style={{ margin: 0 }}>
          Credit score
        </span>
        <span className="hint" style={{ margin: 0, color: "var(--text)", fontWeight: 600 }}>
          {score} / {MAX_SCORE}
        </span>
      </div>

      <div className="tier-track">
        {[1, 2, 3, 4].map((t) => (
          <div key={t} className={`tier-seg ${tier >= t ? "on" : ""}`} />
        ))}
      </div>

      <div className="stat-grid" style={{ marginTop: 18 }}>
        <div className="stat">
          <div className="value" style={{ color: "var(--accent-2)" }}>
            {stats ? Number(stats[0]) : 0}
          </div>
          <div className="label">Repayments</div>
        </div>
        <div className="stat">
          <div className="value" style={{ color: stats && Number(stats[1]) > 0 ? "var(--danger)" : undefined }}>
            {stats ? Number(stats[1]) : 0}
          </div>
          <div className="label">Defaults</div>
        </div>
        <div className="stat">
          <div className="value">{stats?.[2] ? "Yes" : "No"}</div>
          <div className="label">SBT minted</div>
        </div>
      </div>

      <button className="ghost" onClick={() => refetch()}>
        {isFetching ? "Refreshing…" : "↻ Refresh"}
      </button>
    </div>
  );
}
