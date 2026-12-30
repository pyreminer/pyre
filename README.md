<p align="center">
  <img src="./web/public/brand/pyre-banner-clean.png" alt="PYRE Protocol" width="760" />
</p>

# PYRE Protocol

**5×5 Grid Mining & Deflationary Store of Value on Ink (`57073`).**

Live App: [pyreminer.com](https://pyreminer.com) · Docs: [pyreminer.com/learn](https://pyreminer.com/learn) · X: [@Pyreminer](https://x.com/Pyreminer)

---

## Overview

PYRE is an ORE-inspired on-chain mining protocol built natively for **Ink (OP Stack L2)**:

- **5×5 Mining Board (25 Keys)** — 60-second timed rounds, `0.0001 ETH` minimum deploy.
- **Solo & Split Modes** — 10 Solo keys (weighted winner-takes-all `$PYRE`) and 15 Split keys (proportional `$PYRE`) every round. ETH rewards from losing keys are always shared proportionally among winners on the winning key.
- **Motherlode Jackpot** — `1:500` chance every round to hit the accumulating Motherlode pool.
- **Hard-Capped Supply** — `5,000,000 PYRE` max supply with stepped halving emissions (`1.0 → 0.5 → 0.25 → 0.125 PYRE/round`).
- **10% Refining Fee** — Unclaimed `$PYRE` earns refining yield from miners who claim early.
- **90% Buyback & Burn / 10% Staking Yield** — `10%` of losing ETH flows to `PyreTreasury` for automated buyback, burn, and staking rewards.
- **Auto-Mine** — On-chain vault for hands-free mining across rounds (fixed mask or deterministic random).

---

## Ink Mainnet Contracts (`57073`)

All 4 contracts are verified (`exact_match` on Sourcify):

| Contract | Address |
|---|---|
| **PyreToken (`$PYRE`)** | [`0x49C7910296382590aAA76e8dB47500fCE9642163`](https://explorer.inkonchain.com/address/0x49C7910296382590aAA76e8dB47500fCE9642163) |
| **PyreBoard** | [`0x6491757a6b03A5e3f1fB849b8d9FC5ca362512eD`](https://explorer.inkonchain.com/address/0x6491757a6b03A5e3f1fB849b8d9FC5ca362512eD) |
| **PyreStaking** | [`0x468669e02b9F38c931bdc0Ae52a67A2b88EE095E`](https://explorer.inkonchain.com/address/0x468669e02b9F38c931bdc0Ae52a67A2b88EE095E) |
| **PyreTreasury** | [`0x713E6D21B62af09e31288039c72ff998ca22caba`](https://explorer.inkonchain.com/address/0x713E6D21B62af09e31288039c72ff998ca22caba) |

---

## Monorepo Structure

```text
pyre/
├── contracts/   # Solidity smart contracts + Foundry tests & deploy scripts
├── bot/         # TypeScript 24/7 Keeper Bot (commit-reveal, Auto-Mine, buyback)
└── web/         # Next.js + Tailwind + wagmi/viem frontend (Cloudflare Pages)
```

---

## Quick Start

### 1. Smart Contracts (`contracts/`)

```bash
cd contracts
forge install foundry-rs/forge-std OpenZeppelin/openzeppelin-contracts
forge test
```

### 2. Frontend (`web/`)

```bash
cd web
cp .env.example .env.local
npm install
npm run dev
```

### 3. Keeper Bot (`bot/`)

```bash
cd bot
cp .env.example .env
# Set KEEPER_PRIVATE_KEY in .env
npm install
npm run start
```

#### Deploy Keeper Bot 24/7

- **Railway**: Create a new service from this repo, set **Root Directory** to `bot`, and add `KEEPER_PRIVATE_KEY` + env vars from `bot/.env.example`. (`bot/railway.json` & `bot/Dockerfile` are preconfigured.)
- **Fly.io**:
  ```bash
  cd bot
  fly launch --no-deploy
  fly secrets set KEEPER_PRIVATE_KEY=0x...
  fly deploy
  ```

---

## License

MIT
