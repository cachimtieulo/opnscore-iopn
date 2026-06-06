# OPNScore — Pitch Deck (slide content)

Use this as the script for a 10–12 slide deck. One block = one slide.

---

## Slide 1 — Title
**OPNScore**
Credit that follows the human, not the wallet.
Identity-native DeFi infrastructure for OPN Chain.
*Built for the IOPn Builder's Programme.*

---

## Slide 2 — The problem
- DeFi lending is overcollateralized: lock $150 to borrow $100.
- Reason: protocols can't distinguish a trustworthy human from an anonymous wallet.
- Result: real-world borrowers excluded; DeFi's market is capped.
- Undercollateralized lending is the holy grail — blocked by the lack of identity.

---

## Slide 3 — Why now, why OPN Chain
- IOPn ships **NeoID**: soulbound, on-chain sovereign identity (ERC-6551 + native REP).
- RAK Innovation City issues verifiable identities on OPN Chain (UAE free zone).
- OPN Chain = the one ecosystem with native, sybil-resistant identity to build credit on.
- Full EVM compatibility → ship fast with standard tooling.

---

## Slide 4 — The solution
A reputation layer + DeFi primitives on top:
1. Soulbound credit score (ERC-5192) bound to NeoID.
2. Reputation-based lending (tiered LTV, undercollateralized for prime users).
3. Sybil-resistance SDK for the whole ecosystem.

---

## Slide 5 — How the score works
- Inputs: verified humanity (+200), identity age (+ up to 150), repayments (+40 each), defaults (−250, permanent).
- Stored as a non-transferable Soulbound Token → can't be bought, sold, or farmed.
- Tiers 0–4 drive borrowing power and airdrop/governance weight.

---

## Slide 6 — Reputation lending (the differentiator)
- Max LTV by tier: 50% → 75% → 95% → **120% (undercollateralized)**.
- Default = lose collateral **and** permanently damage identity-bound reputation.
- That non-transferable cost is what makes undercollateralized lending safe.

---

## Slide 7 — Production-grade mechanics
- **Dynamic interest** — kinked utilization curve (Aave/Compound style).
- **Insurance pool** — stakers earn interest premiums, absorb default losses before lenders.
- **Liquidation engine** — health factor + permissionless liquidations.
- **Partial repayment** — flexible loan management.

---

## Slide 8 — Ecosystem play (SDK)
- `SybilResistant` base contract: `onlyHuman`, `onlyUniqueHuman`, `minReputationTier`.
- Reused by fair airdrops, launchpads, 1-person-1-vote governance.
- OPNScore becomes infrastructure other OPN Chain builders depend on.

---

## Slide 9 — Architecture
- Identity adapter (`IIdentityRegistry`) → swap mock for **NeoIDRegistryAdapter** with one change.
- Reputation engine → Lending pool + Insurance + Rate model → SDK consumers.
- Clean separation: identity source can change without touching DeFi logic.

---

## Slide 10 — Status / traction
- 8 contracts live & source-verified on OPN Testnet (chain 984).
- 16 passing tests; full journey exercised on-chain.
- NeoID integration path already built behind the adapter interface.

---

## Slide 11 — Roadmap
- Now: PoC live on testnet, NeoID adapter built.
- Q1: live NeoID, real oracle, audit, mainnet beta.
- Q2: open SDK to builders, governance token.
- Q3: institutional liquidity, credit delegation, cross-dApp reputation.

---

## Slide 12 — The ask
Builder's Programme support to reach production:
- NeoID integration with the IOPn team.
- Security audit.
- Institutional liquidity partner.
- GTM through the IOPn ecosystem.

**OPNScore — the credit layer for the Internet of People.**
