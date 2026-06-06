# OPNScore — Identity-Native Credit & DeFi Layer for OPN Chain

OPNScore is reputation infrastructure for [OPN Chain](https://iopn.io/) (IOPn). It turns
IOPn's **sovereign digital identity (DID)** into an on-chain credit primitive, then
builds DeFi on top of it:

1. **Reputation-based (undercollateralized) lending** — borrowers with a strong,
   identity-bound reputation can borrow above the value of their collateral. This is
   only safe on a chain with a real identity layer, which is exactly OPN Chain's edge.
2. **A sybil-resistant SDK** — any builder on OPN Chain can gate actions behind
   "one verified human" and reputation tiers (fair airdrops, launchpads,
   1-person-1-vote governance).

> Built for the IOPn Builder's Programme. The goal is infrastructure other teams
> reuse, not a one-off demo.

## Why this fits IOPn

- Uses two of IOPn's core pillars directly: **sovereign identity** and **DeFi**.
- Reputation is stored as a **Soulbound Token (ERC-5192)** bound to a DID, so it
  cannot be bought, sold, or farmed across wallets.
- Defaults create a **permanent, non-transferable reputation cost** tied to a real
  human identity — a social/economic deterrent that pure-collateral DeFi lacks.

## Architecture

```
                ┌─────────────────────────────┐
                │   IOPn DID (sovereign id)    │
                └──────────────┬──────────────┘
                               │  IIdentityRegistry (adapter)
                ┌──────────────▼──────────────┐
   Layer 1      │  MockIdentityRegistry        │  ← swap for prod IOPn adapter
                └──────────────┬──────────────┘
                               │
                ┌──────────────▼──────────────┐
   Layer 2      │  ReputationSBT (ERC-5192)    │  on-chain credit score / tiers
                └───────┬───────────────┬──────┘
                        │               │ IReputationEngine
        ┌───────────────▼──────┐  ┌─────▼─────────────────────┐
 Layer 3│ ReputationLendingPool│  │ SybilResistant (SDK base) │ Layer 4
        │ tier-based max LTV   │  │  └─ FairAirdrop (example) │
        └──────────────────────┘  └───────────────────────────┘
```

### Contracts

| Contract | Purpose |
| --- | --- |
| `identity/IIdentityRegistry.sol` | Adapter interface over IOPn's identity layer. The whole protocol depends only on this. |
| `identity/MockIdentityRegistry.sol` | PoC identity source for local/testnet demos. |
| `identity/INeoID.sol` + `NeoIDRegistryAdapter.sol` | **Production path**: maps IOPn's NeoID (soulbound identity) into `IIdentityRegistry`. Swap this in with no other changes. |
| `reputation/ReputationSBT.sol` | Soulbound credit score (humanity + age + repayments − defaults), tiers 0–4. |
| `lending/InterestRateModel.sol` | Kinked, utilization-based borrow rate (Aave/Compound style). |
| `lending/InsurancePool.sol` | Staked backstop that earns interest premiums and absorbs default losses before lenders. |
| `lending/ReputationLendingPool.sol` | Lending pool: tier-based max LTV (tier 4 = undercollateralized), dynamic rate, partial repay, insurance-backed defaults, health-factor liquidations. |
| `sdk/SybilResistant.sol` | Inheritable base: `onlyHuman`, `onlyUniqueHuman`, `minReputationTier`. |
| `sdk/FairAirdrop.sol` | Example SDK consumer: one claim per human, allocation scaled by tier. |
| `mocks/` | `MockERC20`, `MockNeoID` for tests. |

### Reputation scoring (PoC weights)

| Component | Value |
| --- | --- |
| Verified human (humanity bonus) | +200 |
| Identity age | +10 per 30 days (cap +150) |
| Successful repayment | +40 each |
| Default | −250 each (permanent) |
| Max score | 1000 |

Tiers: `0` none · `1` <300 · `2` <550 · `3` <800 · `4` ≥800 (prime).
Max LTV by tier (BPS): `[0, 5000, 7500, 9500, 12000]` — tier 4 exceeds 100%.

## Getting started

```bash
npm install
npm run compile
npm test
```

Local deploy:

```bash
npm run node          # in one terminal
npm run deploy:local  # in another
```

OPN Chain deploy (fill `.env` from `.env.example`, then confirm RPC/chainId
against the official docs):

```bash
npm run deploy:opn
```

## Live on OPN Testnet

All contracts are deployed and **source-verified** on OPN's Blockscout explorer
(chain id `984`). View source at `https://testnet.iopn.tech/address/<address>#code`.

| Contract | Address |
| --- | --- |
| MockIdentityRegistry | `0x1A843Fb4CE9050dF5db89c59d9135c1A57122Ad6` |
| ReputationSBT | `0x2A8681b474FEcD1D18F3C98f528473f75CB40EC1` |
| MockERC20 (USDx asset) | `0x41b829E206E2A0a5a750c960d48E0AE27bF8ddB1` |
| MockERC20 (OPN collateral) | `0x330B584a1e34059F91be8a9908494FF8c9368dcc` |
| InterestRateModel | `0x078824435A6D137cC71Af394665A8DDBbb06AA9E` |
| InsurancePool | `0x2f48e7b573efB79A909D3299Cd0F1233Cb1f8869` |
| ReputationLendingPool | `0x01FEce6b3117a83861174772Cf73Faf2D9F7839F` |
| FairAirdrop | `0x10CA6cf8F2bf33A2242E0197BB988c8e85B3c9De` |

Deploy + verify yourself:

```bash
npm run deploy:opn    # deploy with the key in your .env
npm run verify:opn    # verify all contracts on Blockscout
```

## Frontend demo (Next.js + wagmi)

A clickable dApp lives in `frontend/`. End-to-end local run:

```bash
# terminal 1 — chain
npm run node

# terminal 2 — deploy (writes frontend/src/generated/deployment.json)
npm run deploy:local

# terminal 3 — UI
cd frontend
npm install
npm run dev        # http://localhost:3000
```

Connect an injected wallet (MetaMask) pointed at the Hardhat RPC
`http://127.0.0.1:8545` (chain id `31337`). Import Hardhat account #0 (the
registry owner) to use the `Verify identity` action. Demo flow:

