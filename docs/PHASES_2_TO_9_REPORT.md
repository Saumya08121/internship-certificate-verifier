# Phase reports for the completed project

The user authorised all remaining phases in one run. These reports describe the final integrated implementation by planned phase; shared files contain features from several phases. The full code walkthrough is in PROJECT_EXPLAINED.md. The earlier Phase 1 report is retained as history.

## Phase 2 Contract core

### 1. PHASE SUMMARY

Introduced the on-chain registry, administrator and approved-issuer permissions, validated direct records and filterable issuance/issuer events.

### 2. FILES CREATED OR CHANGED

- contracts/contracts/CertificateRegistry.sol — permission checks, structs, storage, validation and events
- contracts/compiler-settings.json and contracts/hardhat.config.ts — pinned compilation and execution settings
- contracts/scripts/local.mjs and deploy.mjs — real deployment and metadata export
- contracts/test/deployment.test.mjs and registry.test.mjs — real-node checks
- package.json, contracts/package.json, frontend/package.json and package-lock.json — reproducible dependency graph

### 3. HOW IT WORKS (DEEP EXPLANATION)

The constructor grants DEFAULT_ADMIN_ROLE to its deployer. approveIssuer(address) and deactivateIssuer(address) require that role; their grant/revoke hooks emit issuer-history events. issueCertificate(id, hash, recipient) checks ISSUER_ROLE, then _create validates 1–128 byte IDs, nonzero hash/recipient and uniqueness. It saves the record as Active with block.timestamp and emits CertificateIssued. getCertificate(id) returns the stored struct or None for an absent ID. Invalid callers or inputs revert. Public wallet addresses authenticate blockchain accounts, not real organisations.

```text
Admin signer -> approveIssuer -> issuer role -> issuer signer -> issueCertificate -> storage + CertificateIssued
```

### 4. DESIGN DECISIONS AND TRADE-OFFS

OpenZeppelin supplies the tested permission primitive; our contract supplies project-specific policy. Real-world approval remains centralised. Indexed string topics support filtering but also require readable non-indexed ID fields.

### 5. HOW I CAN RUN AND TEST IT MYSELF

From the project root, run `npm.cmd start` and leave it running. In another terminal, `npm.cmd test` runs the blockchain suite and `npm.cmd run test:ui` runs the browser suite. `npm.cmd run build` type-checks and builds production output. Actual integrated validation completed with **16 blockchain/integration tests passing** and **16 browser tests passing** (including the subsequent audit regressions). Full outputs and actual gas data are recorded in VALIDATION.md. Phase 8 can be remeasured with `npm.cmd run benchmark`.

### 6. HOW TO DEMONSTRATE THIS PHASE

Connect admin, approve an issuer, switch accounts and register a unique fingerprint. Show that an unrelated caller or duplicate ID fails.

### 7. LIKELY VIVA QUESTIONS

1. **Where is access enforced?** In Solidity via AccessControl, not just by disabling buttons.
2. **What does msg.sender mean?** The wallet that authorised the contract call.
3. **Why save a hash?** To compare exact document bytes without storing the PDF.
4. **What is an event?** A transaction log applications can query to reconstruct actions.
5. **What does an absent record return?** A struct with status None, displayed as no matching record.

### 8. KNOWN LIMITATIONS AND NEXT STEP

This feature inherits the documented local-network, privacy and trust limitations. Integration continued to the subsequent planned phases under the user's all-phases authorisation.

## Phase 3 Public verification

### 1. PHASE SUMMARY

Added local browser SHA-256 hashing and wallet-free verification with independent integrity and lifecycle results.

### 2. FILES CREATED OR CHANGED

- frontend/src/pages/VerifyPage.tsx — lookup, file selection and results
- frontend/src/pdf.ts — PDF checks and Web Crypto hashing
- frontend/src/blockchain.ts — trusted deployment and chain checks
- frontend/src/registry.ts — provider reads and record conversion

### 3. HOW IT WORKS (DEEP EXPLANATION)

