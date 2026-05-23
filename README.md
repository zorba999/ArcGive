# ArcGive

> Donations, transparent by default.

An onchain donation marketplace on **ARC** — Circle's stablecoin-native L1.
Anyone can launch a campaign for any cause and accept native **USDC**. Every
transaction settles in seconds and is verifiable on the public ledger.

---

## At a glance

| | |
|---|---|
| **Name** | ArcGive |
| **Category** | Payments · Social & Gaming |
| **Network** | ARC Testnet (Chain ID `5042002`) |
| **Live site** | TBD — Vercel deploy pending |
| **Repo** | This repo |
| **Contracts** | ArcGive (USDC): [`0xB8B661…D2CD`](https://testnet.arcscan.app/address/0xB8B661cF8D0842EAe6d811266b013E70c26DA2CD) · ArcGiveErc20 (EURC): [`0x5E9861…6FAB`](https://testnet.arcscan.app/address/0x5E9861f3FCf3096aeEe671cb93A49F8C43C66FAB) · ArcGiveComments: [`0xfa1ca0…7adf`](https://testnet.arcscan.app/address/0xfa1ca0B20D5f6bc7DbC13180fCB1aB2777D97adf) |
| **License** | MIT |
| **Status** | Live on testnet, mainnet-ready pending audit |

---

## What it does

ArcGive lets anyone publish a fundraising campaign for any cause —
humanitarian, medical, public good, education, creators, emergency response —
and accept native **USDC** with full on-chain transparency.

There are no accounts. No moderation queue. No payment processors. The
contract is the platform. Donors send USDC, the campaign vault holds it,
the beneficiary withdraws.

The protocol takes a flat **2% fee, hard-capped at 5%**, taken **once at
withdrawal time** — donations move at 100% of face value into the vault.
Refunds are automatic and trustless for *All-or-Nothing* campaigns that miss
their goal.

---

## How it works

### For donors

1. Connect any EVM wallet (MetaMask, Rabby, Coinbase, WalletConnect-compatible)
2. Switch to ARC testnet (auto-prompted)
3. Browse campaigns, pick one, donate any amount of USDC
4. Optionally leave a public message that's stored onchain
5. Receive a permanent receipt — your contribution is visible in the
   campaign's activity feed and explorer-verifiable forever

### For beneficiaries

1. Connect a wallet — that address becomes the beneficiary
2. Publish a campaign at `/new` in a Substack-style editor (title,
   standfirst, body, image, mode, goal, deadline)
3. Share the link
4. Withdraw the raised funds at any time (KWYR mode) or once the goal is
   met by the deadline (AON mode)
5. Edit narrative metadata at any time — the contract terms (mode / goal /
   deadline) are immutable to protect donors

### Two campaign modes

- **Keep what you raise** — beneficiary can withdraw at any time. No refunds.
- **All or nothing** — Kickstarter-style. Beneficiary can only withdraw
  after the deadline if the goal is met. Otherwise donors can refund 100%
  of their contribution, automatically and trustlessly.

---

## Smart contract

Single contract, audited-clean code style, ~280 lines of Solidity.

```solidity
function createCampaign(
  address payable beneficiary,
  string  title,
  string  description,
  string  imageURI,
  string  category,
  uint256 goal,
  uint256 deadline,
  CampaignMode mode    // 0 = KeepWhatYouRaise, 1 = AllOrNothing
) external returns (uint256 id);

function donate(uint256 campaignId, string message) external payable;
function withdraw(uint256 campaignId) external;            // beneficiary
function refund(uint256 campaignId) external;              // donor (AON only)
function cancelCampaign(uint256 campaignId) external;      // beneficiary or owner
function updateMetadata(uint256, string, string, string) external;
function listCampaigns(uint256, uint256) external view returns (Campaign[]);
```

### Safety

- `ReentrancyGuard` on every state-changing function
- `Pausable` for emergency stop
- Custom errors instead of revert strings (cheaper, clearer)
- No upgradeability — what you see is what's deployed forever
- Hard-capped platform fee (`MAX_FEE_BPS = 500`)
- Fee taken at withdrawal, not donation — refunds always return 100%

### Companion contracts

- **ArcGiveErc20.sol** — the same shape as ArcGive, but priced in any ERC-20
  (EURC, USYC, …). Donors approve once, then donate; withdraw / refund use
  `IERC20.transfer`. Deployed for EURC.
- **ArcGiveComments.sol** — an immutable, no-storage comment log. Anyone can
  `post(campaignId, body)`. The front-end indexes the `Posted` events and
  scopes them per campaign across both ledgers.

### Tests

25 passing across three suites (ArcGive: 18, ArcGiveErc20: 4,
ArcGiveComments: 3), covering all modes, refund paths, fee accrual,
withdrawal correctness, pagination, pause behavior, AON cancellation,
metadata edits, EURC approve+donate, and comment-body bounds.

```
ArcGive
  Deployment            ✔ 2 passing
  createCampaign        ✔ 2 passing
  donate                ✔ 2 passing
  withdraw — KWYR       ✔ 3 passing
  AllOrNothing flow     ✔ 3 passing
  cancel + refund       ✔ 2 passing
  metadata              ✔ 1 passing
  fees                  ✔ 1 passing
  pause                 ✔ 1 passing
  pagination            ✔ 1 passing

  18 passing
```

---

## Frontend

Built on **Next.js 14**, **wagmi v2**, **viem v2**, **RainbowKit v2**. The
aesthetic is editorial — a financial newspaper crossed with a stablecoin L1:
serif display type, monospace numerals, halftone textures, restrained color,
light + dark themes.

### Highlights

- Live activity feed pulled directly from `DonationReceived` events
- Marquee ticker streaming real onchain donations across **both ledgers** (USDC + EURC)
- Live ARC block height in the masthead
- ENS resolution for every address (via mainnet read transport — no chain switch)
- Per-address Jazzicon avatars (deterministic, no external service)
- 40-segment goal progress with milestone ticks
- Search typeahead with fuzzy matching on title, body, and category
- Top supporters leaderboard (per campaign + global, normalized across currencies)
- Onchain comments section per campaign (separate, immutable contract)
- Opt-in anonymous donations (soft UI privacy today; ready for ARC's ArcaneVM)
- Editorial publishing experience at `/new` with a side-by-side donor preview and currency selector (USDC / EURC)
- Personal dashboard at `/me` (campaigns started + donations across both ledgers)
- Auto-generated favicon, Apple touch icon, and OG share image
- Mobile-friendly responsive layout
- `prefers-reduced-motion` respected

---

## Brand identity

The mark is a **19th-century editorial asterism** — eight hairline arms with
a pinned compass-pivot center. One arm is rendered in warm tan/gold (the
brass slug) as a single concession to color, like a wood-type composition
with one ornament dropped in.

Conceptually: every donation is a footnote on the public ledger. The
asterisk says, "this matters; see record."

The mark is drawn from geometry, not raster: a single React `Logo`
component drives the in-app mark, the favicon, the iOS icon, the OG share,
and every static export. Tweaking the geometry once in
[`brand/export-brand.mjs`](brand/export-brand.mjs) and running `npm run
brand` regenerates every asset (SVG, 7 sizes, light + dark variants).

---

## Tech stack

| Layer | Tech |
|---|---|
| Contracts | Solidity 0.8.24 · Hardhat · OpenZeppelin |
| Network | ARC Testnet (Chain ID 5042002, EVM Prague) |
| Frontend | Next.js 14 (App Router) · TypeScript · TailwindCSS |
| Web3 | wagmi v2 · viem v2 · RainbowKit v2 |
| Motion | Framer Motion |
| Type | Fraunces · Inter Tight · JetBrains Mono |
| Icons | Lucide |
| Hosting | Vercel |

---

## Local development

```bash
# 1. Install (monorepo: contracts + frontend)
npm install

# 2. Compile contracts and run tests
npm --workspace contracts run compile
npm --workspace contracts run test

# 3. Configure deployer keys (already provisioned for the demo)
cp contracts/.env.example contracts/.env
# fill in PRIVATE_KEY etc.

# 4. Deploy to ARC testnet
npm run deploy:contracts

# 5. Seed 8 demo campaigns
npm run seed:contracts

# 6. Run the frontend
npm run dev
# → http://localhost:3000
```

The deployment script writes a record to `contracts/deployments/<network>.json`
and mirrors it to `frontend/lib/deployment.json` so the UI picks up the
contract address automatically.

### Environment variables

`contracts/.env` (Hardhat — gitignored):

```ini
PRIVATE_KEY=0x...
ARC_TESTNET_RPC_URL=https://rpc.testnet.arc.network
DEFAULT_FEE_BPS=200
```

`frontend/.env.local` (Next.js — safe to commit):

```ini
NEXT_PUBLIC_CONTRACT_ADDRESS=0xB8B661cF8D0842EAe6d811266b013E70c26DA2CD
NEXT_PUBLIC_CHAIN_ID=5042002
NEXT_PUBLIC_RPC_URL=https://rpc.testnet.arc.network
NEXT_PUBLIC_EXPLORER_URL=https://testnet.arcscan.app
NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID=...  # get one at cloud.walletconnect.com
```

---

## Deploy to Vercel

```bash
cd frontend
vercel
# Set the NEXT_PUBLIC_* vars in the Vercel dashboard.
```

The build is standard Next.js — no special config needed beyond the env vars
above and the `frontend` working directory.

---

## What's live today

- 8 demo campaigns spanning humanitarian, medical, public good, creators,
  education, and emergency response
- Real donations onchain demonstrating the full flow
- Search, category, status, and sort filters
- Live block height + activity feed updating every few seconds
- Light + dark theme with persistent toggle
- Full publishing flow (create → donate → withdraw → refund) end-to-end

---

## License

[MIT](LICENSE)
