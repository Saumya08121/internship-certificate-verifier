# Final validation evidence

Validated locally on 15 November 2026 (Asia/Calcutta). All records and measurements come from the local Hardhat network; no real cryptocurrency was used.

## Checks

- Clean lockfile reinstall succeeded with servers stopped: 155 packages installed, 158 audited.
- Forced Solidity 0.8.28 compilation succeeded: 1 Solidity file (Cancun target).
- npm start succeeded from stopped servers: new chain, real deployment, labelled demo records, benchmark generation and Vite.
- npm test: 16 tests, 16 pass, 0 fail (audit recheck).
- npm run test:ui: 16 passed (25.6s, audit recheck).
- npm run build: TypeScript passed and production build succeeded (383ms), with lazy page/PDF loading and no oversized-chunk warning in the final build.
- Rerunning npm run demo preserved registered original PDF bytes and reused the existing batch root.
- Desktop verification, gas dashboard and mobile screenshots were visually inspected.

## Actual benchmark run

Generated at 2026-11-15T08:00:28.120Z. Chain 31337; block gas limit 30000000. Compiler: {"version":"0.8.28","settings":{"optimizer":{"enabled":true,"runs":200},"evmVersion":"cancun"}}. Compiled bytecode fingerprint: 0xa89ecb727435d6da7945bbfa639b4a0c7c6091a21a91e079cee827def885f3b0.

| Certificates | Method | Transactions | Total issuance gas | Gas per certificate | Savings vs individual | Maximum sibling-proof bytes |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Individual | 1 | 124557 | 124557.0 | 0.00% | 0 |
| 1 | Bulk | 1 | 125782 | 125782.0 | -0.98% | 0 |
| 1 | Merkle | 1 | 95840 | 95840.0 | 23.06% | 0 |
| 10 | Individual | 10 | 1245546 | 124554.6 | 0.00% | 0 |
| 10 | Bulk | 1 | 1038282 | 103828.2 | 16.64% | 0 |
| 10 | Merkle | 1 | 95840 | 9584.0 | 92.31% | 128 |
| 100 | Individual | 100 | 12455604 | 124556.0 | 0.00% | 0 |
| 100 | Bulk | 1 | 10165820 | 101658.2 | 18.38% | 0 |
| 100 | Merkle | 1 | 95840 | 958.4 | 99.23% | 224 |

Each scenario deployed a new contract (1679766 gas) and approved its issuer (50232 gas); setup is excluded from the table. The JSON/CSV export contains the actual per-scenario data and transaction hashes. These are controlled labelled PDF test inputs; no real credentials are implied. Input fingerprint bytes may cause small calldata-gas differences between runs.

Merkle stores reduced state and is not an equivalent full-record/lifecycle implementation. Proof bytes count siblings, not the full JSON package. No on-chain proof-transaction benchmark is claimed; browser reads do not require a user-paid transaction.

## What the tests cover

Blockchain: deployment/manifest binding; admin permissions; approved and rejected issuance; empty/overlong ID, zero hash, zero recipient and duplicate rejection; original-issuer ownership; permanent terminal states; atomic correction; inactive-issuer rights; equivalent full-record bulk writes; actually mined rollback cases; valid and tampered Merkle data/proofs/roots; trusted package chain/contract binding.

Browser: exact and edited PDF bytes; matching revoked record; replacement navigation both directions; unknown IDs and non-PDF input; missing MetaMask/deployment/RPC and stale chain metadata; on-chain proof validation; imported network and proof tampering; actual exported gas values; admin permission transactions; final QR PDF download and registration; student recipient view; correction and revocation; batch root registration/export; mobile overflow.

The EIP-1193 test adapter delegates to the REAL local node's unlocked accounts. It does not automate MetaMask extension screens and is present only in tests, not the application. Manual MetaMask installation, account import and approval remain user actions.

## Dependency audit

The final selected Merkle release is OpenZeppelin StandardMerkleTree 1.0.8. Its algorithms and the Solidity proof scheme passed the integration checks. Full npm audit reports **7 findings: 3 high and 4 moderate**. The high findings are in Hardhat's development chain via Zod (GHSA-mrhx-c7xc-m3w5). The moderate findings are in the Merkle library's transitive MetaMask/uuid chain (GHSA-w5hq-g745-h8pq). Production-only audit reports the 4 moderate findings. These remain unresolved; do not describe the dependency tree as clean.

The older Merkle release 1.0.7 was evaluated but pulled in a different legacy crypto advisory chain, so it was not retained. Hardhat's proposed major-version downgrade and incompatible transitive overrides were not forced. Review compatible upstream fixes before production use. This application is a local coursework demonstration, not a security-audited production service.