The user submits an ID. readConnection validates the deployment session; readCertificate retrieves current state using a JsonRpcProvider. requirePdf checks size/header. sha256File reads final bytes into an ArrayBuffer and calls crypto.subtle.digest. The page compares that digest with documentHash and separately displays lifecycle and issuer permission. An effect cleanup prevents stale lookups replacing new results; a file version counter prevents an older hash request replacing the newest file. No PDF is sent to a backend. Invalid files, missing records and connection failures are distinct outcomes.

```text
ID -> provider read -> current record; local PDF -> SHA-256 -> compare -> integrity + status
```

### 4. DESIGN DECISIONS AND TRADE-OFFS

Exact-byte verification is predictable but re-exported PDFs may mismatch despite looking the same. This is not semantic text comparison or automatic fraud detection.

### 5. HOW I CAN RUN AND TEST IT MYSELF

From the project root, run `npm.cmd start` and leave it running. In another terminal, `npm.cmd test` runs the blockchain suite and `npm.cmd run test:ui` runs the browser suite. `npm.cmd run build` type-checks and builds production output. Actual integrated validation completed with **16 blockchain/integration tests passing** and **16 browser tests passing** (including the subsequent audit regressions). Full outputs and actual gas data are recorded in VALIDATION.md. Phase 8 can be remeasured with `npm.cmd run benchmark`.

### 6. HOW TO DEMONSTRATE THIS PHASE

Upload DEMO-ACTIVE.pdf for a match, then its edited version for a mismatch. Upload the matching revoked PDF and show that it remains revoked.

### 7. LIKELY VIVA QUESTIONS

1. **Is SHA-256 encryption?** No. It produces a fingerprint rather than a reversible ciphertext.
2. **Does a QR prove integrity?** No. It only opens the record lookup.
3. **Why no wallet?** Public reads need a provider, not a signed transaction.
4. **Can a matching PDF be revoked?** Yes. Integrity and current lifecycle are separate.
5. **Does a mismatch prove fraud?** No. Even re-exporting can change the bytes.

### 8. KNOWN LIMITATIONS AND NEXT STEP

This feature inherits the documented local-network, privacy and trust limitations. Integration continued to the subsequent planned phases under the user's all-phases authorisation.

## Phase 4 Certificate lifecycle

### 1. PHASE SUMMARY

Added permanent revocation and atomic replacement with original-issuer-only ownership and an explicit inactive-issuer policy.

### 2. FILES CREATED OR CHANGED

- contracts/contracts/CertificateRegistry.sol — revokeCertificate, replaceCertificate and _ownedActive
- contracts/test/registry.test.mjs — ownership, terminal states, rollback and inactivity checks
- frontend/src/pages/VerifyPage.tsx — lifecycle messages and bidirectional replacement links

### 3. HOW IT WORKS (DEEP EXPLANATION)

revokeCertificate(id) calls _ownedActive, which requires the original issuer and Active status, then sets Revoked and emits CertificateRevoked. replaceCertificate(oldId,newId,newHash,recipient) checks ownership/state, calls _create for the new record, sets previousId on the new record, sets Superseded and replacementId on the original, and emits CertificateReplaced. If any validation fails, the transaction rolls back. Neither operation requires current issuer approval because the documented policy preserves withdrawal/correction of existing records. New unrelated issuance still requires approval. Revoked and superseded records cannot become active again.

```text
Original issuer -> ownership + Active check -> revoke OR atomic create-new + supersede-old -> logs
```

### 4. DESIGN DECISIONS AND TRADE-OFFS

Preserving records makes corrections inspectable. Lost/compromised issuer keys require a separate recovery design, deliberately outside this project.

### 5. HOW I CAN RUN AND TEST IT MYSELF

From the project root, run `npm.cmd start` and leave it running. In another terminal, `npm.cmd test` runs the blockchain suite and `npm.cmd run test:ui` runs the browser suite. `npm.cmd run build` type-checks and builds production output. Actual integrated validation completed with **16 blockchain/integration tests passing** and **16 browser tests passing** (including the subsequent audit regressions). Full outputs and actual gas data are recorded in VALIDATION.md. Phase 8 can be remeasured with `npm.cmd run benchmark`.

