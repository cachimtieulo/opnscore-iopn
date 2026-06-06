"use client";

import { useAccount, useReadContracts } from "wagmi";
import { ConnectBar } from "@/components/ConnectBar";
import { IdentityCard } from "@/components/IdentityCard";
import { ReputationCard } from "@/components/ReputationCard";
import { LendingCard } from "@/components/LendingCard";
import { AirdropCard } from "@/components/AirdropCard";
import { InsuranceCard } from "@/components/InsuranceCard";
import { LiquidationCard } from "@/components/LiquidationCard";
import { contracts, isConfigured } from "@/lib/contracts";

function Stepper({ verified, minted, hasScore }: { verified: boolean; minted: boolean; hasScore: boolean }) {
  const steps = [
    { label: "Verify identity", done: verified },
    { label: "Mint reputation", done: minted },
    { label: "Borrow & build credit", done: hasScore },
  ];
  const activeIdx = steps.findIndex((s) => !s.done);
  return (
    <div className="stepper">
      {steps.map((s, i) => (
        <div key={s.label} style={{ display: "flex", alignItems: "center" }}>
          <div className={`step ${s.done ? "done" : i === activeIdx ? "active" : ""}`}>
            <span className="num">{s.done ? "✓" : i + 1}</span>
            {s.label}
          </div>
          {i < steps.length - 1 && <span className="step-line" />}
        </div>
      ))}
    </div>
  );
}

export default function Home() {
  const { address, isConnected } = useAccount();

  const { data } = useReadContracts({
    contracts: [
      { ...contracts.identity, functionName: "isVerifiedHuman", args: [address!] },
      { ...contracts.sbt, functionName: "statsOf", args: [address!] },
      { ...contracts.sbt, functionName: "scoreOf", args: [address!] },
    ],
    query: { enabled: !!address && isConfigured, refetchInterval: 4000 },
  });

  const verified = (data?.[0]?.result as boolean) ?? false;
  const stats = data?.[1]?.result as [bigint, bigint, boolean] | undefined;
  const minted = stats?.[2] ?? false;
  const score = Number((data?.[2]?.result as bigint) ?? 0n);

  return (
    <main className="container">
      <nav className="nav">
        <div className="logo">
          <div className="logo-mark">O</div>
          <div className="logo-text">
            OPNScore
            <span>Identity-native credit · OPN Chain</span>
          </div>
        </div>
        <ConnectBar />
      </nav>

      <section className="hero">
        <div className="eyebrow">
          <span className="dot" /> Built for the IOPn Builder&apos;s Programme
        </div>
        <h1>
          Credit that follows the <span className="grad">human</span>, not the wallet
        </h1>
        <p>
          OPNScore turns IOPn&apos;s sovereign identity into an on-chain credit layer —
          unlocking undercollateralized lending and sybil-resistant DeFi that other
          chains can&apos;t safely offer.
        </p>
        <div className="hero-stats">
          <div className="hero-stat">
            <b>Soulbound</b>
            <small>ERC-5192 score</small>
          </div>
          <div className="hero-stat">
            <b>120% LTV</b>
            <small>prime tier borrow</small>
          </div>
          <div className="hero-stat">
            <b>1 human</b>
            <small>= 1 identity</small>
          </div>
        </div>
      </section>

      {!isConfigured && (
        <div className="banner">
          ⚠ No deployment found. Run <code>npm run node</code> then{" "}
          <code>npm run deploy:local</code> in the project root, and reload this page
          so addresses populate <code>frontend/src/generated/deployment.json</code>.
        </div>
      )}

      {!isConnected ? (
        <div className="empty">
          <div className="big">🔐</div>
          <h2>Connect your wallet to begin</h2>
          <p>Use an injected wallet (MetaMask) pointed at the local Hardhat chain.</p>
          <ConnectBar />
        </div>
      ) : (
        <>
          <Stepper verified={verified} minted={minted} hasScore={score > 0} />
          <div className="grid">
            <IdentityCard />
            <ReputationCard />
            <LendingCard />
            <AirdropCard />
            <InsuranceCard />
            <LiquidationCard />
          </div>
        </>
      )}

      <p className="foot">
        Proof-of-concept · not audited · mock DID registry. See README for the
        PoC → live infrastructure roadmap.
      </p>
    </main>
  );
}
