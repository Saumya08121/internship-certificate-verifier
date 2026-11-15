# Run and demonstrate the project

## What the folders mean

| Folder | What it contains |
| --- | --- |
| contracts/contracts | Solidity source: CertificateRegistry.sol |
| contracts/scripts | Deployment, demo setup and gas measurement scripts |
| contracts/test | Real blockchain and regression tests |
| frontend/src | React interface and browser hashing/wallet code |
| shared | Shared Merkle encoding and proof-package validation |
| scripts | Single-command startup |
| docs | Reports and the explanation for your viva |
| tests | Browser workflow tests |
| node_modules, contracts/node_modules | Installed libraries; npm workspaces can place packages in both locations |
| contracts/artifacts, contracts/cache | Generated compiler output and cache |
| test-results | Generated browser output and temporary test files |

The two package.json files inside contracts/frontend and the root package.json are intentional: they separate the workspaces. Nested node_modules is also normal, not a second copy of the application to run manually. Do not delete folders while servers are running.

## 1 Start from the project root

Open VS Code's Terminal > New Terminal. Your prompt should end in blockchain 2. Otherwise run:

```powershell
Set-Location 'C:\Users\hp\OneDrive\Desktop\Documents\ChatGPT\blockchain 2'
```

Then:

```powershell
npm.cmd start
```

Leave that terminal running. Open http://127.0.0.1:5173. For wallet operations, use the Chrome profile where MetaMask is installed. Read-only verification does not need MetaMask.

If startup says port 5173 is already serving an app, use the existing page or stop the previous project terminal with Ctrl+C before starting again. Do not run npm ci for normal startup. Only reinstall when needed, with every project server stopped. The startup command compiles, starts/checks the chain, deploys if needed, prepares real demo records and starts the frontend.

## 2 First check the wallet-free demonstration

1. Open Verify certificate and expand Try the local demonstration.
2. Download Original PDF and Edited PDF. They are clearly labelled test documents.
3. Look up DEMO-ACTIVE and upload the original: expect Exact PDF match and Active.
4. Upload the edited file: expect No exact match.
5. Look up DEMO-REVOKED and upload Revoked PDF: expect Exact PDF match and Revoked.
6. Look up DEMO-OLD and follow its replacement to DEMO-NEW. Check the history and previous-record link.
7. Open Gas comparison. Explain that bulk keeps complete records while Merkle stores a reduced-state commitment.

These examples have actual local-chain records, not fabricated browser-only results.

## 3 Prepare MetaMask for writing records

When npm start creates its node, the terminal prints three publicly known development accounts and their test private keys. Import those test accounts using MetaMask's account import option and name them Admin, Issuer and Student. Do not import your real wallet into development code, store these keys in source files or send real funds to these public test accounts.

| Printed account | Use |
| --- | --- |
| Account #0 | Admin |
| Account #1 | Issuer |
| Account #2 | Student |

Click Connect MetaMask and approve account/network access. If network setup is manual, use name Hardhat Local, RPC http://127.0.0.1:8545, chain ID 31337 and currency ETH, with explorer empty. Switch accounts in MetaMask, then reconnect on the page.

## 4 Create your own certificate

1. Select Issuer in MetaMask. The demo issuer is already approved; new organisations must be approved through Admin first.
2. Open Issuer workspace. Use a new ID such as MY-INTERNSHIP-001 and the Student wallet address as recipient.
3. Enter the name, organisation, role and duration. These fields stay in the PDF.
4. Click Generate final PDF with QR, then Download final PDF. Review it before registration.
5. Click Register certificate and confirm in MetaMask. Wait for Confirmed.
6. Open Verify certificate, enter the same ID and upload that exact downloaded PDF.
7. Select Student in MetaMask, reconnect, and open My certificates.

For an external PDF, add its QR before selecting the final file. The app does not parse whether the printed text or ID is truthful. Do not edit/re-export a PDF after registering its fingerprint.

## 5 Demonstrate correction and revocation

As the original issuer, prepare a corrected PDF with a new ID, such as MY-INTERNSHIP-002. Enter MY-INTERNSHIP-001 in Original certificate ID and click Register replacement. Confirm the transaction. Verify both records and their links. To demonstrate withdrawal, revoke the new active certificate using its ID. Revocation and supersession cannot be undone or reused.

## 6 Demonstrate Merkle batches

1. Download the Batch proof package from the demo section.
2. Open Batch proofs, import the JSON, select DEMO-ACTIVE and upload its original PDF.
3. Click Verify batch membership. No wallet is required.
4. To create a batch, connect an approved issuer, enter a new batch ID and recipient, select multiple final PDFs, register the root, wait for confirmation and download the proof package.

Batch membership does not provide individual direct-record revocation/replacement. Keep proof packages available off-chain. PDF filenames become batch-scoped IDs.

## 7 Run the checks yourself

With npm start still running, open another terminal in the same project root:

```powershell
npm.cmd run compile
npm.cmd run build
npm.cmd test
npm.cmd run test:ui
```

At the audit checkpoint, the blockchain suite has 16 tests and the browser suite has 16 tests. Browser tests use actual local transactions through an explicit test adapter, not MetaMask extension automation. They add labelled test records; do not run them in a live classroom demonstration unless you want to show the tests.

To repeat the actual gas measurements:

```powershell
npm.cmd run benchmark
```

## 8 Stop and resume

Ctrl+C in the startup terminal stops the servers it started. A fresh Hardhat chain loses its old on-chain records. Your source files and downloaded PDFs remain, but an old PDF may no longer have a record on the new chain. npm start detects the changed chain and creates fresh demo records. This is a local lab environment; persistent/public deployment is a separate future extension.

Do not run npm run deploy during routine use: it deliberately points the app at a newly deployed, empty registry. Do not run npm audit fix --force just to suppress warnings; incompatible changes can break the toolchain. Known audit findings are listed in VALIDATION.md.

## What to do next

First complete the wallet-free demo. Next set up the three test accounts in MetaMask and issue one certificate yourself. Then follow PROJECT_EXPLAINED.md with the source open and rehearse the eight-minute walkthrough. Being able to explain the permission checks, PDF hash, transaction receipt, atomic replacement, event history and Merkle tradeoff matters more than adding more features.