### 6. HOW TO DEMONSTRATE THIS PHASE

Replace an active record, inspect both links, then attempt a correction using an invalid hash or duplicate ID. Show the original stays unchanged on failure.

### 7. LIKELY VIVA QUESTIONS

1. **What does atomic mean?** All writes succeed together or all are reverted.
2. **Can admin revoke another issuer's certificate?** No. Only its original issuer may do that.
3. **Why allow inactive issuers to correct?** It is an explicit policy preserving control over existing attestations.
4. **Can revoked IDs be reused?** No. Records are retained and IDs remain occupied.
5. **Is deleting the old certificate equivalent?** No. It would lose the inspectable lifecycle relationship.

### 8. KNOWN LIMITATIONS AND NEXT STEP

This feature inherits the documented local-network, privacy and trust limitations. Integration continued to the subsequent planned phases under the user's all-phases authorisation.

## Phase 5 QR workflow and role views

### 1. PHASE SUMMARY

Connected administrator, issuer and student interfaces, final-file QR generation and receipt-based transaction feedback.

### 2. FILES CREATED OR CHANGED

- frontend/src/App.tsx and styles.css — application navigation and responsive presentation
- frontend/src/pages/AdminPage.tsx — approval and deactivation
- frontend/src/pages/IssuerPage.tsx — PDF preparation, registration and lifecycle actions
- frontend/src/pages/StudentPage.tsx — recipient records
- frontend/src/pdf.ts — final PDF with embedded QR
- frontend/src/useWallet.ts, useTransaction.ts and registry.ts — account/network and transaction state

### 3. HOW IT WORKS (DEEP EXPLANATION)

The issuer assigns an ID, generates a verification URL, and createCertificatePdf embeds its QR before saving. The saved bytes are hashed and downloaded unchanged. The issuer may instead upload an already-finalised external PDF; the application does not parse its printed ID. useWallet requests accounts and local chain selection. writeContract validates the chain session, obtains a BrowserProvider signer, sends a call and waits for a successful receipt. useTransaction exposes waiting/submitted/confirmed/error state and prevents repeated sends while busy. Role pages read current permissions. Student/issuer lists filter CertificateIssued events and fetch current records.

```text
Details -> QR -> final PDF -> SHA-256 -> MetaMask signer -> transaction -> confirmed receipt -> refresh views
```

### 4. DESIGN DECISIONS AND TRADE-OFFS

The built-in PDF template supports Latin text. External PDFs support other layouts/scripts. Wallet control alone does not prove a real person's identity. MetaMask screens remain a manual user interaction.

### 5. HOW I CAN RUN AND TEST IT MYSELF

From the project root, run `npm.cmd start` and leave it running. In another terminal, `npm.cmd test` runs the blockchain suite and `npm.cmd run test:ui` runs the browser suite. `npm.cmd run build` type-checks and builds production output. Actual integrated validation completed with **16 blockchain/integration tests passing** and **16 browser tests passing** (including the subsequent audit regressions). Full outputs and actual gas data are recorded in VALIDATION.md. Phase 8 can be remeasured with `npm.cmd run benchmark`.

### 6. HOW TO DEMONSTRATE THIS PHASE

Generate/download the PDF, register it, switch to the student account and inspect the actual record. Explain that success appears only after confirmation.

### 7. LIKELY VIVA QUESTIONS

1. **Why QR before hashing?** Adding the QR afterwards changes the file fingerprint.
2. **What is a provider versus signer?** A provider reads; a signer authorises transactions.
3. **When does the UI claim success?** After a receipt confirms status 1.
4. **Are names stored on-chain?** No. They stay in the PDF; wallet metadata remains visible.
5. **Does connection sign a transaction?** No. Account access and transaction authorisation are separate requests.

