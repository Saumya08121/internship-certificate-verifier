# The project explained for a viva

## What you built

A website connected to a Solidity registry. Approved organisations attest to exact PDF fingerprints. Recruiters can independently query a record, compare a PDF and inspect revocation/replacement history. The blockchain does not discover whether the internship happened; it records the issuer's attestation and its subsequent actions.

## The complete journey

### 1 The administrator establishes issuer permission

The administrator verifies an organisation outside the system. On Admin, its wallet address is passed to approveIssuer. ethers obtains a signer from MetaMask. MetaMask asks the administrator to authorise a transaction. The node executes the contract, which checks DEFAULT_ADMIN_ROLE. OpenZeppelin grants ISSUER_ROLE and the contract emits IssuerApproved. The UI waits for a successful receipt before showing confirmation.

A role is a named permission. AccessControl checks roles on-chain, so hiding a button is not the security boundary. Even someone calling the contract directly must satisfy the same rules. Issuer role grant/revoke hooks also emit our custom events when inherited role-management functions are used.

### 2 The issuer creates the final PDF

The issuer selects an ID and recipient wallet and enters PDF details. createCertificatePdf generates the document and embeds a QR containing a URL with that ID. Only after saving the final PDF bytes does sha256File call the browser's Web Crypto API. Nothing is uploaded to a backend. Names and internship details stay inside the PDF.

A hash is a fixed-size fingerprint. The same bytes give the same result; changing bytes almost certainly gives a different result. Hashing is not encryption: it does not let the website reconstruct the PDF from its fingerprint.

### 3 The issuer registers the fingerprint

issueCertificate takes ID, bytes32 documentHash and recipient. onlyRole checks that msg.sender is approved. _create validates the ID, nonzero hash, nonzero recipient and uniqueness, then writes the record with Active status and block.timestamp. CertificateIssued records the action.

A transaction is an authorised request to change blockchain state. The sender's signature identifies the authorising wallet. A nonce orders transactions from an account and prevents replay of the same account transaction. ethers and MetaMask manage it; we do not invent a custom nonce protocol.

Gas measures EVM work. A receipt tells us the included transaction's status, block and actual gasUsed. We show success only after the receipt confirms success.

### 4 A recruiter checks the document

The recruiter enters an ID or follows its QR. readConnection checks the chain ID, deployment block hash and deployed contract. readCertificate retrieves the current stored record using a provider, with no wallet. The browser hashes the uploaded final PDF and compares it with documentHash.

Two separate questions are answered: do the bytes match, and is the certificate currently active? An exact match can be revoked or superseded. An absent record means no match in this registry. Different bytes mean no exact match, not automatic fraud: exporting a PDF again can alter hidden metadata.

### 5 The issuer revokes or corrects

_ownedActive requires the original issuer and Active state. revokeCertificate sets Revoked without deleting the record. replaceCertificate validates and creates a new ID, records previousId in the new certificate, changes the old status to Superseded and stores replacementId in the old certificate.

Both writes are in one transaction. If any step reverts, all changes and logs from that transaction are discarded. A failed correction cannot leave a half-created replacement. The same rule makes bulk issuance all-or-nothing.

An inactive issuer cannot create unrelated new certificates. It can still withdraw or correct its existing active records. This is an explicit policy, not an accidental missing permission check. Revoked and superseded records have no path back to Active.

### 6 The website reconstructs history

The current status is read from storage. The timeline is separately reconstructed from CertificateIssued, CertificateRevoked and CertificateReplaced logs. A dynamic indexed string is stored as a hashed topic, which ethers computes when constructing filters. The events also include readable ID fields because a hashed topic does not reveal the original string.

Logs are ordered by block number, transaction index and log index. Block numbers alone are insufficient when several actions occur in a block. Each block timestamp is fetched once per cached block hash and reused. Timestamps describe registration actions, not internship completion.

For replacement history, filters query both old-ID and new-ID indexed topics, deduplicate matching logs and show the related record link. Issuer approval/deactivation logs are kept in a separate timeline. The local network has no explorer, so transaction hashes and block details are displayed without a fabricated explorer link.

### 7 Merkle batches reduce on-chain state

A Merkle tree combines many leaves into a root. A proof supplies sibling hashes along one path, allowing the verifier to recompute the root without downloading every leaf. For our data the leaf is the OpenZeppelin standard double Keccak-256 hash of ABI-encoded (string ID, bytes32 PDF SHA-256, address recipient).

The PDF's SHA-256 is an input field. Keccak-256 then combines the typed fields into leaves and branches. Confusing these two hashing jobs would make proofs incompatible with the contract.

registerBatch stores a root, issuer, timestamp and claimed count. verifyBatchCertificate uses the root stored by the configured contract, not an imported file's root alone. validateProofPackage checks its chain/contract binding; imported RPC URLs and ABIs cannot replace trusted app configuration.

