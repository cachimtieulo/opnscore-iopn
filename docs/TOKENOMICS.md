# OPNScore Tokenomics (Planned — pre-TGE)

> Status: **No token is deployed yet. No TGE has occurred.** This document
> describes the planned design. Target TGE: Q2 2026, after audit and mainnet beta.
> The MockERC20 tokens in the repo (USDx, OPN) are test assets for the demo only
> and are NOT the protocol token.

## Token: $SCORE (working name)

A governance and utility token that aligns lenders, insurance stakers, borrowers,
and the wider OPN Chain ecosystem around healthy, identity-backed credit.

### Utility

1. **Governance** — vote on protocol parameters: tier LTV caps, liquidation
   thresholds, reserve factor, interest-rate-model curves, supported assets.
   Voting weight combines token stake with reputation tier (identity-weighted
   governance, resistant to whale capture and sybil attacks).
2. **Insurance backstop staking** — stake $SCORE alongside the InsurancePool to
   earn a larger share of interest premiums in exchange for absorbing default
   risk first.
3. **Fee distribution** — a portion of protocol revenue (origination + interest
   reserve) flows to stakers.
4. **Reputation boosts** — stake-locked $SCORE can unlock higher borrowing tiers
   for verified identities, subject to caps (never bypasses identity).
5. **SDK access** — ecosystem builders consuming the sybil-resistance SDK at
   scale settle usage in $SCORE.

### Indicative allocation (to be finalized pre-TGE)

| Bucket | % | Purpose / vesting |
| --- | --- | --- |
| Ecosystem & incentives | 30% | Liquidity mining, builder grants; long unlock |
| Team & contributors | 18% | 12-month cliff, 36-month linear vest |
| Investors / strategic | 15% | Vesting aligned with team |
| Insurance / protocol reserve | 15% | Backstop seed + emergency reserve |
| Community & airdrop | 12% | Reputation-weighted, sybil-resistant (uses our own SDK) |
| Treasury / DAO | 10% | Governance-controlled |

(Numbers are indicative and will be confirmed with legal/tokenomics review.)

### Emissions & value accrual

- Emissions weighted toward early lenders and insurance stakers, decaying over time.
- Value accrual via fee share to stakers and governance over a growing,
  identity-gated credit market — not pure inflationary farming.

### Sybil-resistant distribution (a differentiator)

The community allocation is distributed through OPNScore's own `FairAirdrop` /
SDK: one human (one NeoID) claims once, allocation scaled by reputation tier.
The token launch itself showcases the product.

## Why no token yet

Launching a token before audited, battle-tested contracts and real NeoID
integration would be premature and risky. We prioritize working, verified
infrastructure first; the token follows in Q2 2026 to decentralize governance and
bootstrap insurance liquidity once the protocol is production-ready.