### 8. KNOWN LIMITATIONS AND NEXT STEP

This feature inherits the documented local-network, privacy and trust limitations. Integration continued to the subsequent planned phases under the user's all-phases authorisation.

## Phase 6 History timeline

### 1. PHASE SUMMARY

Added correctly ordered certificate history and separate issuer-permission history, including replacement navigation.

### 2. FILES CREATED OR CHANGED

- frontend/src/registry.ts — history filters, ordering, deduplication and timestamp cache
- frontend/src/pages/VerifyPage.tsx — timeline presentation and related-record links

### 3. HOW IT WORKS (DEEP EXPLANATION)

history(connection,id,issuer) queries issuance/revocation logs for the ID, replacement logs for both its old-ID and new-ID positions, and issuer permission logs separately. It deduplicates by transaction hash and log index. It sorts block number, transaction index and log index, resolves each block timestamp and caches by chain/block hash. The UI displays actions, wallet, timestamp, block/transaction/log positions, transaction hashes and related links. Current status always comes from storage. An explorer URL is only used if configured; none is fabricated for the local node.

```text
Indexed filters -> logs -> deduplicate -> sort -> cached block timestamps -> two timelines
```

### 4. DESIGN DECISIONS AND TRADE-OFFS

Scanning from the deployment block is simple for the small local dataset. A production network would need pagination/indexing and reorganisation handling.

### 5. HOW I CAN RUN AND TEST IT MYSELF

From the project root, run `npm.cmd start` and leave it running. In another terminal, `npm.cmd test` runs the blockchain suite and `npm.cmd run test:ui` runs the browser suite. `npm.cmd run build` type-checks and builds production output. Actual integrated validation completed with **16 blockchain/integration tests passing** and **16 browser tests passing** (including the subsequent audit regressions). Full outputs and actual gas data are recorded in VALIDATION.md. Phase 8 can be remeasured with `npm.cmd run benchmark`.

### 6. HOW TO DEMONSTRATE THIS PHASE

Open DEMO-OLD and DEMO-NEW, cross-check displayed transaction hashes and block positions against node/receipt data, and show the separate approval timeline.

### 7. LIKELY VIVA QUESTIONS

1. **Why not sort only by timestamp?** Several actions can share a block timestamp.
2. **Why three ordering keys?** They identify block, transaction order and log order.
3. **Are events current state?** No. They are history; storage gives current state.
4. **Why cache by block hash?** It avoids repeat reads without conflating different local chain sessions.
5. **Why repeat string IDs in events?** An indexed dynamic string topic is a hash, not readable original text.

### 8. KNOWN LIMITATIONS AND NEXT STEP

This feature inherits the documented local-network, privacy and trust limitations. Integration continued to the subsequent planned phases under the user's all-phases authorisation.

## Phase 7 Merkle batches

### 1. PHASE SUMMARY

Added batch-root registration, exported proof packages, trusted imports and wallet-free on-chain membership checks.

### 2. FILES CREATED OR CHANGED

- shared/merkle.mjs and merkle.d.mts — shared typed hashing and import validation
- contracts/contracts/CertificateRegistry.sol — root storage and MerkleProof verification
- frontend/src/pages/BatchPage.tsx — build/export/import/check workflows
- contracts/test/proof-package.test.mjs and registry.test.mjs — trust binding and tampering checks

### 3. HOW IT WORKS (DEEP EXPLANATION)

makeProofPackage validates entries and within-batch IDs, then StandardMerkleTree commits to typed (string ID, bytes32 PDF SHA-256, address recipient). registerBatch stores a unique batch ID, root, issuer, timestamp and count. The proof package contains schema version, network, contract, batch and entries. validateProofPackage rejects wrong network/contract and malformed entries; it never sets trusted RPC or ABI. Verification hashes the actual uploaded PDF, checks package/registered root and count, and calls verifyBatchCertificate, which uses the on-chain root and double-Keccak leaf encoding. Modified leaf data or sibling proofs fail.

