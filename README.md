# Internship Certificate Verifier

A complete local blockchain lab project built with React, TypeScript, Solidity, Hardhat, ethers v6, MetaMask and OpenZeppelin. All nine planned phases are implemented. It registers issuer attestations about exact PDF fingerprints, supports revocation and atomic replacement, displays event history, demonstrates Merkle batch membership and compares measured gas costs.

For a first walkthrough and the folder explanation, read [Run and demonstrate the project](docs/RUN_AND_DEMO.md).

## Start the project

Open this folder in VS Code. Use Node.js 24 LTS.

On a fresh clone, install the locked dependencies once before starting:

```powershell
npm.cmd ci
```

For routine startup after installation:

```powershell
npm.cmd start
```

Leave the terminal running and open http://127.0.0.1:5173.

The startup script compiles, starts or reuses the local blockchain, checks whether the deployment matches the current compiled contract and chain session, deploys if needed, creates labelled demonstration documents and starts Vite. If matching benchmark files do not exist, it measures them once before starting the interface. It does **not** reinstall packages. It prints the first three publicly known local test accounts when it starts its own Hardhat node. Ctrl+C stops servers started by this command. If a node was already running, stop that original terminal separately when you need to stop it.

If port 5173 is already serving this project, use that page; do not start a second frontend. To reinstall dependencies, first stop all of this project's running servers with Ctrl+C, then run `npm.cmd ci`. On Windows, a running Hardhat node locks its native EDR module and can cause EPERM during reinstall. You do not need `npm ci` for routine startup. Never stop unrelated Node applications just to repair this project.

The browser-test configuration uses Chrome's standard Windows installation path. Change playwright.config.ts if Chrome is installed elsewhere.

## First demonstration without a wallet

On Verify certificate, expand **Try the local demonstration**, or enter these IDs:

| ID | Actual local-chain record | File |
| --- | --- | --- |
| DEMO-ACTIVE | Active | frontend/public/demo/DEMO-ACTIVE.pdf |
| DEMO-REVOKED | Revoked | frontend/public/demo/DEMO-REVOKED.pdf |
| DEMO-OLD | Superseded | frontend/public/demo/DEMO-OLD.pdf |
| DEMO-NEW | Replacement of DEMO-OLD | frontend/public/demo/DEMO-NEW.pdf |

Upload DEMO-ACTIVE.pdf for an exact match, then DEMO-ACTIVE-edited.pdf for a mismatch. Both are clearly labelled test documents, not actual internship credentials. The demonstration script really registers their hashes through transactions; these are not mock frontend records.

A QR locates the record but does not authenticate a file. Re-exporting or changing a PDF changes its bytes, so a mismatch is not automatic proof of fraud. Registration time is not internship completion time.

## Wallet setup and roles

Use MetaMask in Chrome or another supported browser. Click **Connect MetaMask** and approve account access and local network selection. Manual network settings:

- Network: Hardhat Local
- RPC URL: http://127.0.0.1:8545
- Chain ID: 31337
- Currency: ETH
- Explorer: leave empty

Import ONLY the development account keys printed by the local Hardhat node/startup script. They are publicly known test accounts, not safe accounts for real funds. Do not put keys in files or commit them. If startup reuses an existing node, its account output remains in the terminal where that node started. Manual startup below also prints its accounts.

| Local account | Role in this deployment |
| --- | --- |
| #0 / 0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266 | Administrator |
| #1 / 0x70997970C51812dc3A010C7d01b50e0d17dc79C8 | Demonstration issuer |
| #2 / 0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC | Demonstration student |

After changing accounts or networks in MetaMask, click Connect MetaMask again. Connection alone does not sign a transaction. Public verification and batch checks work without a wallet. State changes require the authorised wallet and confirmation in MetaMask.

## Application pages

