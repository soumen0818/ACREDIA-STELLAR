<div align="center">
  <img src="frontend/public/logo.png" alt="Acredia Logo" width="150" />
  
  # ACREDIA
  ### Blockchain-Based Academic Credential Verification System
  
  *Secure, Transparent, and Tamper-Proof Educational Credentials on Stellar Network*

![Next.js](https://img.shields.io/badge/Next.js_16-000000?style=for-the-badge&logo=next.js)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript)
![Soroban](https://img.shields.io/badge/Soroban-393939?style=for-the-badge&logo=stellar)
![Stellar](https://img.shields.io/badge/Stellar_Network-05192E?style=for-the-badge)
![Supabase](https://img.shields.io/badge/Supabase-3ECF8E?style=for-the-badge&logo=supabase)

---

### 🎯 Built on Stellar Network

**Cost-effective transactions** • **Fast settlement** • **Decentralized infrastructure** • **Native Soroban contracts**

[🌐 Stellar Network](https://stellar.org) | [📊 Stellar Expert Explorer](https://stellar.expert) | [💧 Get Test XLM](https://laboratory.stellar.org/)

**[🌐 Live app (Stellar testnet)](https://acredia-stellar.vercel.app/)**

[Product Vision](docs/product/vision.md) · [Architecture](docs/architecture.md) · [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md)

</div>

---

## 📑 Table of Contents

- [Overview](#-overview)
- [Screenshots & Demo](#-screenshots--demo)
- [Why Stellar Network](#-why-stellar-network)
- [The Problem](#-the-problem)
- [Our Solution](#-our-solution)
- [Who Benefits](#-who-benefits)
- [Key Features](#-key-features)
- [Smart Contracts](#-smart-contracts)
- [Technology Stack](#-technology-stack)
- [Testing Strategy](#-testing-strategy)
- [System Architecture](#-system-architecture)
- [How It Works](#-how-it-works)
- [Getting Started](#-getting-started)
- [Environment Setup](#-environment-setup)
- [Usage Guide](#-usage-guide)
- [Project Structure](#-project-structure)
- [Documentation](#-documentation)
- [Contributing](#-contributing)

---

## 🌟 Overview

**Acredia** is a decentralized platform that transforms how academic credentials are issued, stored, and verified. Built on the **Stellar network** — designed for fast, low-cost, globally accessible transactions — Acredia combines a Soroban smart contract, private credential storage, and a modern web app to eliminate credential fraud, cut verification time from days to seconds, and give students lifetime ownership of their records.

> **Vision.** The trust layer for academic credentials: institutions issue tamper-proof credentials, students own them for life, and anyone verifies them in seconds — for free.
>
> For the full product vision, personas, differentiators, and business model, see **[docs/product/vision.md](docs/product/vision.md)**.

### Why Acredia?

Traditional paper-based or centralized digital credentials suffer from:

- Easy forgery and tampering
- Time-consuming verification processes
- Risk of loss or damage
- Limited accessibility
- Centralized control and single points of failure

Acredia solves these problems by creating **immutable, blockchain-verified credentials** that are:

- ✅ Permanent and tamper-proof
- ✅ Instantly verifiable
- ✅ Decentralized and censorship-resistant
- ✅ Verifiable from any device, anywhere — no account, no app
- ✅ Privacy-preserving with student control

> **Verifying** a credential works on any device with a browser. **Connecting a
> wallet** to issue or claim one has device requirements today — see
> [Connecting on a phone](#connecting-on-a-phone).

---

## 📸 Screenshots & Demo

> 🎬 **Demo video (≈4 min, end to end):** _link coming soon_

Captured from a local run on Stellar Testnet with real on-chain transactions
(issuer authorization, issuance, batch issuance and revocation signed with Albedo).

### Verify and share (public)

| Verify by token ID | Shared credential (holder's link) |
| --- | --- |
| <img src="docs/screenshots/verify.png" alt="Credential verification result" /> | <img src="docs/screenshots/shared-credential.png" alt="Shared credential page" /> |
| **Landing page** | **Verified issuer registry** |
| <img src="docs/screenshots/landing.png" alt="Landing page" /> | <img src="docs/screenshots/issuers.png" alt="Verified issuer registry" /> |

### Institution console

| Overview | Issue a credential |
| --- | --- |
| <img src="docs/screenshots/institution-overview.png" alt="Institution overview" /> | <img src="docs/screenshots/issue-credential.png" alt="Issue credential form" /> |
| **Issued credentials** | **Student roster** |
| <img src="docs/screenshots/issued-credentials.png" alt="Issued credentials list" /> | <img src="docs/screenshots/students.png" alt="Student roster" /> |
| **Team** | **Analytics** |
| <img src="docs/screenshots/team.png" alt="Team members" /> | <img src="docs/screenshots/analytics.png" alt="Analytics" /> |

### Student and admin

| Student: my credentials | Admin: overview |
| --- | --- |
| <img src="docs/screenshots/student-credentials.png" alt="Student credentials" /> | <img src="docs/screenshots/admin-overview.png" alt="Admin overview" /> |

<details>
<summary><strong>Admin: institutions</strong></summary>

<img src="docs/screenshots/admin-institutions.png" alt="Admin institutions list" />

</details>

### Mobile

| Landing | Verify | Shared credential |
| --- | --- | --- |
| <img src="docs/screenshots/mobile-landing.png" alt="Mobile landing" width="260" /> | <img src="docs/screenshots/mobile-verify.png" alt="Mobile verification" width="260" /> | <img src="docs/screenshots/mobile-shared-credential.png" alt="Mobile shared credential" width="260" /> |
| **Student credentials** | **Institution overview** | **Issued credentials** |
| <img src="docs/screenshots/mobile-student-credentials.png" alt="Mobile student credentials" width="260" /> | <img src="docs/screenshots/mobile-institution-overview.png" alt="Mobile institution overview" width="260" /> | <img src="docs/screenshots/mobile-issued-credentials.png" alt="Mobile issued credentials" width="260" /> |

---

## 🚀 Why Stellar Network?

Acredia is built on **Stellar Network**, a decentralized network focused on providing financial inclusion and fast, low-cost transfers of assets globally:

### Key Benefits

**💰 Cost-Effective Transactions**

- Minimal transaction fees (less than a cent)
- Makes credential issuance affordable for educational institutions worldwide
- Students can claim credentials without significant costs

**⚡ Fast Settlement**

- Transaction finality in 3-5 seconds
- Instant credential verification
- Improved user experience with near-instant confirmations

**🌍 Global Reach & Accessibility**

- Designed for global financial inclusion
- Works on low-bandwidth connections
- Accessible from anywhere in the world

> These describe the **Stellar network**. What Acredia's own interface supports
> on a given device is a separate question — see
> [Connecting on a phone](#connecting-on-a-phone), which is honest about the
> current mobile limits (ACREDIA-STELLAR#4).

**🔒 Decentralized Infrastructure**

- No single point of failure
- Community-run validator network
- Battle-tested since 2014

**♻️ Energy Efficient**

- Minimal energy consumption
- Uses consensus algorithm designed for efficiency
- Supports sustainable applications

### Network Details

- **Stellar Public Network**: Production network (Network ID: Public Global Stellar Network)
- **Stellar Testnet**: Testing environment with test XLM faucet
- **Block Explorer**: [Stellar Expert](https://stellar.expert)
- **RPC/API Endpoints**: Horizon API for reliable connections
- **Native Currency**: XLM (Lumens)

**Smart Contracts**: Soroban - Stellar's smart contract platform built on Rust

---





## 🎯 The Problem

The current academic credential system faces critical challenges:

1. **Credential Fraud**: Fake degrees and certificates cost employers billions annually
2. **Slow Verification**: Manual verification takes days or weeks
3. **Institutional Dependency**: Students rely on institutions to provide transcripts
4. **Data Loss**: Physical documents can be lost, damaged, or destroyed
5. **Privacy Concerns**: Sharing full credentials when only partial verification is needed

---



## 💡 Our Solution Is

Acredia creates a **three-layer verification system** powered by Stellar Network:

1. **Blockchain Layer**: Immutable credential records on Stellar Network using Soroban smart contracts
2. **Storage Layer**: Credential content and documents in private storage (Supabase Postgres and Storage), anchored on-chain by their hash
3. **Database Layer**: Fast querying and indexing via Supabase

This architecture ensures credentials are:

- **Permanent**: Stored on blockchain forever
- **Cost-Effective**: Minimal transaction fees on Stellar Network make issuance affordable
- **Fast**: Near-instant transaction settlement
- **Verifiable**: Instant verification via token ID or QR code
- **Decentralized**: No single point of failure
- **Detailed**: Subject-wise marks, grades, and complete academic records
- **Accessible**: Students own their credentials via blockchain accounts

---

## 👥 Who Benefits

Acredia connects four roles around a single, shared source of truth. See the
[Usage Guide](#-usage-guide) for detailed walkthroughs and
[`docs/product/vision.md`](docs/product/vision.md) for the full product vision, personas, and business model.

| Role | What they get | How they use it |
|---|---|---|
| **🏛 Institutions** (universities, colleges, bootcamps, cert bodies) | Fraud-proof credentials and near-zero verification overhead. | 1. Get provisioned by an Acredia admin and accept your invite → 2. Connect a Stellar wallet → 3. Fill the issuance form (student, degree, subjects, document) → 4. Sign the transaction to anchor the credential's hash on-chain; the document is stored privately. Revoke anytime. |
| **🎓 Students / graduates** | Lifelong, portable ownership of their achievements. | 1. Receive an invite from your institution and link a wallet → 2. Receive credentials directly in the dashboard → 3. Share a verification link or QR code with employers → 4. Export/download the credential whenever needed. |
| **✅ Verifiers** (employers, ATS, admissions) | Instant, free authenticity checks. | 1. Open the shared link or scan the QR (or enter a token ID) on `/verify` → 2. See authenticity, revocation status, and credential details in seconds — **no account required**. |
| **🛡 Admins / operators** | Governance of who can be trusted to issue. | 1. Provision institutions and issue invite links → 2. Authorize legitimate issuers on-chain → 3. Monitor issuance/verification statistics. |

---

## ⚡ Key Features

### For Students

- **Digital Wallet**: Receive credentials as NFTs in your wallet
- **Instant Access**: View all credentials anytime, anywhere
- **Easy Sharing**: Generate QR codes or shareable verification links
- **Subject Details**: Access complete subject-wise marks and grades
- **Lifetime Ownership**: Credentials stored permanently on blockchain

### For Institutions

- **Simple Issuance**: Issue credentials with an intuitive web interface
- **Subject-Wise Records**: Add detailed marks, grades, and performance data
- **Batch Processing**: Upload credentials for multiple students
- **Blockchain Verification**: Each credential is verifiable on-chain
- **Authorization Control**: Admin-approved issuer system
- **Team Management**: Invite colleagues as owners, issuers or viewers yourself, so issuance never depends on one person

### For Verifiers (Employers/Universities)

- **Instant Verification**: Verify credentials in seconds via token ID or QR code
- **Blockchain Proof**: Direct links to blockchain transactions
- **Complete Details**: View student information, institution, marks, and grades
- **No Login Required**: Public verification page accessible to anyone
- **Tamper-Proof**: Impossible to forge or modify credentials
- **Embeddable Widget**: A "Verify with Acredia" button for careers pages and ATS platforms — see the [integration guide](docs/integrations/verify-widget.md)

### For Administrators

- **Authorization Management**: Approve institutions to issue credentials
- **System Statistics**: Real-time dashboard with credential counts
- **Contract Ownership**: Full control over smart contract parameters
- **Security**: Only contract owner can authorize new issuers

---

## 📜 Smart Contracts

Acredia uses a single unified Soroban smart contract, `AcrediaCredential`, written in Rust and deployed on the **Stellar network**.

### ✅ AcrediaCredential Contract — Live on Testnet

> **Contract ID**: `CD3NAUTBD5JXFNJVB7DGJW2ALLLEEYBYC5PQ3IQIL7JSSGBDL2VZOY4U`
> **Network**: Stellar Testnet  
> **Owner**: `GDKEG4EDTV3PPSQ7T7QNPYFHAEYRVYGQ665DYKKNI6ACE3HZCD6COCRO` (2-of-3 multisig account)  
> **Deployed**: 2026-10-30 (Phase 0 contract: hash-only storage, optional expiry, typed events)
> **Explorer**: [View on Stellar Expert ↗](https://stellar.expert/explorer/testnet/contract/CD3NAUTBD5JXFNJVB7DGJW2ALLLEEYBYC5PQ3IQIL7JSSGBDL2VZOY4U)

The owner was set atomically by the contract's constructor at deployment. Any
owner action needs two of its three signers. See the
[deployment record](docs/deployments/2026-10-30-testnet.md) for the WASM hash
and transaction evidence. The previous testnet contract (`CD7WU5XRV4KDGKMLDB2IYSCRMMH5FEM45XI235XEFAO6AS2TS7BPSIZH`) is retired:
its owner key was lost.

This single contract replaces two separate EVM contracts (CredentialNFT + CredentialRegistry) with one unified Soroban contract written in Rust. Additionally, it features upgraded Next.js boundary protection to bypass `@stellar/stellar-sdk` object coercions on the browser.

**Purpose**: Issue, store, and verify academic credentials on Stellar Network

**Key Features**:

- Authorization system — only admin-approved institutions can issue credentials
- Immutable on-chain credential hashes, with content and documents held privately
- Credential lookup by token ID or SHA-256 hash
- Issuer revocation plus a distinct, auditable owner override for compromised issuer incidents
- Timestamp-based issuance records via `env.ledger().timestamp()`

**Contract Functions** (`contracts/src/lib.rs`):

| Function | Access | Description |
|---|---|---|
| `__constructor(owner)` | Deploy time | Sets the owner atomically with deployment (there is no `initialize`) |
| `get_owner()` / `get_pending_owner()` | Public | Current owner and any proposed successor |
| `transfer_owner(new_owner)` → `accept_owner()` | Owner, then new owner | Two-step ownership handover |
| `authorize_issuer(issuer)` / `revoke_issuer(issuer)` | Owner only | Grant or remove issuance rights (idempotent) |
| `is_authorized_issuer(issuer)` | Public | Check if an address may issue |
| `set_issuer_profile(issuer, name, profile_uri)` / `get_issuer_profile(issuer)` | Issuer / Public | Public issuer display profile |
| `issue_credential(student, issuer, credential_hash, expires_at)` | Authorized issuer | Record a credential hash with optional expiry; returns `token_id` |
| `batch_issue_credential(issuer, credentials)` | Authorized issuer | Issue several credentials in one transaction |
| `revoke_credential(token_id, issuer)` | Issuing issuer | Revoke a credential it issued |
| `admin_revoke_credential(token_id)` | Owner only | Audited override for a compromised issuer |
| `get_credential(token_id)` / `verify_credential(credential_hash)` | Public | Look up by token ID or by SHA-256 hash |
| `is_revoked(token_id)` / `credential_status(token_id)` | Public | Revocation flag / `Valid`, `Revoked`, `Expired` or `NotFound` |
| `total_credentials()` | Public | Credentials ever issued |
| `bump_credential(token_id)` | Anyone | Extend a credential's storage TTL (used by the TTL keeper) |
| `pause()` / `unpause()` / `is_paused()` | Owner / Public | Emergency stop for state changes |
| `propose_upgrade(hash)` → `upgrade(hash)`, `cancel_upgrade()`, `get_pending_upgrade()` | Owner only | Timelocked Wasm upgrade |
| `get_storage_version()` / `migrate()` | Public / Owner | Storage schema version and migration |

**Storage Architecture**:
- `instance` storage: `Owner`, `PendingOwner`, `NextTokenId`, `Paused`, `PendingUpgrade`, `StorageVersion` (contract-wide state that lives with the instance)
- `persistent` storage: `Authorized(Address)`, `Credential(u64)`, `HashIndex(BytesN<32>)` (hash → token ID), `IssuerProfile(Address)`, `TotalCredentials`
- Persistent entries need their TTL extended to stay live; the `/api/cron/ttl-keeper` job calls `bump_credential`.
- No credential content or document link is stored on-chain: only the hash, holder, issuer, issue time and optional expiry.

### Stellar Testnet Deployment (Active)

**Network**: Stellar Testnet  
**RPC Endpoint**: `https://soroban-testnet.stellar.org`  
**Horizon API**: `https://horizon-testnet.stellar.org`  
**Block Explorer**: [Stellar Expert (Testnet)](https://stellar.expert/explorer/testnet)

### Stellar Mainnet (Deferred — testnet now, mainnet later)

Acredia is **production-ready on Stellar testnet today**. Mainnet is deliberately **not yet enabled**.

The application is built so the move is a **configuration switch**
(`NEXT_PUBLIC_STELLAR_NETWORK` + contract addresses) rather than a rewrite — but
configuration is not the only gate. Four blockers remain, and they are
governance and operational rather than code:

| Blocker | Status |
|---|---|
| Independent smart-contract audit | ❌ Not started |
| Contract owner key custody (multisig / HSM) | ❌ Not decided |
| Credential TTL keeper (funded + monitored) | ⚠️ Partial |
| Distributed rate limiting provisioned | ⚠️ Not provisioned |

**Current readiness: 5 of 11 areas complete.** The full, honest breakdown —
what is finished, what is not, and the exact cutover procedure — is in
**[docs/mainnet-readiness.md](docs/mainnet-readiness.md)**.
Operational runbooks (POC handover, recovery links, wallet changes) are in
**[docs/support-procedures.md](docs/support-procedures.md)**.

> **Safety rail:** a deployment configured for mainnet while still pointing at a
> known testnet contract **will refuse to boot**. This is intentional. Unsafe
> configuration fails loudly; merely-missing configuration degrades gracefully.

Mainnet endpoints, for reference:

**Network**: Stellar Public Network  
**RPC Endpoint**: `https://mainnet.sorobanrpc.com`  
**Horizon API**: `https://horizon.stellar.org`  
**Block Explorer**: [Stellar Expert](https://stellar.expert/explorer/public)

### 🔍 Smart Contract Verification Links (Important!)

All deployments, metadata hashes, and transaction executions can be publicly verified directly on the Stellar ledger explorer:

1. **Main Contract Viewer**: [AcrediaCredential Testnet Explorer ↗](https://stellar.expert/explorer/testnet/contract/CD3NAUTBD5JXFNJVB7DGJW2ALLLEEYBYC5PQ3IQIL7JSSGBDL2VZOY4U)
2. **Owner Account (multisig)**: [Stellar Account Overview ↗](https://stellar.expert/explorer/testnet/account/GDKEG4EDTV3PPSQ7T7QNPYFHAEYRVYGQ665DYKKNI6ACE3HZCD6COCRO)
3. **Soroban RPC Instance**: `https://soroban-testnet.stellar.org`

> **⚠️ Important**: Always verify contract IDs on Stellar Expert before interacting with them. Never trust addresses from unofficial sources.

---

## 🛠 Technology Stack

| Layer | Technology | Purpose |
|---|---|---|
| **Frontend** | Next.js 16 (App Router), React 19, TypeScript | Web app + server API routes |
| **UI / styling** | Tailwind CSS v4, Radix UI, Lucide | Design system, accessible primitives, icons; motion is CSS-only |
| **Auth** | Supabase Auth | Email/password sessions and JWTs |
| **Wallet** | Stellar Wallets Kit (`@creit.tech/stellar-wallets-kit`) | Multi-wallet connection & transaction signing — see [Supported wallets](#supported-wallets) |
| **Smart contract** | Rust + Soroban SDK | `AcrediaCredential` — issuance, authorization, revocation |
| **Blockchain** | Stellar (testnet) · Soroban RPC · Horizon | Ledger, contract calls, network queries |
| **Client SDK** | `@stellar/stellar-sdk` | Build / simulate / submit transactions, read contract state |
| **Storage** | Supabase Storage (private bucket) | Credential documents, served only through short-lived signed links |
| **Database** | Supabase (PostgreSQL) + Row Level Security | Off-chain index: profiles, credentials, verification logs |
| **Testing** | Vitest, Cargo test, `@vitest/coverage-v8` | Frontend, contract, and coverage |
| **Tooling** | npm, ESLint, Prettier, Stellar CLI, GitHub Actions | Dev, lint/format, deploy, CI |

---

## 👛 Supported wallets

Acredia connects through [Stellar Wallets Kit](https://github.com/Creit-Tech/Stellar-Wallets-Kit),
with nine registered wallets. The table describes SDK capabilities; real-wallet
acceptance evidence is still pending in [the test matrix](frontend/tests/TEST_STRATEGY.md#per-wallet-verification-matrix).
Verification is public and requires no wallet. A
credential platform promises lifelong access; requiring one specific browser
extension would have put a ceiling on who that promise applies to
(ACREDIA-STELLAR#272).

| Wallet | Connect & sign transactions | Sign messages (`/claim`) |
| --- | :---: | :---: |
| [Varial](https://varialwallet.com) (formerly Freighter) | ✅ | ✅ |
| [xBull](https://xbull.app/) | ✅ | ✅ |
| [Lobstr](https://lobstr.co/) | ✅ | ✅ |
| [Hana](https://hanawallet.io/) | ✅ | ✅ |
| [Klever](https://klever.io/) | ✅ | ✅ |
| [OneKey](https://onekey.so/) | ✅ | ✅ |
| [Bitget Wallet](https://web3.bitget.com/) | ✅ | ✅ |
| [HOT Wallet](https://hot-labs.org/) | ❌ disabled in this release | ❌ disabled |
| [Albedo](https://albedo.link/) | ✅ | ❌ not supported by the wallet |
| [Rabet](https://rabet.io/) | ✅ | ❌ not supported by the wallet |

**About the `/claim` column.** Claiming a credential issued to a wallet you own
works by signing a short message to prove control of that wallet. Albedo and
Rabet do not implement message signing, so Acredia detects that on connect and
says so up front instead of letting you fill in the form and fail at the last
step. The nine registered SDK modules expose transaction signing; the
per-wallet live acceptance matrix remains pending.

HOT Wallet is excluded from the chooser: the installed Kit module reports
mainnet unconditionally and requires browser `global`/`Buffer` polyfills. Its
signing calls do not forward the requested network passphrase. Re-enable it only
after network, runtime and real signing checks pass. Old HOT selections are cleared.

### Connecting on a phone

**Verifying** a credential works on any device — it is a public page, no wallet
and no account needed. **Connecting a wallet** is where the device matters, and
we would rather state the limit than let a student discover it at the last step
(ACREDIA-STELLAR#4).

Seven of the nine registered wallets above are desktop browser extensions, so they cannot be
reached from a mobile browser at all. Measured in emulated mobile Chromium
(iPhone 12, Pixel 5, 360px Android), the wallets that *report* themselves
available on a phone are xBull, Albedo and HOT Wallet — and of those only Albedo
actually works, because the other two report `true` unconditionally.

| On a phone, can you… | Today |
| --- | --- |
| Verify a credential | ✅ Yes — any browser, no wallet |
| View credentials in your dashboard | ✅ Yes — email + password sign-in |
| Connect a wallet | ⚠️ Only with WalletConnect configured, or Albedo |
| Claim a credential (`/claim`) | ⚠️ Needs WalletConnect — Albedo cannot sign messages |
| Issue or revoke | 💻 Desktop recommended |

**WalletConnect is the fix**, and it is implemented — the student scans a QR with
a wallet app (Lobstr, Hana) and signs there. It needs one deployment setting:

```bash
# from https://cloud.reown.com — free
NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID=your_project_id
NEXT_PUBLIC_SITE_URL=https://your-domain.example   # shown in the wallet on approval
```

Without that id the module is not registered at all — no broken entry in the
list — and mobile users get an honest explanation of their options instead of an
instruction to install a desktop extension on a phone. Set it and the QR option
appears with no code change.

Adding a wallet is a change in one file:
[`frontend/src/lib/wallet/adapter.ts`](frontend/src/lib/wallet/adapter.ts).
Nothing else in the codebase may import a wallet library, and that is enforced
by both ESLint and a test — see
[Wallet integration](docs/architecture.md#wallet-integration) for why.

---

## 🧪 Testing Strategy

Acredia employs a layered testing methodology across the smart contract, the frontend, and the Stellar SDK integration.

### 1. Smart Contract Constraints (Rust)
- **DataKey Validation**: Utilizing `#[contracttype]` enumerations rigorously enforces that unique contract state keys are tightly managed off-ledger, avoiding standard library allocation exceptions (`no_std`) required by Soroban.
- **Address Validation**: Hardened validation ensuring `symbol_short!` usage keeps within maximum string lengths, confirming valid G-Type Stellar identities.

### 2. Frontend Validation & Logic (Vitest)
Comprehensive unit testing utilizing `vitest` covering all utility logic natively on the UI structure:
- **Ledger Identity Matching**: `isValidAddress` accurately verifies if a 55-character string matches the absolute Stellar Ledger Public pattern (`^G[A-Z2-7]{54}$`).
- **State Transition Machine**: Business-logic evaluations (`getNextStatus`) verifying strict one-way credential progression: _Draft ➔ Pending_Issuance ➔ Issued ➔ Revoked_. Hard-coded safety blocks malicious regression.
- **Malicious Payload Defense**: Dynamic testing blocking inputs containing short strings, missing public keys, or invalid empty object injections before the transaction reaches the wallet prompt.

### 3. Edge-case SDK Resiliency (Implemented)
- **Cross-wallet response normalisation**: Wallets disagree about what a signature *is* — a base64 string, a `Uint8Array`, or (Bitget) lowercase hex. The wallet adapter normalises every response to one shape, so the rest of the app never guesses and a wrong guess cannot show up as a "rejected" claim.
- **RPC Parsing Fallback**: Strict bypasses for parsing `xdr.ScVal` primitives (like booleans) ensuring boolean RPC responses (e.g., `is_authorized_issuer`) do not crash if executed directly through client-side Javascript prototype boundaries.
- **Zero-Balance Accounts**: The simulation explicitly constructs dummy `Account` sequences (e.g., Sequence "0") to ensure read-only blockchain queries execute gracefully even if the user connects an unfunded `0 XLM` wallet.

---

## 🏗 System Architecture

```mermaid
graph TD
    U["Student · Institution · Verifier"]
    FE["Next.js App (React 19)"]
    FW["Stellar Wallet (Varial, xBull, Lobstr, …)"]
    API["Next.js API Routes"]
    AUTH["Supabase Auth"]
    DB[("Supabase Postgres + RLS")]
    ST[("Supabase Storage (private)")]
    SC["AcrediaCredential (Soroban)"]
    L[("Stellar Ledger")]

    U --> FE
    FE --> AUTH
    FE --> FW
    FE --> API
    FE -->|"read / verify (RPC)"| SC
    FW -->|"sign issue / revoke tx"| SC
    API --> DB
    API --> ST
    API -->|"status reads (RPC)"| SC
    SC --> L

    style FE fill:#0ea5e9,color:#fff
    style SC fill:#f59e0b,color:#000
    style ST fill:#8b5cf6,color:#fff
    style DB fill:#10b981,color:#fff
    style AUTH fill:#10b981,color:#fff
```

> **Deeper dive:** see [`docs/architecture.md`](docs/architecture.md) for component responsibilities and the full issue / verify / revoke data flows, [`docs/verifiable-credentials.md`](docs/verifiable-credentials.md) for the W3C Verifiable Credential / Open Badges 3.0 metadata schema, field mapping, and a third-party verification recipe.

**Data flow (summary)**
- **Issue:** institution fills the form → the document goes to a private storage bucket and its SHA-256 is recorded in the credential (a W3C VC / Open Badges 3.0 document) → SHA-256 hash computed over the canonical payload → issuer signs `issue_credential(student, issuer, hash, expires_at)` in their wallet → only the hash is written on-chain; the credential is stored privately and indexed in Postgres.
- **Verify by token ID:** anyone opens `/verify` (token/QR) → the app reads the credential's status from the contract via Soroban RPC → shows issuer, dates and valid / revoked / expired, nothing personal; a privacy-safe entry is recorded in `verification_logs`.
- **Share:** the student shares `/credentials/<share-token>` → the app re-hashes the stored credential, checks it against the on-chain hash, and shows its details; the viewer's browser checks the document against its anchored SHA-256.
- **Revoke:** the original issuer signs `revoke_credential(token_id, issuer)` → the on-chain record is flagged revoked (still readable, so verifiers see "revoked" not "missing") → the index is updated.

### Architecture Layers

1. **Presentation Layer**: User interfaces for students, institutions, and verifiers
2. **Application Layer**: Business logic, authentication, and API routes
3. **Blockchain Layer**: Smart contracts deployed on Stellar Network using Soroban for decentralized transaction processing
4. **Storage Layer**: Private Supabase Storage for credential documents; only hashes go on-chain
5. **Database Layer**: Supabase for fast queries and off-chain indexing with Row Level Security

### Why This Architecture?

**Global Reach**: Stellar Network's infrastructure is designed for global financial inclusion and accessibility

**Cost-Efficiency**: Minimal transaction fees on Stellar Network make the system economically viable for educational institutions worldwide

**Security**: Multi-layer approach ensures data integrity - blockchain for immutability, hashes that bind private content to the ledger, and Supabase for access control

**Performance**: Fast transaction settlement on Stellar Network provides excellent user experience

---

## 🔄 How It Works

### Credential Issuance Flow

```mermaid
sequenceDiagram
    participant Institution
    participant Frontend
    participant Storage as Private Storage
    participant Blockchain
    participant Database

    Institution->>Frontend: Enter credential details + document
    Frontend->>Storage: Upload document (private bucket)
    Storage-->>Frontend: Path + SHA-256
    Frontend->>Frontend: Build credential, hash canonical payload
    Frontend->>Blockchain: issue_credential(student, issuer, hash, expires_at)
    Blockchain-->>Frontend: Token ID
    Frontend->>Database: Store credential + share token
    Database-->>Frontend: Success
    Frontend-->>Institution: Credential issued successfully
```

### Verification Flow

```mermaid
sequenceDiagram
    participant Verifier
    participant Frontend
    participant Database
    participant Blockchain

    alt Token ID (status only)
        Verifier->>Frontend: Enter token ID or scan QR
        Frontend->>Blockchain: get_credential, is_revoked, is_authorized_issuer
        Blockchain-->>Frontend: Issuer, dates, status
        Frontend-->>Verifier: Valid / revoked / expired
    else Share link (details)
        Verifier->>Frontend: Open /credentials/<share-token>
        Frontend->>Database: Stored credential
        Frontend->>Blockchain: On-chain hash and status
        Frontend->>Frontend: Re-hash and compare
        Frontend-->>Verifier: Verified details + document check
    end
```

### Step-by-Step Process

#### For Institutions (Issuing Credentials)

1. **Connect Wallet**: Institution connects authorized wallet (Stellar account)
2. **Choose the Student**: Pick them from the roster (name, email and wallet fill in), or enter them and add them to the roster at review
3. **Add Academic Data**: Degree, major, GPA, issue date
4. **Add Subject Marks**: Subject name, marks obtained, maximum marks, grade
5. **Store Privately**: The document goes to private storage and its SHA-256 into the credential
6. **Record on Blockchain**: The contract records the credential's hash (and optional expiry) on Stellar
7. **Database Record**: System creates searchable database entry
8. **Confirmation**: Student receives credential on Stellar blockchain

#### For Students (Viewing Credentials)

1. **Login**: Authenticate with email or wallet
2. **Dashboard**: View all issued credentials from Stellar
3. **Details**: Click credential to see complete information stored on Stellar blockchain
4. **Share**: Generate a QR code or share link; only people you give it to can see the details
5. **Download**: Export credential details or share blockchain proof from Stellar Expert

#### For Verifiers (Checking Credentials)

1. **Access**: Navigate to public verification page (no login required)
2. **Input**: Enter credential token ID or scan QR code
3. **Verification**: System reads the credential's status from the Stellar contract
4. **Results**: A token ID shows issuer, dates and status; the holder's share link shows the full details, checked against the on-chain hash
5. **Confirmation**: Verify authenticity via Stellar Expert blockchain explorer link

---

## 🚀 Getting Started

### Clean Clone Quick Start

Use npm for the frontend. This repository commits `frontend/package-lock.json`, and CI installs with `npm ci`.

From a fresh clone:

```powershell
git clone https://github.com/soumen0818/ACREDIA-STELLAR.git
cd ACREDIA-STELLAR\frontend
npm ci
Copy-Item .env.local.example .env.local
npm run dev
```

Then fill `frontend\.env.local`, run the Supabase SQL scripts listed below, and open [http://localhost:3000](http://localhost:3000).

> **TL;DR**: Install prerequisites, clone the repo, run `npm ci` in `frontend`, copy `frontend/.env.local.example`, run the two Supabase SQL scripts, and start `npm run dev`. Deploy the contract only if you changed contract code or need a fresh contract ID.

### Prerequisites

Before you begin, ensure you have the following installed:

- **Node.js** (v20 recommended; v18 minimum) - [Download](https://nodejs.org/)
- **npm** (bundled with Node.js) - this repo includes `frontend/package-lock.json`
- **Git** - [Download](https://git-scm.com/)
- **Stellar CLI** - [Install Guide](https://developers.stellar.org/docs/build/guides/cli/install)
- **Rust** (for Soroban contracts) - [Install](https://www.rust-lang.org/tools/install)
- **Test XLM Tokens** - Get from [Stellar Testnet Faucet](https://laboratory.stellar.org/)

### Installation

1. **Clone the Repository**

```powershell
git clone https://github.com/soumen0818/ACREDIA-STELLAR.git
cd ACREDIA-STELLAR
```

2. **Install Frontend Dependencies**

```powershell
cd frontend
npm ci
```

3. **Install Contract Build Toolchain**

```powershell
cd ../contracts
# Install the WASM32 build target (one-time setup)
rustup target add wasm32v1-none
# Install Stellar CLI if not already installed
cargo install --locked stellar-cli  # v30+ (soroban-sdk 30 requires it to build)
```

### Configuration

4. **Set Up Environment Variables**

Copy the canonical frontend example:

```powershell
cd ..\frontend
Copy-Item .env.local.example .env.local
```

Edit `frontend\.env.local` and replace placeholder values:

```env
# Smart Contract Addresses — Stellar Testnet (deployed 2026-10-30)
# Single unified AcrediaCredential contract (replaces separate NFT + Registry)
NEXT_PUBLIC_CREDENTIAL_NFT_CONTRACT=CD3NAUTBD5JXFNJVB7DGJW2ALLLEEYBYC5PQ3IQIL7JSSGBDL2VZOY4U
NEXT_PUBLIC_CREDENTIAL_REGISTRY_CONTRACT=CD3NAUTBD5JXFNJVB7DGJW2ALLLEEYBYC5PQ3IQIL7JSSGBDL2VZOY4U

# Stellar Network Configuration
NEXT_PUBLIC_STELLAR_NETWORK=testnet

# Supabase Configuration
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
# Server-only (set in hosting secret store for production)
SUPABASE_SERVICE_ROLE_KEY=your_supabase_service_role_key
VERIFICATION_LOG_HASH_SECRET=your_random_audit_hash_secret

# Admin access control
# Comma-separated list of emails that may access admin API routes.
# Admin accounts must be provisioned by a trusted Supabase/service-role process.
ADMIN_EMAIL_ALLOWLIST=admin@example.com

# Credential documents need no extra variables: they live in the private
# Supabase Storage bucket `credential-documents`, created by the migrations.
```

For contract deployment secrets, copy the contract example only when you are deploying:

```powershell
cd ..\contracts
Copy-Item .env.example .env
```

Then edit `contracts\.env`:

```env
STELLAR_NETWORK=testnet
STELLAR_SOURCE_ACCOUNT=deployer
STELLAR_CONTRACT_ID=
```

> **Production warning**: Keep `SUPABASE_SERVICE_ROLE_KEY`, `VERIFICATION_LOG_HASH_SECRET`, and all Stellar secret keys server-only. Never put server secrets in `NEXT_PUBLIC_*` variables, browser code, screenshots, logs, or GitHub issues.

### Database Setup

5. **Set Up Supabase Database**

Run the canonical SQL setup in your Supabase SQL Editor. Paste and run the
single consolidated file:

```
frontend/supabase/schema.sql
```

`schema.sql` creates every table, index, trigger, function and RLS policy the
app needs. **It is fully idempotent and safe to re-run** — existing objects are
skipped, missing ones are created, and no data is dropped. Run it again after
pulling changes to bring an older database up to date.

It is generated from `frontend/supabase/migrations/*.sql` (the source of truth).
After adding a migration, regenerate it with `npm run db:schema`. If you use the
Supabase CLI instead, `npx supabase db push` applies the same migrations.

### Smart Contract Deployment

The fresh testnet contract is listed in `frontend/.env.local.example` and recorded in [the deployment note](docs/deployments/2026-10-02-testnet.md). Skip this section unless you changed `contracts/src/lib.rs`, need an isolated test deployment, or are preparing a production deployment.

6. **Set Up Stellar Identity**

```powershell
# Generate a new Stellar account for deployment
stellar keys generate --network testnet deployer

# Fund the account with testnet XLM from Friendbot
stellar keys fund deployer --network testnet

# Confirm your address
stellar keys address deployer
```

7. **Build & Deploy AcrediaCredential Contract**

```powershell
cd contracts

# Step 1: Build the WASM binary
stellar contract build

# Step 2: Deploy to Stellar Testnet
stellar contract deploy \
  --wasm target/wasm32v1-none/release/acredia_stellar.wasm \
  --source deployer \
  --network testnet
# => Returns: <NEW_CONTRACT_ID>

# Step 3: Initialize the contract with your admin address
stellar contract invoke \
  --id <NEW_CONTRACT_ID> \
  --source deployer \
  --network testnet \
  -- initialize \
  --owner $(stellar keys address deployer)

# Step 4: Authorize an institution to issue credentials
stellar contract invoke \
  --id <NEW_CONTRACT_ID> \
  --source deployer \
  --network testnet \
  -- authorize_issuer \
  --issuer <INSTITUTION_STELLAR_ADDRESS>
```

**For Mainnet deployment**, this testnet example is insufficient: first add
and audit an owner-setting constructor, complete the [mainnet
checklist](contracts/MAINNET_CHECKLIST.md), and deploy the audited WASM with
the approved custody account. Do not simply change the network flag.

> **📝 Note**: The listed testnet contract is an existing deployment; changes
> to `contracts/src/lib.rs` do not update it. To test this checkout's contract
> behavior on-chain, deploy a fresh isolated testnet instance or upgrade the
> existing instance through its currently deployed upgrade interface. An
> in-place upgrade preserves the contract ID; a fresh deployment requires
> updating all app and indexer contract-ID settings. See the
> [upgrade procedure](contracts/README.md#upgrade-procedure).

### Running the Application

8. **Start the Development Server**

```powershell
cd frontend
npm run dev
```

9. **Open in Browser**

Navigate to [http://localhost:3000](http://localhost:3000)

### Production Build

```powershell
cd frontend
npm ci
npm run build
npm start
```

Before deploying to production:

- **Switch to Mainnet**: Set `NEXT_PUBLIC_STELLAR_NETWORK=mainnet` in your production environment variables to point the application to the live Stellar network.
- **Keep one network switch**: Use only `NEXT_PUBLIC_STELLAR_NETWORK` (`testnet`, `mainnet`, or `custom`). Testnet/Mainnet profiles are boot-time validated and endpoint/passphrase overrides are blocked.
- **Configure Rate Limiting**: Set `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` in your production environment to enable distributed rate limiting and caching. The public verification endpoint will fail-closed in production if this is not configured.
- **Update Contract Addresses**: Ensure `NEXT_PUBLIC_CREDENTIAL_NFT_CONTRACT` and `NEXT_PUBLIC_CREDENTIAL_REGISTRY_CONTRACT` are updated to your verified mainnet deployment IDs. (The app will fail to boot if it detects the known testnet contract on mainnet).
- Use Stellar Public Network values only after contract review and a verified mainnet deployment.
- Rotate any secret that was pasted into chat, screenshots, logs, browser code, or an issue.
- Set server-only secrets (`SUPABASE_SERVICE_ROLE_KEY`, `VERIFICATION_LOG_HASH_SECRET`, Stellar secret keys) only in the hosting provider's protected environment variables.
- Configure Custom SMTP in Supabase (Gmail SMTP or dedicated provider) to avoid built-in ~3/hour send caps and spam filtering.
- Confirm Supabase RLS is enabled and production policies come from `frontend/supabase/schema.sql`.
- Verify contract IDs on Stellar Expert before pointing users at a production environment.

See `SECRETS_ROTATION.md` for the complete key-rotation runbook and pre-commit/CI secret-scan workflow.


---

## ⚙️ Environment Setup

### Getting API Keys

#### Supabase Setup

1. Create account at [Supabase](https://supabase.com)
2. Create a new project
3. Get your project URL and anon key from Settings > API
4. Run `frontend/supabase/schema.sql` in the Supabase SQL Editor (safe to re-run at any time). It also creates the private `credential-documents` Storage bucket.

#### Email Deliverability & Custom SMTP Configuration

Acredia requires custom SMTP to avoid the strict ~3/hour send cap on Supabase's default mailer.

- **Zero-Cost Setup (Gmail SMTP):** Under **Supabase Dashboard → Project Settings → Authentication → SMTP Settings**, configure:
  * **Host:** `smtp.gmail.com` | **Port:** `587` | **Security:** `STARTTLS`
  * **User:** `<project_email>` | **Password:** `<Google App Password>`
  * **Daily Limit:** ~500 emails/day
- **Upgrade Trigger:** Migrate to a dedicated transactional provider (Resend, Postmark, SendGrid) when daily volume exceeds 300 emails or when custom sending domain SPF/DKIM/DMARC alignment is required for university firewalls.
- **Deliverability Fallback:** Admins can generate single-use, 24-hour expiring reset/invite links directly from `/admin/institutions/[id]` for direct handoff.
- **POC Handover:** Formal identity-verified handover with deactivation of prior accounts and audit logging is supported directly in the admin console.
- **Guide & Runbooks:** See [Email Configuration](docs/ops/email-configuration.md) and [POC Handover Runbook](docs/ops/poc-handover.md).

#### Stellar Account Setup

1. Create Stellar account using Stellar CLI:
   ```bash
   stellar keys generate --network testnet admin
   ```
2. Fund your account with test XLM:
   ```bash
   stellar keys fund admin --network testnet
   ```
3. Get your public key: `stellar keys address admin`
4. For testnet, fund from [Stellar Testnet Faucet](https://laboratory.stellar.org/)

### Wallet Setup for Stellar Network

1. **Install a Stellar wallet** — any of the registered wallets in
   [Supported wallets](#supported-wallets) works. Common choices:
   - [Varial](https://varialwallet.com) (formerly Freighter) — browser extension
   - [xBull](https://xbull.app/) — browser extension and web
   - [Lobstr](https://lobstr.co/) — mobile-first, with a signer extension
   - [Albedo](https://albedo.link/) — web-based, no install (cannot claim; see the table)

2. **Create or Import Wallet**:
   - Generate new Stellar keypair or import existing
   - Save your secret key securely (never share!)

3. **Configure for Testnet**:
   - Network: `Stellar Testnet`
   - Horizon API: `https://horizon-testnet.stellar.org`
   - Soroban RPC: `https://soroban-testnet.stellar.org`
   - Network Passphrase: `Test SDF Network ; September 2015`

4. **Get Test XLM Tokens**:
   - Visit [Stellar Testnet Faucet](https://laboratory.stellar.org/)
   - Click "Get Test Network Lumens"
   - Select Account ID
   - Enter your public key
   - Request 10,000 test XLM
   - Tokens arrive instantly

5. **For Mainnet Deployment** (Production):
   - Network: `Stellar Public Network`
   - Horizon API: `https://horizon.stellar.org`
   - Soroban RPC: `https://mainnet.sorobanrpc.com`
   - Network Passphrase: `Public Global Stellar Network ; September 2015`
   - Purchase XLM from exchange or use peer-to-peer transfers

---

## 📖 Usage Guide

> **Access model.** Acredia is closed and delegated: there is no public sign-up.
> Acredia admins provision institutions, institutions provision their students,
> and each new account is reached through a single-use invite link on which the
> recipient sets their own password. Credential verification at `/verify` stays
> fully public and needs no account at all.

### For Administrators

**Provisioning an Institution**

1. Navigate to Admin Dashboard > Institutions
2. Click "Add institution"
3. Enter the institution name, POC name and email, and issuer wallet address
4. Save — the institution is created as `pending` and an invite link is generated
5. Copy the invite link (it is also emailed) and send it to the POC
6. The POC opens the link and sets their own password; no Acredia staff ever sees it

Creating the record deliberately does **not** authorize the wallet on-chain —
that is the separate, owner-signed step below.

**Authorizing Institutions**

1. Connect the contract owner wallet
2. Navigate to Admin Dashboard
3. Enter institution wallet address
4. Click "Authorize Wallet"
5. Confirm blockchain transaction
6. Institution can now issue credentials

### For Institutions

**Issuing a Credential**

1. Login with your provisioned institution account
2. Go to Dashboard > Issue Credential tab
3. Find the student with **Find a student on your roster**. Their name, email and
   wallet fill in, and the credential is linked to their dashboard. Not on the
   roster yet? Fill in the fields yourself, including their email; the review
   step offers to add them to the roster before you sign.
   - Student Name
   - Student Wallet Address
   - Credential Type (Degree, Certificate, etc.)
   - Degree/Major/GPA
   - Issue Date
4. Add subjects (click "+ Add Subject"):
   - Subject Name
   - Marks Obtained
   - Maximum Marks
   - Grade (optional)
5. Click "Issue Credential" and check the review, including what happens to the roster
6. Confirm wallet transaction
7. Wait for confirmation
8. The credential is recorded on-chain against the student's wallet, and the student can share it from their dashboard

**Viewing Issued Credentials**

1. Go to Dashboard > Issued Credentials tab
2. View all credentials issued by your institution
3. See blockchain transaction hashes
4. Open each credential's document, checked against its recorded fingerprint

### For Students

**Viewing Your Credentials**

1. Login with the student account your institution provisioned for you
2. Dashboard displays all your credentials
3. Click on any credential to see:
   - Institution details
   - Credential type and dates
   - Subject-wise marks and grades
   - Overall performance statistics
   - Blockchain verification proof

**Sharing Credentials**

1. Click "Share" on any credential
2. Options:
   - Generate QR Code
   - Copy verification link
   - Share token ID
3. Recipients can verify without login

### For Verifiers (Employers/Universities)

**Verifying Credentials**

1. Go to verification page (no login required)
2. Enter credential token ID OR scan QR code
3. View complete credential details:
   - Student information
   - Issuing institution
   - Academic records
   - Subject-wise performance
   - Blockchain proof
4. Click blockchain link to verify on Stellar Expert
5. Confirm credential is authentic and not revoked on Stellar Network

---

## 📁 Project Structure

### Frontend Directory Structure

```
frontend/
├── public/
│   ├── logo.png                    # Acredia logo (320 px; masters in frontend/assets/brand/)
│   ├── favicon.ico / icon.png      # Site icons
│   └── auth-illustration.png       # Marketing illustration
├── src/
│   ├── app/
│   │   ├── page.tsx               # Landing page
│   │   ├── layout.tsx             # Root layout with providers
│   │   ├── globals.css            # Global styles
│   │   ├── about/
│   │   │   └── page.tsx           # About page
│   │   ├── admin/
│   │   │   └── page.tsx           # Admin dashboard
│   │   ├── api/
│   │   │   └── admin/
│   │   │       ├── stats/route.ts          # Statistics API
│   │   │       └── update-authorization/   # Authorization sync
│   │   ├── auth/
│   │   │   ├── login/             # Student/Institution login
│   │   │   ├── accept-invite/     # Invited POC sets their own password
│   │   │   ├── admin-login/       # Admin authentication
│   │   │   └── admin-setup/       # Initial admin setup
│   │   ├── dashboard/
│   │   │   └── page.tsx           # User dashboard
│   │   └── verify/
│   │       └── page.tsx           # Public verification page
│   ├── components/
│   │   ├── institution/
│   │   │   ├── AuthorizeIssuer.tsx           # Authorization UI
│   │   │   ├── CredentialUploadForm.tsx      # Issuance form
│   │   │   └── IssuedCredentialsList.tsx     # Issued credentials
│   │   ├── student/
│   │   │   ├── StudentCredentialsList.tsx    # Student's credentials
│   │   │   └── QRCodeModal.tsx              # QR code display
│   │   ├── verification/
│   │   │   └── (verification components)
│   │   ├── shared/
│   │   │   └── (shared components)
│   │   └── ui/
│   │       ├── button.tsx         # Button component
│   │       ├── card.tsx           # Card component
│   │       ├── input.tsx          # Input component
│   │       ├── form.tsx           # Form components
│   │       └── (other UI primitives)
│   ├── contexts/
│   │   └── AuthContext.tsx        # Authentication context
│   ├── hooks/
│   │   └── useAuth.ts             # Authentication hook
│   ├── lib/
│   │   ├── contracts.ts           # Smart contract interactions
│   │   ├── credentialService.ts   # Credential issuance service
│   │   ├── credentialDocuments.ts # Private document storage rules
│   │   ├── supabase.ts            # Supabase client
│   │   ├── stellar.ts             # Stellar/Soroban configuration
│   │   └── utils.ts               # Utility functions
│   └── types/
│       └── index.ts               # TypeScript type definitions
├── package.json                    # Dependencies
├── tsconfig.json                   # TypeScript config
├── next.config.ts                  # Next.js configuration
├── tailwind.config.js              # Tailwind CSS config
├── postcss.config.mjs              # PostCSS config
└── components.json                 # Shadcn UI config
```

### Contracts Directory Structure

```
contracts/
├── src/
│   └── lib.rs                     # Soroban Smart Contract
├── Cargo.toml                     # Rust/Soroban dependencies
├── Makefile                       # Build and deployment scripts
└── target/                        # Compiled WASM build output
```

### Database Schema (Supabase)

```
credentials
├── id (uuid)
├── token_id (bigint) - NFT token ID
├── student_id (uuid) - Reference to students
├── institution_id (uuid) - Reference to institutions
├── share_token (uuid) - The holder's share link (/credentials/<share_token>)
├── document_path (text) - Object path in the private credential-documents bucket
├── document_sha256 (text) - SHA-256 of the document, also recorded in the credential
├── expires_at (timestamp) - Optional expiry, fixed at issuance
├── ipfs_hash (text) - Retired; null for every new credential
├── blockchain_hash (text) - Transaction hash
├── metadata (jsonb) - Credential details
├── metadata_schema_version (integer) - Canonical metadata schema version
├── hash_algorithm (text) - Hash algorithm identifier
├── issued_at (timestamp)
├── revoked (boolean)
├── revoked_at (timestamp)
├── student_wallet_address (text)
└── issuer_wallet_address (text)

students
├── id (uuid)
├── email (text)
├── name (text)
├── wallet_address (text)
└── created_at (timestamp)

institutions
├── id (uuid)
├── email (text)
├── name (text)
├── wallet_address (text)
├── verified (boolean)
└── created_at (timestamp)

verification_logs
├── id (uuid)
├── credential_id (uuid)
├── created_at (timestamp)
└── verification_result (jsonb)
```

### Credential Metadata Hashing

Credential hashes are derived from a versioned canonical payload, not directly from raw `JSON.stringify(metadata)`.

- Current schema: `metadata_schema_version = 1`
- Current algorithm: `hash_algorithm = sha256:canonical-json:v1`
- Legacy schema: `metadata_schema_version = 0`, `hash_algorithm = sha256:json-stringify`
- Shared implementation: `frontend/src/lib/credentialHash.ts`
- Stellar byte encoding: `frontend/src/lib/credentialHashEncoding.ts`
- Test vectors: `frontend/tests/credentialHash.test.ts`

Schema v1 hashes only the credential meaning needed for verification: name, description, image, student wallet/name, credential type, degree, major, GPA, issue date, institution name, and normalized subjects. Optional fields are represented as `null` or empty arrays, numeric-like values are converted to strings where the UI treats them as text, ISO date-times are normalized to `YYYY-MM-DD`, and object keys are serialized in sorted canonical order.

Future metadata fields can be added to stored `metadata` without changing old hashes. To make a new field part of the on-chain digest, add a new schema version and algorithm identifier, keep the v1 builder intact, add new fixed test vectors, store the new version on newly issued credentials, and keep verification dispatching by each row's stored `metadata_schema_version` and `hash_algorithm`.

---

## 🔐 Security Features

### Smart Contract Security

- **Rust & Soroban**: Memory-safe and highly deterministic smart contracts
- **Access Control**: Only authorized issuers can mint credentials
- **Owner Authorization**: Contract owner controls authorization
- **Soroban Security**: Built-in protections against common smart contract vulnerabilities

### Application Security

- **Row Level Security (RLS)**: Supabase database policies
- **Wallet Authentication**: Cryptographic signature verification
- **Environment Variables**: Sensitive data never committed
- **HTTPS Only**: All production traffic encrypted
- **Public Verification**: No authentication required for verification

### Data Privacy

- **Student Control**: Only people a student gives their share link to can see the credential's details and document
- **Status-only lookups**: A token ID reveals only the issuer, dates and status
- **Private Storage**: Documents are never public; they are served through short-lived signed links
- **No PII on Blockchain**: Only hashes, wallet addresses and dates are on-chain

---

## 🎨 Design Philosophy

Acredia follows modern web design principles:

- **Responsive**: Works on desktop, tablet, and mobile
- **Accessible**: WCAG 2.1 compliant components
- **Consistent**: Unified design system with Tailwind CSS
- **Intuitive**: Clear user flows and interactions
- **Professional**: Gradient accents and modern aesthetics
- **Fast**: Optimized with Next.js App Router

---

## 🧪 Testing

### Running Tests

```powershell
# Contract tests (Rust based)
cd contracts
cargo test

# Build WASM
stellar contract build

# Frontend tests (if configured)
cd frontend
npm test
```

### Testing on Stellar Testnet

**Before testing, ensure:**

1. A [supported wallet](#supported-wallets) is connected to Stellar Testnet
2. You have sufficient test XLM tokens in your wallet
3. Environment variables are properly configured

### Manual Testing Checklist

**Network & Wallet**

- [ ] A [supported wallet](#supported-wallets) connected to Stellar Testnet
- [ ] Test XLM tokens available in wallet
- [ ] Contract addresses correct in `.env.local`

**Credential Issuance**

- [ ] Institution can issue credential on Stellar Network
- [ ] Transaction completes within 3-5 seconds
- [ ] Student receives NFT in wallet
- [ ] Document stored privately and its SHA-256 recorded in the credential
- [ ] Database record created with correct chain data
- [ ] Subject-wise marks displayed correctly
- [ ] Gas fees are minimal (< $0.01)

**Verification**

- [ ] Public verification page loads
- [ ] Token ID search works
- [ ] QR code scanning works
- [ ] Stellar Expert blockchain link redirects correctly
- [ ] Subject table displays properly
- [ ] Transaction hash verifiable on Stellar Expert

**Authorization**

- [ ] Admin can authorize institutions
- [ ] Unauthorized wallets cannot issue
- [ ] Authorization status updates in database

---

## 🚧 Roadmap

> The full, current production & market backlog (25 issues covering privacy, standards, indexer/worker, verification API, docs, and more) lives in **[ISSUE_DRAFTS.md](ISSUE_DRAFTS.md)**. The phases below are a high-level summary.

### Phase 1: Core Features ✅

- [x] Smart contract development
- [x] NFT credential issuance
- [x] Private credential storage, anchored on-chain by hash
- [x] Public verification page
- [x] Subject-wise marks system

### Phase 2: Enhanced Features 🚧

- [ ] Bulk credential issuance
- [ ] Advanced filtering and search
- [ ] Email notifications
- [ ] PDF certificate generation
- [x] Stellar Network integration (Fast and low cost)

### Phase 3: Advanced Features 📋

- [ ] Credential revocation UI
- [ ] Decentralized identity (DID) integration
- [ ] Mobile ins
- [ ] API for third-party integrations
- [ ] Analytics dashboard
- [ ] Cross-chain credential verification

### Phase 4: Enterprise Features 🔮

- [ ] Institutional dashboards
- [ ] Batch operations
- [ ] Advanced reporting
- [ ] White-label solutions
- [ ] Compliance tools
- [ ] Stellar Mainnet production deployment

---

## 🐛 Troubleshooting

### Common Issues

**Problem: wallet not connecting**

- Solution: Ensure you're on Stellar Testnet and site permissions are granted
- Refresh the page and try connecting again

**Problem: "Wrong Network" error**

- Solution: Switch to Stellar Testnet in your wallet settings

**Problem: Transaction failing**

- Solution: Check you have enough test XLM tokens in your wallet
- Verify wallet is authorized to issue credentials (for institutions)
- Ensure your sequence number is correct

**Problem: Contract deployment fails**

- Solution: Verify your identity is funded on testnet (`stellar keys fund deployer --network testnet`)
- Ensure sufficient XLM balance for deployment
- Check Soroban SDK version compatibility in Cargo.toml

**Problem: Document upload fails**

- Ensure the migrations (or `frontend/supabase/schema.sql`) have run, so the private `credential-documents` bucket exists
- Check `SUPABASE_SERVICE_ROLE_KEY` is set for the server
- Documents must be PDF, JPEG or PNG, up to 10 MB

**Problem: Verification page shows "not found"**

- Solution: Ensure RLS policies are enabled in Supabase (run SQL scripts)
- Check contract addresses in `.env.local` are correct
- Verify token ID exists on blockchain

**Problem: Subjects not displaying**

- Solution: Clear browser cache and reload page
- Ensure the stored credential contains a subjects array

## 📚 Documentation

Deeper documentation lives under [`docs/`](docs/):

- **[Product Vision & Positioning](docs/product/vision.md)** — what Acredia is, who it's for, personas, differentiators, and the business model.
- **[Architecture](docs/architecture.md)** — components, layers, and the issue / verify / revoke data flows.
- **[Authentication & roles](docs/auth-flow.md)** — how sessions, role resolution, and route guards work.
- **[Verifiable Credentials](docs/verifiable-credentials.md)** — the W3C VC / Open Badges 3.0 metadata schema, field mapping, and a third-party verification recipe.
- **[Embeddable verify widget](docs/integrations/verify-widget.md)** — the partner integration guide: snippet, `data-token`, sizing and theming, what data the widget sends, the CSP a host site needs, and the widget's versioning and caching policy.
- **[Operations runbook](docs/ops/runbook.md)** — signals, dashboards, alert thresholds, and triage.
- **[Incident response & on-call](docs/ops/incident-response.md)** — roles, on-call and escalation, severity levels, the emergency contract levers and who may pull them (including `pause()`), user communication, and post-incident reviews ([exercises](docs/incidents/exercises/)).
- **[Email configuration & deliverability](docs/ops/email-configuration.md)** — Supabase custom SMTP setup, sending limits, upgrade triggers, and fallback direct recovery links.
- **[POC handover runbook](docs/ops/poc-handover.md)** — defensible identity verification procedure, account deactivation, and audit trail for institutional turnover.
- **[Multi-user institution decision (ADR 0003)](docs/decisions/0003-multiple-institution-users.md)** — architectural decision record on multiple users per institution for business continuity.
- **[Institution member continuity (ADR 0006)](docs/decisions/0006-institution-member-continuity.md)** — self-service team management, the last-owner guard, the continuity-risk list, and the proposed mainnet second-member rule.
- **[Contract reference](contracts/README.md)** — the Soroban `AcrediaCredential` contract, storage/TTL model, and deployment.
- **[Roadmap & backlog](ISSUE_DRAFTS.md)** — the production & market issue backlog.
- **API reference** — _planned (see the "public verification API" item in the backlog)._

## 🤝 Contributing

Contributions are welcome. Please read **[CONTRIBUTING.md](CONTRIBUTING.md)** for the workflow, coding standards, and how to run the test suite.

- **Security:** found a vulnerability? Follow the responsible-disclosure process in **[SECURITY.md](SECURITY.md)** — please do **not** open a public issue for security reports.
- **Issue labels:** `bug`, `docs`, `frontend`, `contracts`, `database`, `security`.

## 📄 License

This project is licensed under the MIT License. See the [LICENSE](./LICENSE) file for details.

---

## 🙏 Acknowledgements

Built with amazing open-source technologies:

- [Next.js](https://nextjs.org/) - React framework
- [Stellar Network](https://stellar.org/) - Decentralized network for global financial infrastructure
- [Supabase](https://supabase.com/) - Open-source Firebase alternative
- [Soroban SDK](https://stellar.org/soroban) - Native smart contracts platform for Stellar
- [Tailwind CSS](https://tailwindcss.com/) - Utility-first CSS framework
- [Radix UI](https://www.radix-ui.com/) - Accessible component primitives
- [Lucide Icons](https://lucide.dev/) - Beautiful icon library

## 📞 Contact & Support

For questions, feedback, or support:

- **Email:** [acredia.stellar@gmail.com](mailto:acredia.stellar@gmail.com)
- **Issues:** open one on [GitHub Issues](https://github.com/soumen0818/ACREDIA-STELLAR/issues) — check existing issues first
- When reporting a bug, include setup steps, affected file paths, expected behavior, actual behavior, and labels such as `bug`, `docs`, `frontend`, `contracts`, or `database`.
- **Security vulnerabilities:** do **not** open a public issue — email us instead.

---

<div align="center">
  
### Thank You!

**Making Academic Credentials Secure, Transparent, and Accessible on Stellar Network**

⭐ Star this repo if you find it helpful!

---
</div>
