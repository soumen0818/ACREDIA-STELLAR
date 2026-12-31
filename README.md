<div align="center">

<img src="frontend/public/logo.png" alt="Acredia" height="72">

### Academic credentials that cannot be faked, and that anyone can check in seconds.

Open-source credential platform on [Stellar](https://stellar.org): institutions issue a credential, its fingerprint
is written to a Soroban smart contract, the student owns and shares it, and anyone verifies it for free, with no
account.

[![CI](https://github.com/soumen0818/ACREDIA-STELLAR/actions/workflows/ci.yml/badge.svg)](https://github.com/soumen0818/ACREDIA-STELLAR/actions/workflows/ci.yml)
[![CodeQL](https://github.com/soumen0818/ACREDIA-STELLAR/actions/workflows/codeql.yml/badge.svg)](https://github.com/soumen0818/ACREDIA-STELLAR/actions/workflows/codeql.yml)
[![Secret scan](https://github.com/soumen0818/ACREDIA-STELLAR/actions/workflows/secret-scan.yml/badge.svg)](https://github.com/soumen0818/ACREDIA-STELLAR/actions/workflows/secret-scan.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-0b5c61)](LICENSE)
![Network: Stellar testnet](https://img.shields.io/badge/network-Stellar_testnet-b45309)

[**Live app**](https://acredia-stellar.vercel.app/) · [**Watch the demo**](https://youtu.be/BJmXWwhXgSQ) · [Why Stellar](#why-stellar) · [Contract on testnet](#smart-contract) · [How to run](#how-to-run) · [Screenshots](#screenshots) · [How it works](#how-it-works)

<a href="https://youtu.be/BJmXWwhXgSQ"><img src="docs/media/demo-preview.webp" alt="Scenes of the demo: the landing page, an admin adds an institution, the institution issues a credential and signs it in a wallet, the student shares it, an employer verifies it" width="860"></a>

*Above: a preview. The [full demo film](https://youtu.be/BJmXWwhXgSQ) (3 min 19 s, on YouTube) goes from adding an institution to issuing, sharing and verifying a credential.
Recorded on the real application, with real transactions on the Stellar testnet.*

</div>

> [!IMPORTANT]
> **Testnet only.** The [live app](https://acredia-stellar.vercel.app/) runs against the public Stellar testnet, and
> credentials issued there have no legal value. The contract has **not had an independent audit**, and mainnet is
> deliberately switched off until the [blockers](#roadmap) are closed. Acredia never asks for a secret key: every
> transaction is signed in the user's own wallet.

## Contents

[How to run](#how-to-run) · [The problem](#the-problem) · [Who it is for](#who-it-is-for) · [The solution](#the-solution) · [Why Stellar](#why-stellar) · [Screenshots](#screenshots) · [How it works](#how-it-works) · [Smart contract](#smart-contract) · [Why you can trust it](#why-you-can-trust-it) · [Architecture](#architecture) · [Develop on it](#develop-on-it) · [Verification API and widget](#verification-api-and-widget) · [Wallets](#wallets) · [Security and privacy](#security-and-privacy) · [Roadmap](#roadmap) · [Repository](#repository) · [Documentation](#documentation) · [Contributing](#contributing) · [License](#license)

## How to run

**Just looking?** Open the [live app](https://acredia-stellar.vercel.app/). Verifying a credential needs no account
and no wallet.

**On your own computer** you need [Node.js](https://nodejs.org) 22 or newer, Git and Docker (for a local Supabase).
No Rust and no Stellar CLI: the app talks to the contract that is already on the testnet.

```bash
git clone https://github.com/soumen0818/ACREDIA-STELLAR.git && cd ACREDIA-STELLAR/frontend
npm ci
npx supabase start            # local Postgres, Auth, Storage and Studio in Docker; applies every migration
cp .env.local.example .env.local
npx supabase status           # prints the API URL, the anon key and the service_role key
npm run dev                   # http://localhost:3000
```

Put the three values from `supabase status` into `.env.local` (`NEXT_PUBLIC_SUPABASE_URL`,
`NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`), and set `VERIFICATION_LOG_HASH_SECRET` to any long random
string. The contract ID and network are already filled in for the testnet.

Acredia has no public sign-up: an admin adds institutions, and institutions add their students. So the first run
starts with an admin:

1. **Make an admin.** In Supabase Studio (http://localhost:54323) choose **Authentication → Add user**. Then, in the
   SQL editor, run `UPDATE public.profiles SET role = 'admin' WHERE id = '<that user's id>';` and put the same email
   in `ADMIN_EMAIL_ALLOWLIST` in `.env.local`. Restart `npm run dev` and sign in at http://localhost:3000/auth/admin-login.
2. **Add an institution.** **Admin → Institutions → Add institution**, with a Stellar testnet wallet address for it.
   Copy the invite link from the dialog and open it in a private window to set the institution's password.
3. **Authorize its wallet on the contract.** Only the contract owner can call `authorize_issuer`. The shared testnet
   contract is owned by a 2-of-3 multisig, so for your own experiments [deploy your own contract](#deploy-your-own),
   authorize the wallet there, and paste the transaction hash under the institution's **Record on-chain authorization**.
4. **Issue.** Sign in as the institution, add a student in **Students**, then **Issue credential**: pick the student,
   fill in the degree and subjects, attach a PDF, and sign in the wallet. [Albedo](https://albedo.link) works in any
   browser with no install; fund the wallet with test XLM from [Friendbot](https://lab.stellar.org/account/fund).
5. **Verify.** Open http://localhost:3000/verify and enter the token ID, or open the student's share link.

| | |
|---|---|
| **Environment variables** | [`.env.local.example`](frontend/.env.local.example) explains each one. Upstash is needed only in production: without it, `npm run dev` rate-limits in memory |
| **Ports** | 3000 for the app; 54321 to 54324 for the local Supabase ([`config.toml`](frontend/supabase/config.toml)) |
| **Stop, start again** | Ctrl+C, then `npx supabase stop`. Your data stays until `npx supabase db reset` |
| **Hosted Supabase instead** | Run the migrations with `npx supabase db push`, or paste [`schema.sql`](frontend/supabase/schema.sql) into the SQL editor: it is generated from the migrations and safe to run again |
| **Tested on** | Linux, Node.js 22, on 30 December 2026, with real testnet transactions signed in Albedo |

Something does not work? See [support procedures](docs/support-procedures.md) and the
[runbook](docs/ops/runbook.md).

## The problem

A company hires a graduate. The CV says *B.Tech, Computer Science, 8.4 GPA*. Before the offer, someone must answer:

- **Is the degree real?** Fake certificates are cheap to print and hard to spot.
- **Who can confirm it?** Usually only the university, by email or phone, in days or weeks.
- **Is it still valid?** A degree can be withdrawn; a PDF on the candidate's laptop never says so.
- **What if the student loses it?** Paper burns, portals close, institutions merge.
- **Who sees what?** A full transcript is shared when the employer only needed "yes, this is genuine".

Universities answer the same verification requests by hand, again and again. Students depend on an office being open
to prove what they already earned.

## Who it is for

| Who | Their day without Acredia | With it |
|---|---|---|
| **Institutions** (universities, colleges, bootcamps, certification bodies) | Staff answer verification emails and post sealed transcripts | Issue once from a web form; every later check is answered by the contract |
| **Students and graduates** | Ask the registrar for copies, wait, pay | Their credentials in one dashboard, shared as a link or QR code, for life |
| **Verifiers** (employers, applicant tracking systems, admissions) | Days of back-and-forth, or trust the PDF | Paste a token ID or open a link: valid, revoked or expired, in seconds, free, no account |
| **Platform admins** | No way to tell a real institution from an impostor | Decide which institutions may issue, on-chain, with two signatures |

## The solution

| | What Acredia does | What that means |
|---|---|---|
| **1** | **Lets only approved institutions issue** | The contract keeps a list of authorized issuer wallets. A wallet that is not on it cannot issue, whatever the website says |
| **2** | **Writes a fingerprint, not the credential** | Only a SHA-256 hash of the credential goes on-chain, with the holder, issuer, date and optional expiry. Names, grades and documents stay private |
| **3** | **Keeps the details in private storage** | Credential content and the PDF live in Supabase behind row-level security, served through short-lived signed links |
| **4** | **Lets the student share** | A share link or QR code shows the full credential; the page re-hashes it and compares with the hash on-chain |
| **5** | **Verifies for free, without an account** | `/verify` reads the status from the contract: valid, revoked or expired |
| **6** | **Makes revocation visible** | A revoked credential stays readable on-chain and shows "revoked", never "not found" |
| **7** | **Speaks the standards** | Each credential is also a W3C Verifiable Credential / Open Badges 3.0 document ([details](docs/verifiable-credentials.md)) |

**What makes it different**

- **No personal data on the blockchain.** The ledger proves that a credential exists and is unchanged; it does not
  publish anyone's grades.
- **The issuer list is on-chain and guarded by a multisig.** Adding an institution takes two of three owner keys, so
  one stolen key cannot create a fake university.
- **Closed and delegated access.** No public sign-up: admins invite institutions, institutions invite students, and
  each person sets their own password from a single-use link.

## Why Stellar

A credential platform has to be cheap enough for a small college to issue thousands of certificates, and fast enough
that a verifier is not left waiting. Stellar closes a ledger every few seconds and charges fractions of a cent for
ordinary operations, and Soroban gives it smart contracts written in Rust.

### The pain, before

| The usual way | What goes wrong |
|---|---|
| **Paper or a PDF** | Easy to forge, and nothing says if it was withdrawn |
| **The university's own portal** | Works only while the portal does; each institution is a different site and a different login |
| **Third-party verification services** | Paid per check, slow, and the verifier must trust the middleman |
| **Credentials on a chain with high fees** | Issuing a class of 2,000 costs more than the paper did |

### What we built on it

The contract stores the fingerprint and the rules (who may issue, who may revoke, what has expired). The network
gives everyone the same answer to "is token 42 valid?", and nobody, including Acredia, can change that answer
quietly.

```mermaid
flowchart LR
    I["Institution<br/>authorized wallet"] -- "issue_credential(hash)" --> C[("AcrediaCredential<br/>Soroban contract")]
    S["Student<br/>share link / QR"] --> V
    C -- "status: valid / revoked / expired" --> V["Verifier<br/>/verify, API or widget"]
```

### How Acredia uses the Stellar ecosystem

| Part of Stellar | What we use it for | Where |
|---|---|---|
| **Soroban smart contracts** | Issuer list, issue, batch issue, revoke, expiry, pause, timelocked upgrade | [`contracts/src/lib.rs`](contracts/src/lib.rs) |
| **Contract constructor** | The owner is set in the deploy transaction itself, so nobody can claim the contract between deploy and setup | [`contracts/README.md`](contracts/README.md) |
| **Multisig accounts** | The contract owner is a 2-of-3 account: every owner action needs two signatures | [deployment record](docs/deployments/2026-10-30-testnet.md) |
| **Persistent storage and TTL** | Credentials must outlive their storage rent; a daily job extends it with `bump_credential` | [`ttl-keeper` route](frontend/src/app/api/cron/ttl-keeper/route.ts), [runbook](docs/ops/ttl-keeper-runbook.md) |
| **Contract events** | Typed events for every issue and revoke; the indexer keeps the database in step with the chain | [`scripts/indexer.ts`](frontend/scripts/indexer.ts) |
| **Stellar RPC and JavaScript SDK** | Build, simulate and submit transactions; read credential status for every verification | [`contracts.ts`](frontend/src/lib/contracts.ts), [`onChainStatus.ts`](frontend/src/lib/onChainStatus.ts) |
| **Stellar Wallets Kit** | One adapter for Varial (formerly Freighter), xBull, Lobstr, Albedo and more, plus WalletConnect for phones | [`wallet/adapter.ts`](frontend/src/lib/wallet/adapter.ts) |
| **Message signing** | A student proves they own a wallet before claiming credentials issued to it | [`/claim`](frontend/src/app/claim) |
| **Friendbot and the testnet** | Free test XLM for institutions and contributors | [Friendbot](https://lab.stellar.org/account/fund) |

**What it costs,** from [our own testnet transactions](#deployed-on-the-stellar-testnet) on 30 December 2026: issuing
one credential 0.31 XLM, a batch of two 0.51 XLM, a revocation 0.0012 XLM. An issue fee includes the rent for
storing the credential on the ledger. Verifying costs **nothing**: it is a read, not a transaction.

## Screenshots

**Verify:** anyone pastes a token ID and sees the issuer, the dates and the status, read from the contract.

<img src="docs/screenshots/verify.png" alt="Verification page showing a valid credential with issuer, dates and on-chain status">

| The holder's share link | The public registry of authorized issuers |
|---|---|
| <img src="docs/screenshots/shared-credential.png" alt="Shared credential page with subjects and a document check"> | <img src="docs/screenshots/issuers.png" alt="List of verified issuers"> |
| **Institution: overview** | **Institution: issue a credential** |
| <img src="docs/screenshots/institution-overview.png" alt="Institution overview with issued counts and recent activity"> | <img src="docs/screenshots/issue-credential.png" alt="Issue credential form with the roster student picker"> |
| **Issued credentials** | **Student roster** |
| <img src="docs/screenshots/issued-credentials.png" alt="List of issued credentials with status and transaction"> | <img src="docs/screenshots/students.png" alt="Student roster with invite status"> |
| **Team members** | **Analytics** |
| <img src="docs/screenshots/team.png" alt="Institution team with owners, issuers and viewers"> | <img src="docs/screenshots/analytics.png" alt="Issuance and verification analytics"> |
| **Student: my credentials** | **Admin: overview** |
| <img src="docs/screenshots/student-credentials.png" alt="Student dashboard listing credentials"> | <img src="docs/screenshots/admin-overview.png" alt="Admin overview with platform statistics"> |
| **The landing page** | **Admin: institutions** |
| <img src="docs/screenshots/landing.png" alt="Acredia landing page"> | <img src="docs/screenshots/admin-institutions.png" alt="Admin list of institutions and their status"> |

### On a phone

Verifying and viewing credentials work on any phone browser.

| Landing | Verify | Shared credential |
|---|---|---|
| <img src="docs/screenshots/mobile-landing.png" alt="Landing page on a phone" width="260"> | <img src="docs/screenshots/mobile-verify.png" alt="Verification on a phone" width="260"> | <img src="docs/screenshots/mobile-shared-credential.png" alt="Shared credential on a phone" width="260"> |
| **Student credentials** | **Institution overview** | **Issued credentials** |
| <img src="docs/screenshots/mobile-student-credentials.png" alt="Student credentials on a phone" width="260"> | <img src="docs/screenshots/mobile-institution-overview.png" alt="Institution overview on a phone" width="260"> | <img src="docs/screenshots/mobile-issued-credentials.png" alt="Issued credentials on a phone" width="260"> |

## How it works

```mermaid
sequenceDiagram
    autonumber
    participant A as Admin
    participant I as Institution
    participant W as Wallet
    participant C as AcrediaCredential (Soroban)
    participant D as Supabase (private)
    participant V as Verifier
    A->>C: authorize_issuer(wallet), two owner signatures
    I->>D: student, degree, subjects, PDF
    D-->>I: document SHA-256, canonical credential hash
    I->>W: sign issue_credential(student, issuer, hash, expires_at)
    W->>C: transaction
    C-->>I: token ID
    I->>D: store credential, token ID and share token
    V->>C: get_credential / credential_status(token ID)
    C-->>V: issuer, dates, valid / revoked / expired
    V->>D: open the share link (if the student gave it)
    D-->>V: details, re-hashed and compared with the chain
```

<details>
<summary><strong>The words used here, in plain language</strong></summary>

| Term | Plain meaning |
|---|---|
| **Credential hash** | A SHA-256 fingerprint of the credential's content. Change one grade and the fingerprint changes |
| **Token ID** | The credential's number on the contract: 1, 2, 3, … Enough to check its status |
| **Issuer** | An institution's wallet that the contract owner has authorized |
| **Owner** | The account that controls the contract. Here a 2-of-3 multisig |
| **Share link** | `/credentials/<share-token>`: the student's private link that shows the full details |
| **Revocation** | The issuer (or, in an incident, the owner) marks a credential as no longer valid. It stays visible as revoked |
| **TTL** | How long Soroban keeps a storage entry live before its rent must be paid again |
| **Roster** | An institution's list of students. The same student can be on the rosters of several institutions |

</details>

Credential hashes are computed over a versioned, canonical JSON payload (`sha256:canonical-json:v1`), not over raw
`JSON.stringify`, so old hashes stay valid when new fields are added. Code: [`credentialHash.ts`](frontend/src/lib/credentialHash.ts),
fixed test vectors: [`credentialHash.test.ts`](frontend/tests/credentialHash.test.ts).

## Smart contract

`AcrediaCredential` is a single Soroban contract in Rust ([source](contracts/src/lib.rs), [reference](contracts/README.md)).

| Function | Who | What |
|---|---|---|
| `__constructor(owner)` | deploy time | sets the owner in the deploy transaction; there is no `initialize` to front-run |
| `authorize_issuer` / `revoke_issuer` | owner | who may issue |
| `is_authorized_issuer`, `set_issuer_profile` / `get_issuer_profile` | anyone / issuer | the public issuer registry |
| `issue_credential(student, issuer, hash, expires_at)` | authorized issuer | records the hash, returns the token ID |
| `batch_issue_credential(issuer, credentials)` | authorized issuer | several credentials in one transaction |
| `revoke_credential(token_id, issuer)` | the issuer that issued it | revokes it |
| `admin_revoke_credential(token_id)` | owner | audited override when an issuer is compromised ([ADR 0004](docs/decisions/0004-owner-credential-revocation-override.md)) |
| `get_credential`, `verify_credential(hash)`, `credential_status`, `is_revoked`, `total_credentials` | anyone | views; status is `Valid`, `Revoked`, `Expired` or `NotFound` |
| `bump_credential(token_id)` | anyone | extends a credential's storage TTL |
| `pause` / `unpause` | owner | emergency stop for every state change |
| `transfer_owner` → `accept_owner` | owner, then the new owner | two steps, so a typo cannot lose the contract |
| `propose_upgrade` → `upgrade`, `cancel_upgrade` | owner | new code only after a timelock ([ADR 0005](docs/decisions/0005-upgrade-timelock.md)) |

Contract-wide state (owner, next token ID, pause flag, pending upgrade) lives in `instance` storage. Issuers,
credentials, the hash index and issuer profiles live in `persistent` storage, whose TTL the
[TTL keeper](docs/ops/ttl-keeper-runbook.md) extends every day.

### Deployed on the Stellar testnet

| | |
|---|---|
| **Contract** | [`CD3NAUTBD5JXFNJVB7DGJW2ALLLEEYBYC5PQ3IQIL7JSSGBDL2VZOY4U`](https://stellar.expert/explorer/testnet/contract/CD3NAUTBD5JXFNJVB7DGJW2ALLLEEYBYC5PQ3IQIL7JSSGBDL2VZOY4U) |
| **Owner** | [`GDKEG4ED…CD6COCRO`](https://stellar.expert/explorer/testnet/account/GDKEG4EDTV3PPSQ7T7QNPYFHAEYRVYGQ665DYKKNI6ACE3HZCD6COCRO), a 2-of-3 multisig account |
| **Wasm SHA-256** | `52b340df46b8a6c85d957660d1e11a8aebfda28bf2634961cf1f374a4bd7d4a5` (a build from this checkout gives the same hash) |
| **Deployed** | ledger 5468443, 30 October 2026 |

| What happened | Transaction |
|---|---|
| Wasm uploaded (30 Oct) | [`20d8188c…a9e605`](https://stellar.expert/explorer/testnet/tx/20d8188c7b792f374b2c86b2860ad1e6c1a4447f85fa2c4b207c478f05a9e605) |
| Contract deployed, owner set by the constructor (30 Oct) | [`65163d81…9e6e27`](https://stellar.expert/explorer/testnet/tx/65163d81b98fe7e759f98dd599e0d91ae66f8850d0a5d853f40692abc49e6e27) |
| An institution's wallet authorized, with two owner signatures (30 Dec) | [`97cbed83…e2b499`](https://stellar.expert/explorer/testnet/tx/97cbed835094ec8fdc5755c6e34ce67467290ccf08406602e76d0fc60ee2b499) |
| A credential issued, signed in Albedo (30 Dec) | [`5b389400…bd145c3`](https://stellar.expert/explorer/testnet/tx/5b38940017cc637c98bbc55ec24bfee0074b58d0d14bf4f43a7175280bd145c3) |
| A second credential issued (30 Dec) | [`45e7b702…bca4f`](https://stellar.expert/explorer/testnet/tx/45e7b702393721bccfe295575027f8ce6d04ecd56f7b0804657420dbea8bca4f) |
| A credential revoked by its issuer (30 Dec) | [`4447e9a8…d2819e`](https://stellar.expert/explorer/testnet/tx/4447e9a8554296a419a8a4c4334c0c09b40ea3b15126e34a0ed8615c04d2819e) |
| Two credentials issued in one batch (30 Dec) | [`6c01a5f8…a7380d`](https://stellar.expert/explorer/testnet/tx/6c01a5f8f18bca9d19f7539b734b25802cfa0ed906e46a13a764636225a7380d) |
| The credential issued in the demo film (30 Dec) | [`9ae8a446…427cbd`](https://stellar.expert/explorer/testnet/tx/9ae8a4465fa2747c4fe535a00907e794ec2697c088d4d493dc8c34d721427cbd) |

The full deployment, with the multisig set-up and the checks run afterwards: [deployment record](docs/deployments/2026-10-30-testnet.md).
The previous testnet contract, `CD7WU5XR…S7BPSIZH`, is retired because its owner key was lost
([record](docs/deployments/2026-10-02-testnet.md)). Stellar resets the testnet from time to time; these links then
stop working.

### Deploy your own

Needs [Rust](https://rustup.rs) with the `wasm32v1-none` target and the
[Stellar CLI](https://developers.stellar.org/docs/tools/cli/install-cli) 30 or newer (soroban-sdk 30.1).

```bash
cd contracts
stellar keys generate admin --network testnet --fund
stellar contract build
stellar contract deploy --wasm target/wasm32v1-none/release/acredia_stellar.wasm \
  --source admin --network testnet -- --owner "$(stellar keys address admin)"
stellar contract invoke --id <CONTRACT_ID> --source admin --network testnet -- get_owner   # check it first
stellar contract invoke --id <CONTRACT_ID> --source admin --network testnet -- \
  authorize_issuer --issuer <INSTITUTION_WALLET>
```

Put the new ID in `NEXT_PUBLIC_CREDENTIAL_NFT_CONTRACT` and `NEXT_PUBLIC_CREDENTIAL_REGISTRY_CONTRACT` in
`.env.local`. For a real deployment the owner should be a multisig account, as above: see
[owner key custody](docs/owner-key-custody.md) and the [mainnet checklist](contracts/MAINNET_CHECKLIST.md). An app set
to mainnet that still points at the known testnet contract **refuses to start**, on purpose.

## Why you can trust it

| Claim | Evidence |
|---|---|
| **Only authorized institutions can issue** | The contract checks the issuer list and requires the issuer's signature on every issue, and the contract tests cover an unauthorized issuer, the wrong revoker and a paused contract |
| **One stolen key cannot add an issuer** | The owner account needs two of three signatures; a single-key payment was rejected with `TxBadAuth` right after deployment ([record](docs/deployments/2026-10-30-testnet.md)) |
| **A changed credential is detected** | The share page re-hashes the stored credential and compares it with the hash on-chain; the document's SHA-256 is part of the credential |
| **A revoked credential cannot pass** | Revocation wins over expiry, and the API's `verified` flag is `false` whenever the chain could not be read just now |
| **One institution cannot read another's students** | Postgres row-level security, tested against a real database for every table |
| **The deployed code is the code in this repository** | The Wasm hash of a build from this checkout matches the deployed contract |
| **It was tested end to end, for real** | On 30 December 2026: an admin, an institution and a student, with real testnet transactions (the table above) |

**Tests:** 89 contract tests in Rust; more than 1,200 Vitest unit and integration tests; 118 row-level security tests
against a real Postgres in Docker; 94 Playwright browser tests in 17 files, accessibility checks included. CI runs
them for every pull request, together with CodeQL, dependency review and secret scanning. The full plan:
[application test plan](docs/testing/full-application-test-plan.md).

## Architecture

```mermaid
flowchart TB
    subgraph Users
        U["Admin · Institution · Student · Verifier"]
        WAL["Stellar wallet<br/>Varial, xBull, Lobstr, Albedo, WalletConnect…"]
    end
    subgraph App["Next.js app (Vercel)"]
        WEB["Pages<br/>console, verify, share, widget"]
        API["API routes<br/>auth, roster, issue, verify"]
        CRON["Daily jobs<br/>TTL keeper, retention"]
        IDX["Indexer<br/>contract events → database"]
    end
    subgraph Supabase
        AUTH["Auth<br/>cookie sessions"]
        DB[("Postgres + RLS")]
        ST[("Private storage<br/>documents")]
    end
    SC[("AcrediaCredential<br/>Soroban contract")]
    U --> WEB
    WEB --> API
    WEB --> WAL
    WAL -- "sign issue / revoke" --> SC
    API --> AUTH
    API --> DB
    API --> ST
    API -- "status reads (RPC)" --> SC
    CRON -- bump_credential --> SC
    SC -. events .-> IDX
    IDX --> DB
```

| Part | Job |
|---|---|
| **Pages** | Admin and institution console, student dashboard, public `/verify`, share pages, the embeddable widget |
| **API routes** | Every write is checked on the server: session, role, institution membership and same-origin |
| **Daily jobs** | [`/api/cron/ttl-keeper`](frontend/src/app/api/cron/ttl-keeper/route.ts) keeps credentials live on-chain; [`/api/cron/retention`](frontend/src/app/api/cron/retention/route.ts) deletes old logs ([ADR 0002](docs/decisions/0002-data-retention.md)) |
| **Indexer** | Reads contract events from the deploy ledger on, so the database follows the chain even when a browser closes mid-issue |
| **Supabase** | Auth (cookie sessions, [ADR 0008](docs/decisions/0008-cookie-sessions.md)), Postgres with row-level security, private document storage |
| **Contract** | The source of truth for who may issue and whether a credential is valid |

| Area | Built with |
|---|---|
| Smart contract | Rust, `soroban-sdk` 30.1 |
| Blockchain access | `@stellar/stellar-sdk` 17, Stellar RPC, Stellar Wallets Kit 2 |
| App | Next.js 16 (App Router), React 19, TypeScript 6, Tailwind CSS 4, Radix UI, Zod 4 |
| Data | Supabase: Postgres, Auth, Storage; Upstash Redis for rate limits in production |
| Quality | Vitest, Playwright, `cargo test`, ESLint, CodeQL, gitleaks, cargo-deny |

Details: [architecture](docs/architecture.md) · [authentication and roles](docs/auth-flow.md) ·
[decision records](docs/decisions/).

## Develop on it

Everything happens in `frontend/` unless it is the contract.

```bash
npm run dev                 # the app, http://localhost:3000
npm run lint                # ESLint
npx tsc --noEmit            # types
npm test                    # Vitest unit and integration tests
npm run test:rls            # row-level security against a real Postgres (needs Docker)
npm run test:browser        # Playwright
npm run build               # production build
npm run db:schema           # regenerate supabase/schema.sql after adding a migration
npm run indexer             # follow contract events into the database
cd ../contracts && cargo test   # the contract
```

Migrations in [`frontend/supabase/migrations/`](frontend/supabase/migrations) are the source of truth;
`schema.sql` is generated from them. Adding a wallet is a change in one file,
[`wallet/adapter.ts`](frontend/src/lib/wallet/adapter.ts): nothing else may import a wallet library, and ESLint and a
test enforce that.

<details>
<summary><strong>Production settings</strong></summary>

- `NEXT_PUBLIC_STELLAR_NETWORK` is the only network switch (`testnet`, `mainnet` or `custom`); endpoints come from
  it and are checked at start-up.
- Set `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`. In production, `/api/verify` and the share pages
  **refuse requests** without a shared rate limiter rather than run unprotected.
- Set `CRON_SECRET`, and `TTL_KEEPER_ACCOUNT_PUBLIC` / `TTL_KEEPER_ACCOUNT_SECRET` for a funded account that pays
  for TTL bumps.
- Keep `SUPABASE_SERVICE_ROLE_KEY`, `VERIFICATION_LOG_HASH_SECRET` and every Stellar secret in the host's secret
  store, never in a `NEXT_PUBLIC_*` variable.
- Configure custom SMTP in Supabase: the built-in mailer sends only a few emails an hour
  ([email configuration](docs/ops/email-configuration.md)).

</details>

## Verification API and widget

Any system can check a credential with one request. No key is needed; a key raises the rate limit. Institutions
create keys in their dashboard settings.

```bash
curl https://acredia-stellar.vercel.app/api/verify/42 -H "X-API-Key: <your key>"
```

```json
{
  "success": true,
  "credential": { "tokenId": "42", "status": "valid", "issuedAt": "2026-06-01T09:30:00.000Z",
                  "expiresAt": null, "institutionName": "University of Technology", "onChainHash": "3f9a…" },
  "verification": { "verified": true, "revoked": false, "expired": false, "issuerAuthorized": true, "stale": false }
}
```

`verified` is `true` only when the credential is valid **and** the chain was read just now; integrations that look
only at this flag fail safe during an outage. Full reference: [`/docs/api`](https://acredia-stellar.vercel.app/docs/api).

On a careers page, the **Verify with Acredia** widget does the same in two lines:

```html
<div id="acredia-verify-widget" data-token="42"></div>
<script src="https://acredia-stellar.vercel.app/widget/v1.js" async></script>
```

Sizing, theming, the data it sends and the CSP the host page needs: [widget guide](docs/integrations/verify-widget.md).

## Wallets

Acredia connects through [Stellar Wallets Kit](https://github.com/Creit-Tech/Stellar-Wallets-Kit). Verifying needs no
wallet at all.

| Wallet | Connect and sign transactions | Sign messages (`/claim`) |
| --- | :---: | :---: |
| [Varial](https://varialwallet.com) (formerly Freighter), [xBull](https://xbull.app/), [Lobstr](https://lobstr.co/), [Hana](https://hanawallet.io/), [Klever](https://klever.io/), [OneKey](https://onekey.so/), [Bitget Wallet](https://web3.bitget.com/) | ✅ | ✅ |
| [Albedo](https://albedo.link/), [Rabet](https://rabet.io/) | ✅ | ❌ the wallet cannot sign messages |
| [HOT Wallet](https://hot-labs.org/) | ❌ switched off in this release | ❌ |

**On a phone**, most of these are desktop browser extensions. Verifying and viewing credentials work everywhere;
connecting a wallet on a phone needs Albedo or WalletConnect, which appears once `NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID`
is set (free at [cloud.reown.com](https://cloud.reown.com)). Issuing and revoking are best done on a desktop.
Per-wallet acceptance testing with real wallets is still being completed
([test matrix](frontend/tests/TEST_STRATEGY.md#per-wallet-verification-matrix)).

## Security and privacy

- **No secret keys.** Acredia never sees one: every transaction is signed in the user's wallet.
- **No personal data on-chain.** Only the hash, the holder's and issuer's wallets, the issue date and the expiry.
- **Private by default.** A token ID reveals only issuer, dates and status. The details and the document are visible
  only to people the student gives the share link to, and documents are served through short-lived signed links.
- **Server-side checks.** Sessions are validated on the server for every API call; row-level security protects every
  table; writes check the origin; a nonce-based CSP covers every page ([ADR 0007](docs/decisions/0007-csp-nonce-on-every-page.md)).
- **Privacy-safe logs.** Verification logs store keyed hashes, not raw IP addresses, and are deleted on a schedule.
- **Account deletion.** A student can delete their account; the institution's own roster record of them is kept, and
  the student asks the institution to change it ([data model](docs/legal/data-model.md)).
- **Emergency levers.** The owner can pause the contract or revoke a compromised issuer's credentials, with two
  signatures ([incident response](docs/ops/incident-response.md)).

The contract had our own [security review](contracts/SECURITY_AUDIT.md); an independent audit has not started
([third-party audit plan](contracts/THIRD_PARTY_AUDIT.md)).

**Found a weakness?** Please do not open a public issue: [SECURITY.md](SECURITY.md) says how to report it.

## Roadmap

| | Step | Status |
|---|---|---|
| 1 | Contract, issuance, private storage, public verification | ✅ |
| 2 | Batch issue, revocation, expiry, roster, team members, analytics, API keys, widget | ✅ |
| 3 | Multisig owner, timelocked upgrades, TTL keeper, indexer, cookie sessions, CSP | ✅ |
| 4 | Full QA on the testnet: review, fixes, browser tests, screenshots, demo film | ✅ December 2026 |
| 5 | Mainnet blockers: independent audit, key custody decision, funded and monitored TTL keeper, rate limiting provisioned | **Next** |
| 6 | Mainnet, then the first institutions | Planned |

**Mainnet readiness: 5 of 11 areas complete.** What is done, what is not, and the exact cutover steps:
[mainnet readiness](docs/mainnet-readiness.md).

### What is not finished

- **Testnet only,** and the contract is **not independently audited**.
- **Owner key custody** for mainnet (multisig or HSM) is not decided ([options](docs/owner-key-custody.md)).
- **Real-wallet acceptance tests:** real testnet transactions were signed with Albedo; the matrix for the other wallets is pending.
- **On a phone,** claiming a credential needs WalletConnect to be configured.

## Repository

```
.
├── contracts/                ← the AcrediaCredential Soroban contract (Rust)
│   ├── src/lib.rs            ← the contract
│   ├── README.md             ← functions, storage, deployment, operations
│   └── SECURITY_AUDIT.md · THIRD_PARTY_AUDIT.md · MAINNET_CHECKLIST.md
├── frontend/                 ← the Next.js app
│   ├── src/app/              ← pages and API routes (console, verify, credentials, claim, widget, api/*)
│   ├── src/components/       ← UI: institution, student, admin, verification, shared
│   ├── src/lib/              ← contract calls, hashing, wallets, auth, rate limits, storage
│   ├── supabase/             ← migrations (source of truth), generated schema.sql, local config
│   ├── scripts/              ← indexer, email worker, schema build, backups, checks
│   └── tests/                ← Vitest, RLS and Playwright tests
├── docs/                     ← architecture, decisions, operations, deployments, screenshots, media
├── .github/                  ← CI, CodeQL, dependency review, secret scan, templates
└── CONTRIBUTING.md · SECURITY.md · LICENSE
```

## Documentation

| You are | Start here |
|---|---|
| **Curious** | [Product vision](docs/product/vision.md) → [Architecture](docs/architecture.md) |
| **Integrating verification** | [API reference](https://acredia-stellar.vercel.app/docs/api) → [Widget guide](docs/integrations/verify-widget.md) → [Verifiable Credentials](docs/verifiable-credentials.md) |
| **Working on Acredia** | [CONTRIBUTING.md](CONTRIBUTING.md) → [Authentication and roles](docs/auth-flow.md) → [Test plan](docs/testing/full-application-test-plan.md) |
| **Reviewing security** | [Contract security review](contracts/SECURITY_AUDIT.md) → [Owner key custody](docs/owner-key-custody.md) → [Data model](docs/legal/data-model.md) |
| **Running it** | [Runbook](docs/ops/runbook.md) → [Incident response](docs/ops/incident-response.md) → [Mainnet readiness](docs/mainnet-readiness.md) |

<details>
<summary><strong>Full documentation map</strong></summary>

```
docs/
├── architecture.md                 ← components and the issue / verify / revoke flows
├── auth-flow.md                    ← sessions, roles, route guards, admin provisioning
├── verifiable-credentials.md       ← W3C VC / Open Badges 3.0 schema and a verification recipe
├── mainnet-readiness.md            ← what blocks mainnet, and the cutover procedure
├── owner-key-custody.md            ← options for holding the contract owner keys
├── support-procedures.md           ← recovery links, POC handover, wallet changes
├── product/vision.md               ← why Acredia exists, personas, business model
├── decisions/                      ← ADR 0001–0008: admin console, retention, team members,
│                                     owner revocation, upgrade timelock, continuity, CSP, cookies
├── deployments/                    ← every testnet deployment, with transactions
├── integrations/verify-widget.md   ← the embeddable widget
├── legal/data-model.md             ← what personal data is stored where, and for how long
├── ops/                            ← runbook, incident response, email, POC handover,
│                                     TTL keeper, auth email confirmation, pin redundancy
├── incidents/exercises/            ← tabletop exercises
├── testing/                        ← application test plan, RPC baselines
├── screenshots/                    ← the pictures on this page
└── media/                          ← the demo preview
```

</details>

## Contributing

Issues, ideas, documentation and code are welcome: [CONTRIBUTING.md](CONTRIBUTING.md) explains the workflow, the
coding standards and how to run the tests. Pull requests need a passing CI and a review before they are merged.

Questions: [acredia.stellar@gmail.com](mailto:acredia.stellar@gmail.com) or
[GitHub Issues](https://github.com/soumen0818/ACREDIA-STELLAR/issues).

## License

[MIT](LICENSE).
