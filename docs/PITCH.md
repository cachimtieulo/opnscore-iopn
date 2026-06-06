# OPNScore — Pitch One-Pager

**Identity-native credit infrastructure for OPN Chain (IOPn).**

---

## The problem

DeFi lending is stuck at overcollateralization. To borrow $100 you must lock
$150+, because protocols can't tell a trustworthy human from an anonymous wallet.
That excludes most real-world borrowers and caps DeFi's addressable market. The
missing piece has always been **identity** — and no general-purpose chain has had
a native, sybil-resistant identity layer to build on.

## The insight

**OPN Chain does.** IOPn ships **NeoID** — a soulbound, on-chain sovereign
identity (ERC-6551 token-bound account with native reputation), and RAK
Innovation City issues cryptographically verifiable identities on OPN Chain. This
is the one ecosystem where identity-gated credit can be built safely.

## The product

OPNScore is a reputation layer plus the DeFi primitives built on top of it:

1. **Soulbound credit score** (ERC-5192) bound to a NeoID. Earned through verified
   humanity, account age, and repayment history; permanently damaged by defaults.
2. **Reputation-based lending** where max LTV scales with your tier — prime users
   borrow **above 100% of collateral (undercollateralized)**. Backed by a dynamic
   interest-rate model, an insurance pool, and a public liquidation engine.
3. **A sybil-resistance SDK** any OPN Chain builder reuses for fair airdrops,
   launchpads, and one-person-one-vote governance.

## Why it can win (judging criteria)

- **Innovation:** undercollateralized lending is DeFi's holy grail; OPNScore makes
  it safe by pricing in a *non-transferable, identity-bound reputation cost* for
  defaults instead of relying on collateral alone.
- **Technical execution:** 8 contracts, 16 passing tests, deployed and
  source-verified on OPN Testnet, exercised end-to-end on-chain. NeoID integration
  path already built behind an adapter interface.
- **Real-world viability:** plugs directly into NeoID + Innovation City identities;
  UAE/RAK free-zone context is ideal for compliant, identity-aware credit.
- **Ecosystem leverage:** ships as infrastructure (SDK) other builders depend on,
  multiplying impact across OPN Chain.

## Traction / status

- Live on OPN Testnet (chain 984), all contracts verified on Blockscout.
- Full user journey demonstrated on-chain: verify → score → borrow
  (undercollateralized) → partial/full repay → insurance stake → liquidation →
  fair airdrop.

## The ask

Builder's Programme support to move from PoC to production: NeoID integration with
the IOPn team, a security audit, an institutional liquidity partner for the
lending pool, and GTM through the IOPn ecosystem.

## Token (planned, pre-TGE)

No token is live yet. A governance + utility token (**$SCORE**, working name) is
planned for **Q2 2026**, after audit and mainnet beta. It powers
identity-weighted governance, insurance-backstop staking, and fee distribution,
and launches via our own sybil-resistant airdrop (one NeoID, one claim, scaled by
reputation). Full design in `docs/TOKENOMICS.md`.

## Roadmap

- **Now (PoC):** full mechanics live & verified on testnet, NeoID adapter built.
- **Q1:** integrate live NeoID, real price oracle, audit, mainnet beta.
- **Q2:** open the sybil-resistance SDK to ecosystem builders; governance token.
- **Q3:** institutional liquidity, credit delegation, cross-dApp reputation.

---

*Contact / repo: see README. Built for the IOPn Builder's Programme.*