- **Verify certificate:** lookup, local SHA-256 hashing, exact-file comparison, current lifecycle and issuer permission, certificate timeline, issuer timeline and replacement links in both directions.
- **Issuer workspace:** generate a PDF with its QR already embedded, download/review final bytes, register a hash, upload an already-finalised external PDF, revoke and replace original records, and list issued records.
- **Admin:** approve or deactivate organisation wallets. Real-world organisation validation happens outside this app.
- **My certificates:** list direct records for the connected recipient wallet using issuance events and current contract state.
- **Batch proofs:** hash multiple PDFs, use filenames as batch-scoped IDs, register one Merkle root, export JSON, import and verify a selected entry against an uploaded PDF and the on-chain root. The simple builder assigns one recipient to the selected batch.
- **Gas comparison:** real JSON/CSV-backed tables, charts, receipt hashes, separate setup costs and explicit capability differences.

## QR and PDF workflow

1. Assign a unique certificate ID and recipient wallet.
2. In the issuer workspace, enter the PDF details and generate the final PDF with its verification QR.
3. The browser hashes the final bytes with Web Crypto SHA-256.
4. Download and review that exact PDF. The built-in template supports Latin text; use a suitable external PDF for other scripts.
5. Register the fingerprint with MetaMask and wait for **Confirmed**.
6. Distribute the same downloaded PDF without editing it.

For an external PDF, embed its verification QR before selecting the final file. The workspace displays the exact verification URL. This app checks exact bytes; it does not parse an external PDF's printed ID or prove that its text is truthful.

For a correction, prepare a new PDF with a new ID, then use **Register replacement** with the original ID. Old and new records are changed in one transaction. A failure leaves the original unchanged.

## Contract rules and lifecycle

| Current state | Operation | Result |
| --- | --- | --- |
| No record | Approved issuer registers unique ID | Active |
| Active | Original issuer revokes | Revoked |
| Active | Original issuer replaces with valid new ID | Old superseded; new active |
| Revoked | Revoke, replace or reuse ID | Rejected |
| Superseded | Revoke, replace or reuse ID | Rejected |

Deactivating an issuer blocks **new** issuance and new batch roots. It does not change existing certificate statuses. The original issuer may still revoke or correct its own existing active records while inactive. Corrections create a new record as part of that existing record's lifecycle. Other issuers and the administrator cannot revoke someone else's certificate.

IDs must be 1–128 UTF-8 bytes. Zero hashes, zero recipients and duplicate direct IDs are rejected. Bulk issuance uses the same creation function as individual issuance and reverts the entire transaction if any entry is invalid.

## Where blockchain concepts are used

| Concept | Concrete implementation |
| --- | --- |
| Smart contracts and EVM | CertificateRegistry.sol enforces permissions and lifecycle |
| Transaction authorisation | MetaMask signatures authorise state changes; tests use unlocked local accounts |
| Access control | OpenZeppelin AccessControl and issuer role |
| Cryptographic fingerprints | Browser SHA-256 over final PDF bytes |
| Immutable history | Old IDs remain; replacements preserve links and logs |
| Events and indexed topics | Efficient filtering of issuance, revocation, replacement and issuer history |
| Atomic transactions | Replacement and bulk writes succeed or roll back together |
| Merkle commitments and proofs | StandardMerkleTree and Solidity MerkleProof |
| Gas and storage tradeoffs | Actual receipt measurements for individual, bulk and Merkle approaches |
| Providers versus signers | Wallet-free reads versus authorised writes through ethers |
| Block metadata | Ordering and timestamp resolution for the timeline |

Hardhat supplies the simulated network. We do not implement Proof of Stake, mining or a consensus algorithm, and one local process is not independently decentralised consensus.

## Merkle proof boundaries

A leaf contains typed values (string certificate ID, bytes32 PDF SHA-256, address recipient). OpenZeppelin StandardMerkleTree double-hashes the ABI-encoded values with Keccak-256 to construct its tree. SHA-256 is still used for the PDF itself. These are separate hash operations serving different purposes.

The proof package includes schema version, chain ID, contract address, batch ID, root, entries and proofs. Import validates the expected network and contract but never replaces trusted configuration with imported URLs or ABIs. Verification reads the registered batch root, item count, issuer and current issuer permission from the configured contract. A root supplied only in a file is insufficient.

This is a separate **membership** demonstration. IDs are unique within a batch. Batch entries do not have direct-registry global uniqueness, individual revocation or replacement. The issuer's stated count is an attestation; the contract cannot independently count leaves from a root. Keep proof files available: the blockchain stores roots, not proof packages.

## Gas experiments