## Operational boundaries

Stop project servers before npm ci on Windows. Routine startup uses npm start and never reinstalls packages. Fresh local-chain restarts reset data; startup redeploys and rebuilds labelled demos. Benchmarks cached for the same contract build describe the recorded run time; rerun npm run benchmark to obtain receipts in the current session. Localhost QR links must be opened on the same computer. No PDFs or personal fields are stored on-chain, but wallet addresses, IDs and metadata are public to network participants.

After the test suites, a new demo-only registry was deployed and seeded with the same compiled contract so automated UI test records do not clutter the initial walkthrough. A final HTTP/RPC smoke check confirmed the served manifest and original demo PDF match the active record in that registry.

## Audit recheck requested by the user

The source was reviewed again, Solidity was force-compiled, the frontend was rebuilt and both full suites were rerun. Two edge cases were found and fixed: repeated demo setup no longer re-approves a deliberately deactivated demo issuer; batch verification locks the proof package, selected entry and PDF until its request finishes, preventing a stale result being displayed against changed inputs. Each fix has a regression test. Final totals: 16 blockchain/integration tests and 16 browser tests passed. The production build passed in 342ms.

All nine benchmark scenarios were rerun successfully at 2026-11-15T08:24:18.524Z. Latest actual total issuance gas:

| Certificates | Individual | Bulk | Merkle |
| --- | --- | --- | --- |
| 1 | 124557 | 125782 | 95840 |
| 10 | 1245570 | 1038306 | 95840 |
| 100 | 12455592 | 10165808 | 95840 |

The npm audit was checked again and still reports the seven documented dependency findings (3 high, 4 moderate). These are not suppressed or presented as resolved. No guarantee of zero possible defects or production security is claimed. The exact running instructions and next demonstration steps are in RUN_AND_DEMO.md.

The corrected npm start command was also exercised from stopped test servers. A fresh-start smoke check passed for the frontend, all four lifecycle examples, the original PDF fingerprint, an exported Merkle proof and all nine benchmark rows. Only known demo/automated-test records were present before the restart. The agent-owned test servers were stopped after the audit and ports 5173 and 8545 were confirmed free, so the user can start the app from their own visible VS Code terminal.

## Delivered certificate test pack

The test-pack generator was added as npm run test:pdfs and is called on startup after demo preparation. It copies the exact four registered demo originals, edits copies of the active/revoked PDFs without altering their originals, and writes six PDFs plus expected results and instructions to output/pdf/certificate-test-pack. It also creates certificate-test-pack.zip. The optional pack refresh cannot block app startup if an output file is locked.

All six PDFs were rendered and visually inspected. Their original fingerprints were checked against the running registry, and all six were uploaded through Chrome to the actual verification page: active original matched/active; active edited mismatched/active; revoked original matched/revoked; revoked edited mismatched/revoked; old original matched/superseded; replacement original matched/active. The ZIP contents were checked. No edited copy was registered and no original source PDF or on-chain record was modified.

## Pasted-whitespace PDF generation fix

The template now converts tabs, non-breaking spaces and repeated whitespace in the human-readable name, organisation, role and duration into normal spaces before font measurement and drawing. Certificate IDs and verification URLs retain their exact identity. Whitespace-only text fields are rejected, and unsupported font characters now produce a clear template-language message instead of a raw WinAnsi exception.

Validation: npm run build passed (531ms). The focused browser regression passed (1 test, 3.1s), using Mehak, a tab-prefixed Frontend Development Intern role and Two months — demonstration only. The same regression checks whitespace-only fields and the unsupported-script message. The generated PDF was rendered and visually inspected. This regression performs no registration and no blockchain restart. The browser suite now contains 17 test cases; the prior complete 16-case run remains recorded above.

## Registration button readiness explanation

The issuer workspace now displays the exact registration prerequisite beside the disabled action: reconnect an issuer wallet, use an approved issuer, enter a full valid nonzero recipient address, prepare the matching final PDF, or wait for the active operation. The button uses the same readiness reason as its disabled condition and includes an accessible description. Permissions are still enforced on-chain; no role is automatically granted.

The live registry confirmed that the Project Issuer wallet was approved and the Admin wallet was not an issuer. npm run build passed (416ms). A focused browser regression passed (1 test, 3.1s) covering disconnected, wrong-wallet, approved-wallet, invalid-recipient and corrected-recipient states. This check sent no transactions. The browser suite now contains 18 cases; prior complete-suite runs and focused regression results are recorded separately.