```text
Final PDF hashes -> typed leaves -> Merkle root -> issuer transaction; PDF + proof -> configured contract root -> membership result
```

### 4. DESIGN DECISIONS AND TRADE-OFFS

A root stores much less state. It does not give global direct-ID uniqueness, individual revocation/replacement or availability of off-chain proofs. Count is an issuer attestation, not something a root reveals.

### 5. HOW I CAN RUN AND TEST IT MYSELF

From the project root, run `npm.cmd start` and leave it running. In another terminal, `npm.cmd test` runs the blockchain suite and `npm.cmd run test:ui` runs the browser suite. `npm.cmd run build` type-checks and builds production output. Actual integrated validation completed with **16 blockchain/integration tests passing** and **16 browser tests passing** (including the subsequent audit regressions). Full outputs and actual gas data are recorded in VALIDATION.md. Phase 8 can be remeasured with `npm.cmd run benchmark`.

### 6. HOW TO DEMONSTRATE THIS PHASE

Import DEMO-BATCH-proofs.json and DEMO-ACTIVE.pdf. Check membership, then modify a sibling proof in a copy. Show that a wrong network/contract cannot change configuration.

### 7. LIKELY VIVA QUESTIONS

1. **What is a Merkle proof?** Sibling hashes needed to recompute a committed root for one leaf.
2. **Why two hash algorithms?** SHA-256 fingerprints PDFs; Keccak combines typed Merkle data.
3. **Which root is trusted?** The one registered in the configured on-chain contract.
4. **Can imported JSON switch networks?** No. It is checked against trusted configuration.
5. **Does batch membership mean a direct certificate is active?** No. They are explicitly separate capabilities.

### 8. KNOWN LIMITATIONS AND NEXT STEP

This feature inherits the documented local-network, privacy and trust limitations. Integration continued to the subsequent planned phases under the user's all-phases authorisation.

## Phase 8 Gas benchmarks

### 1. PHASE SUMMARY

Measured 1/10/100 actual PDF inputs against individual, equivalent full-record bulk and reduced-state Merkle registration.

### 2. FILES CREATED OR CHANGED

- contracts/scripts/benchmark.mjs — fresh scenarios, actual receipts and failure export
- contracts/scripts/pdf-fixtures.mjs — clearly labelled actual test PDFs
- contracts/compiler-settings.json — shared experiment settings
- frontend/src/pages/GasPage.tsx — JSON/CSV-backed tables and charts
- frontend/public/benchmarks/results.json and results.csv — generated real measurements, ignored by Git

### 3. HOW IT WORKS (DEEP EXPLANATION)

For each size the script generates final PDF bytes, hashes them and reuses identical entry values across methods. Every scenario deploys a fresh registry and approves the same issuer. Individual sums N receipts, bulk uses one all-or-nothing transaction storing equivalent records/events, and Merkle registers one root/count. It captures receipt gasUsed, transaction hashes, transaction count, gas per certificate, sibling-proof byte size and savings versus individual. Setup gas is separate. Errors and partial work are exported; no failed batch is silently reduced. The dashboard reads these files rather than invented numbers.

```text
Controlled final PDFs -> fresh contract per method -> actual receipts -> JSON/CSV -> charts and comparison
```

### 4. DESIGN DECISIONS AND TRADE-OFFS

Bulk shares transaction overhead but keeps complete state. Merkle saves state and provides membership rather than equivalent lifecycle. Local gas units are not real money or guaranteed production fees.

### 5. HOW I CAN RUN AND TEST IT MYSELF

From the project root, run `npm.cmd start` and leave it running. In another terminal, `npm.cmd test` runs the blockchain suite and `npm.cmd run test:ui` runs the browser suite. `npm.cmd run build` type-checks and builds production output. Actual integrated validation completed with **16 blockchain/integration tests passing** and **16 browser tests passing** (including the subsequent audit regressions). Full outputs and actual gas data are recorded in VALIDATION.md. Phase 8 can be remeasured with `npm.cmd run benchmark`.