1. **Verify identity** → **Mint reputation SBT** (Identity card).
2. Watch your score/tier update (Reputation card).
3. **Faucet** collateral → **Approve** → **Borrow** → **Repay** to build
   repayment history and climb tiers (Lending card). Repaying repeatedly pushes
   you toward Tier 4, unlocking undercollateralized borrowing.

> The frontend ABIs/addresses come from `frontend/src/generated/deployment.json`,
> regenerated on every `deploy:local`.

## NeoID integration (real IOPn identity)

OPNScore depends only on the `IIdentityRegistry` interface. For production we ship
`NeoIDRegistryAdapter`, which maps IOPn's **NeoID** (soulbound identity, ERC-6551
token-bound account with native reputation — see the
[NeoID docs](https://iopn.gitbook.io/iopn/staking)) into that interface:

- A wallet is a "verified human" iff it holds a NeoID.
- The DID hash derives from the NeoID token id; account age comes from issuance.

Swapping `MockIdentityRegistry` → `NeoIDRegistryAdapter` is the only change needed
to run on real IOPn identities — the reputation engine, lending pool, and SDK stay
untouched. The integration path is covered by tests (`MockNeoID` implements the
NeoID surface). The live NeoID contract address is to be confirmed with the IOPn
team during the Builder's Programme.

## Roadmap: PoC → live infrastructure

- **Now (PoC, this repo):** full mechanics live & source-verified on OPN Testnet —
  soulbound reputation, tiered/undercollateralized lending, dynamic rate model,
  insurance backstop, health-factor liquidations, sybil-resistance SDK. NeoID
  adapter built and tested.
- **Q1:** integrate the live NeoID contract; real price oracle (replace owner-set
  price); security audit; mainnet beta.
- **Q2:** open the sybil-resistance SDK to ecosystem builders; governance token;
  credit delegation.
- **Q3:** institutional liquidity partner; cross-dApp reputation portability.

## Pitch materials

- `docs/PITCH.md` — one-pager.
- `docs/DECK.md` — slide-by-slide deck content.
- `docs/TOKENOMICS.md` — planned $SCORE token design (pre-TGE).

## Security notes

This is a proof-of-concept and is **not audited**. Current simplifications:
owner-set collateral price (needs a real oracle) and a mock identity source on the
public testnet (NeoID adapter is built but not yet wired to the live NeoID
contract). Do not use with real funds before an audit. The economic safety of
undercollateralized lending rests on the **permanent, identity-bound reputation
penalty** for defaults plus the insurance backstop — see `docs/PITCH.md`.

## Network configuration

`hardhat.config.ts` defines the `opnTestnet` network with OPN's official params
(RPC `https://testnet-rpc.iopn.tech`, chain id `984`, min gas price 7 Gwei) and a
Blockscout verification endpoint. Put your wallet key and any overrides in `.env`
(see `.env.example`); `.env` is gitignored.

## License

MIT
