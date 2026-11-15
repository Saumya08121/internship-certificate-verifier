# Agreed build plan

Build a local, explainable Internship Certificate Verifier using React, TypeScript, Vite, ethers v6, MetaMask, Solidity, Hardhat and OpenZeppelin. No application database. Keep PDFs and personal information off-chain; public wallet metadata is not private.

Implement one phase at a time, report actual results and wait for explicit approval before the next phase.

1. Tooling and skeleton: compile, run local node, deploy a minimal contract, show a real frontend blockchain read and configure MetaMask.
2. Contract core: issuer permissions, direct issuance, validation, getters and tests.
3. Verification: browser SHA-256, wallet-free verification and precise results.
4. Lifecycle: original-issuer revocation and atomic replacement, inactive-issuer policy and tests.
5. QR and views: final PDF QR workflow, admin/issuer/student views and confirmed transaction feedback.
6. Timeline: ordered events, cached block timestamps, replacement links both ways, separate issuer history.
7. Merkle batches: typed leaves, on-chain roots, exported/imported proof packages and tampering tests. Separate batch membership demonstration with batch-scoped IDs, not full certificate lifecycle.
8. Benchmarks: equivalent full-record bulk issuance, measured 1/10/100 experiments for individual/bulk/Merkle approaches, actual receipts, JSON/CSV exports and charts. Distinguish reduced-state Merkle commitments from complete records. Report deployment/approval separately and never invent measurements.
9. Integration and documentation: clean-chain demonstration, setup guide and full walkthrough.

Direct certificate rules: reject empty IDs, zero hashes, zero recipients and duplicate IDs. Deactivation blocks new issuance but allows the original issuer to revoke or correct existing records. Revoked and superseded records never return to active. Replacement creates a new ID and preserves a link atomically.

The QR code must be embedded before hashing the final PDF. A QR lookup alone does not authenticate a file. A byte mismatch is not automatic proof of fraud. Registration time is not internship completion time.

The timeline and gas comparison are explicitly included in the agreed scope. Phase completion reports are stored in docs. Phase 1 does not implement later certificate functionality.