A batch proof proves membership in that issuer's commitment. It does not provide direct-record lifecycle or global ID uniqueness. That is why the UI and experiments label it separately.

### 8 The gas experiment evaluates a tradeoff

For each size, benchmark.mjs constructs actual test PDFs and uses the same IDs, hashes and recipients for all methods. Each method starts with a fresh contract and issuer approval. It sums actual receipts, keeping deployment and approval costs in separate fields.

Individual issuance pays transaction overhead N times. Bulk shares that overhead while storing the same records. Merkle commits far less state, so a large saving is expected, but it provides different capabilities. A single-item bulk operation can cost slightly more than a single issue operation because of array and loop overhead.

Read-only RPC verification needs no user-paid transaction. It is still computation on the node. The dashboard does not misrepresent an RPC read as an on-chain proof transaction benchmark.

## Source map

- contracts/contracts/CertificateRegistry.sol: all on-chain permission, validation and lifecycle rules.
- contracts/compiler-settings.json: compiler settings shared by compilation and reports.
- contracts/scripts/deploy.mjs: confirmation and deployment manifest export.
- contracts/scripts/demo.mjs: real, labelled local demo records and preserved original PDF bytes.
- contracts/scripts/benchmark.mjs: controlled experiments and JSON/CSV export.
- shared/merkle.mjs: matching encoding and trusted-package validation.
- frontend/src/blockchain.ts: session/identity checks.
- frontend/src/registry.ts: contract reads, signers, writes, event ordering and timestamp caching.
- frontend/src/pdf.ts: final PDF creation and browser fingerprinting.
- frontend/src/useWallet.ts: wallet account/network handling.
- frontend/src/useTransaction.ts: pending, confirmed and error states.
- frontend/src/pages: six focused application pages.
- scripts/start.mjs: startup coordination, session/build detection and reuse.

## Demonstration script

1. Run npm start. Show the connected network and contract address.
2. Open DEMO-ACTIVE. Upload its original PDF, then its edited PDF. Explain exact byte integrity.
3. Open DEMO-REVOKED and upload its matching original. Explain why matching does not imply active.
4. Open DEMO-OLD, follow the replacement, and show both history timelines.
5. Connect the admin account and approve an issuer. Switch to that issuer, generate/download a final QR PDF and register it. Point out the signature request and confirmed receipt.
6. Switch to the recipient account and show My certificates. Return to the issuer to revoke or correct its record.
7. Import DEMO-BATCH-proofs.json and the matching DEMO-ACTIVE.pdf, verify membership, then demonstrate a modified proof rejection using a copy of the JSON.
8. Open Gas comparison. Explain identical full-record storage for individual/bulk versus reduced state for Merkle. Download the actual CSV.
9. Show the contract and browser test results and state the limitations without claiming decentralised consensus or proof of real attendance.

## Questions you should be able to answer

1. Why blockchain instead of a database? A shared, inspectable registry lets verifiers inspect issuer-authorised state/history through the network rather than trust only our application database. A central database could still implement the service; blockchain's value depends on independent access and participating organisations. Our local demo is not independently decentralised.
2. Can the admin fake an internship? The admin can approve an issuer, and a dishonest approved issuer can attest to a false document. Blockchain preserves the attestation; it cannot discover real-world truth.
3. Why not store the PDF on-chain? It increases replicated storage and exposes personal content. We need only the fingerprint and registry metadata.
4. Does a wallet prove a student's identity? No. It identifies an account; real-world identity binding is outside this project.
5. Does a QR prove authenticity? No. It is a lookup link; the uploaded PDF comparison is required.
6. Does matching hash mean valid? No. Check current lifecycle status and issuer information too.
7. Why keep old records? Withdrawal/correction history must remain inspectable; we never recycle IDs.
8. What if the issuer loses its key? The agreed project does not implement recovery/key rotation. This is a production extension.
9. Are events the source of current status? No. Storage is current state; events explain the history.
10. Is the PDF hash reversible? No practical reconstruction is provided. But hashes do not hide predictable data or make public metadata anonymous.
11. Is local test ETH real money? No. Gas measures work; real-network fees depend on gas price and market conditions.
12. What breaks after a restart? A fresh local chain loses state. Startup detects stale deployment metadata, redeploys and rebuilds labelled demo records.
13. Is the batch count cryptographically checked from the root? No. A root alone cannot reveal its number of leaves. Count is an issuer attestation; imported package checks also compare it with the registered count.
14. How did you test wallet writes? An explicit EIP-1193 test adapter sent real RPC transactions from unlocked local accounts. The actual MetaMask extension approval screens still need manual interaction.
15. Did you implement consensus? No. We implemented a dApp and contract, and used Hardhat for the development network.