### 6. HOW TO DEMONSTRATE THIS PHASE

Run npm run benchmark and open Gas comparison. Explain why a single-record bulk operation can cost more, and why Merkle savings need a capability caveat.

### 7. LIKELY VIVA QUESTIONS

1. **Why fresh contracts?** To avoid previous storage state biasing the methods.
2. **Why separate deployment/approval?** They are setup costs, not certificate issuance.
3. **Is Merkle an equivalent record store?** No. It commits reduced state with different capabilities.
4. **Are browser reads paid transactions?** No. The node executes a read without a user-paid write.
5. **What happens above the block limit?** The scenario reports failure; input size is not silently changed.

### 8. KNOWN LIMITATIONS AND NEXT STEP

This feature inherits the documented local-network, privacy and trust limitations. Integration continued to the subsequent planned phases under the user's all-phases authorisation.

## Phase 9 Integration and documentation

### 1. PHASE SUMMARY

Completed startup coordination, real local-chain/browser validation, readable source and teaching documentation.

### 2. FILES CREATED OR CHANGED

- scripts/start.mjs — safe startup, build/session checks and server ownership
- tests/app.spec.ts — integrated browser flows with actual local transactions
- README.md and BUILD_PLAN.md — current setup, scope and limitations
- docs/PROJECT_EXPLAINED.md — complete walkthrough and viva preparation
- docs/PHASES_2_TO_9_REPORT.md and VALIDATION.md — reports and measured evidence
- .gitignore — generated data, dependency and secret exclusions

### 3. HOW IT WORKS (DEEP EXPLANATION)

npm start checks dependencies, rejects an occupied frontend port, compiles, starts or reuses the local node and validates the deployment against its block hash and compiled-bytecode fingerprint. It redeploys only if necessary. Demo setup preserves registered original PDF bytes on repeated runs. Missing/mismatched-build benchmark data is measured once. It starts Vite without reinstalling packages and stops children it owns on exit. Browser tests exercise hashes, lifecycle, history, actual writes, recipient lists, proof packages, charts and mobile layout. The test-wallet adapter delegates to live RPC and unlocked test accounts; it does not simulate successful chain state or automate MetaMask extension approval.

```text
npm start -> compile -> validate/start chain -> reuse/deploy -> demo + results -> frontend -> integrated checks
```

### 4. DESIGN DECISIONS AND TRADE-OFFS

This is a local student project, not production hosting or a security audit. A fresh chain resets state; local QR URLs work only on the same machine. Wallet addresses are public and no attendance claim is proven.

### 5. HOW I CAN RUN AND TEST IT MYSELF

From the project root, run `npm.cmd start` and leave it running. In another terminal, `npm.cmd test` runs the blockchain suite and `npm.cmd run test:ui` runs the browser suite. `npm.cmd run build` type-checks and builds production output. Actual integrated validation completed with **16 blockchain/integration tests passing** and **16 browser tests passing** (including the subsequent audit regressions). Full outputs and actual gas data are recorded in VALIDATION.md. Phase 8 can be remeasured with `npm.cmd run benchmark`.

### 6. HOW TO DEMONSTRATE THIS PHASE

Start from stopped servers, run npm start, demonstrate the full walkthrough and show actual test results. Open the source and map each claimed blockchain concept to its code.

### 7. LIKELY VIVA QUESTIONS

1. **Why avoid reinstall on startup?** Reinstalls are unnecessary and Windows locks running native modules.
2. **What does the block hash check catch?** A deployment manifest from a different local chain session.
3. **What remains manual?** MetaMask installation, account import and approval screens.
4. **Are tests using fake transaction results?** No. The adapter sends actual transactions to Hardhat.
5. **What are the trust limits?** Admin approval and issuer honesty are real-world assumptions; local consensus is simulated.

### 8. KNOWN LIMITATIONS AND NEXT STEP

The agreed project is complete. Manual MetaMask extension interaction and documented local/production boundaries remain. Review the walkthrough and rehearse the demonstration.