```powershell
npm.cmd run benchmark
```

Keep the local chain running. This deploys fresh registries for 1, 10 and 100 certificates and compares:

1. Individual: N transactions storing N full records.
2. Bulk: one transaction storing the same N full records with per-certificate events.
3. Merkle: one transaction storing only root, issuer, timestamp and count.

Inputs hash actual generated final PDFs, clearly labelled controlled benchmark documents. The same entries are reused across all three methods at each size. Results use receipt gasUsed, exclude deployment/approval from issuance totals and include transaction hashes, gas per certificate, sibling-proof byte size and savings against individual issuance. Failed scenarios are exported honestly with errors; the script never shrinks a failed batch silently.

Settings are fixed by contracts/compiler-settings.json and contracts/hardhat.config.ts: Solidity 0.8.28, optimiser enabled with 200 runs, Cancun target/execution, chain ID 31337, block gas limit 30,000,000. Results include a compiled-bytecode fingerprint. Data exports are frontend/public/benchmarks/results.json and results.csv. Startup reuses matching measurements and regenerates them for a different build. Measured values may vary slightly if input hash bytes contain different zero bytes.

Browser contract reads are not user-paid transactions. They still require computation by the node. We do not claim to measure on-chain proof verification transaction costs. Gas units measure execution work; money also depends on gas price. Local test ETH has no real monetary value. This is not a prediction of production fees.

## Commands and manual startup

```powershell
npm.cmd run compile
npm.cmd run chain
```

Leave the chain terminal running. In a second terminal:

```powershell
npm.cmd run deploy
npm.cmd run demo
npm.cmd run benchmark
npm.cmd test
npm.cmd run build
npm.cmd run dev
```

Run browser checks in another terminal while the chain and frontend run:

```powershell
npm.cmd run test:ui
```

Deploying manually always creates a new empty registry; rerun demo after that. A fresh node restart resets records and invalidates the old deployment manifest. Use npm start for session and build checks. Do not reinstall dependencies while either server is running.

## Testing and documentation

- contracts/test: real-node deployment, permissions, validation, lifecycle, atomicity, bulk and Merkle tests; plus proof-package validation.
- tests/app.spec.ts: browser hashing, result states, history, root validation, actual local transactions, batch export, charts and mobile layout.
- Browser transaction tests inject an explicitly labelled EIP-1193 test adapter which delegates to actual Hardhat RPC and unlocked test accounts. No transaction success or registry state is fabricated. This covers application integration, not MetaMask's extension UI or its signing screens.
- docs/PROJECT_EXPLAINED.md: user-click-to-blockchain walkthrough and viva preparation.
- docs/PHASES_2_TO_9_REPORT.md: phase teaching reports.
- docs/VALIDATION.md: final measured results and checks.
- docs/PHASE_1_REPORT.md: historical Phase 1 report, retained as the original checkpoint.

## Privacy, trust and limitations

There is no application database. PDFs and personal fields remain off-chain; uploaded files are hashed locally. Wallet addresses, IDs, hashes, timestamps and transaction history are visible to network participants. Off-chain does not mean the wallet metadata is private.

The system proves that an authorised issuer registered a document fingerprint and reports the record's status. It does not prove internship attendance, document truthfulness, work quality or a student's identity. Administrator approval remains a central trust point. This project is not a security-audited production service. Issuer key compromise/recovery, key rotation, public RPC indexing/pagination and production deployment are outside the agreed scope.

QR links in this local demonstration use loopback. A phone scanning them cannot reach your laptop through its own localhost. For this demo, open the link on the same laptop; real deployment needs a reachable domain and network.

Network reads and event scans assume the small local demonstration dataset. Real extension approval and account import are manual actions. Dependency audit status and any unresolved advisories are recorded in docs/VALIDATION.md; no incompatible major upgrade is forced to suppress an audit warning.

## References

- https://hardhat.org/docs/getting-started
- https://docs.ethers.org/v6/single-page/
- https://docs.openzeppelin.com/contracts/5.x/access-control
- https://github.com/OpenZeppelin/merkle-tree
- https://docs.openzeppelin.com/contracts/5.x/api/utils/cryptography
- https://pdf-lib.js.org/docs/api/classes/pdfdocument
