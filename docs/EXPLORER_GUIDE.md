# Every part of your VS Code project explained

This guide covers the actual files in Internship Certificate Verifier. At inspection there were 49 project/configuration/documentation files, 56 generated outputs, 18 frontend-cache files, 13,270 installed-library files and 198 Git internal files. Generated names and counts change. The separate EXPLORER_INVENTORY.txt lists every discovered filename and an installed-package catalogue; this guide explains what the files contain and how they connect.

## Start with the picture

Imagine a school office. frontend is the counter people use. The Solidity contract is the rulebook and official register. scripts are the staff who set up the office. shared is a calculator used by different staff. tests are inspections. docs are instruction books. node_modules contains supplied tools. artifacts, dist and cache are outputs made by tools.

Node.js executes setup/test scripts on the laptop. React executes interface code in the browser. Solidity executes inside the blockchain virtual machine. There is no separate application database or Express/Django backend. The running Hardhat process holds local blockchain state; that state is not stored in the PDF folder or compiler cache.

A function is a named recipe; parameters are its ingredients; return gives back its result. import borrows another module's exports, and export makes something available to other modules. async/await waits for work such as hashing and requests. try/catch handles a failure. React state is temporary screen memory. An effect runs when the screen loads or specified dependencies change. A hook is reusable React state/lifecycle logic.

## File endings

| Ending | Meaning |
| --- | --- |
| .sol | Solidity smart-contract source |
| .mjs | JavaScript module, executed by Node or included in the browser build |
| .ts | TypeScript: JavaScript plus type descriptions/checking |
| .tsx | TypeScript with React screen markup |
| .d.mts / .d.ts | Type descriptions, not executable business logic |
| .html | Browser document structure |
| .css | Colours, layout and responsive styling |
| .json | Structured settings/data: keys, values, arrays and objects |
| .md | Markdown explanation; Ctrl+Shift+V previews it in VS Code |
| .csv | Spreadsheet-compatible table |
| .pdf / .png / .zip | Document / bitmap image / compressed package |
| .map | Debugging map from bundled code to original source |
| .node / .dll / .exe | Supplied native machine code, not hand-edited application source |

## Root files

### package.json

The project command menu and dependency declaration. name/version identify this npm project; private prevents accidental npm publication; type: module enables imports; workspaces groups contracts and frontend; engines requests Node 24. dependencies declares shared libraries and devDependencies declares development tools. Each script tells npm what a short command means:

| Command | Action |
| --- | --- |
| npm start | Run scripts/start.mjs |
| npm run compile | Delegate compilation to contracts |
| npm run chain | Start the Hardhat node |
| npm run deploy | Deploy a new registry and update the frontend pointer |
| npm test | Run contracts/test with Node's test runner |
| npm run dev | Start frontend Vite |
| npm run build | Type-check frontend and build dist |
| npm run test:ui | Run Playwright against root tests |
| npm run demo | Prepare real local sample records/assets |
| npm run benchmark | Measure individual/bulk/Merkle transactions |
| npm run test:pdfs | Refresh the downloadable test pack |

npm.cmd is the Windows launcher used to avoid the PowerShell npm.ps1 execution-policy problem. The three package.json files describe one root with two workspaces, not three unrelated applications.

### package-lock.json

npm's exact installation recipe. Contains resolved package versions, download locations, integrity checks and dependency relationships. A library can need other libraries, explaining unfamiliar names. npm ci uses it for repeatable installation. It is kept in Git but normally not edited by hand. It contains no certificate registry records.

### .gitignore

Paths Git should not normally track: installed libraries, generated compiler outputs, deployment/session files, generated demo/results/PDFs, builds, logs, temporary test files and possible environment secrets. It does not delete files or stop them running. It keeps replaceable output and secrets out of source history.

### playwright.config.ts

Browser-test settings: root tests folder, one worker, no fully parallel browser execution, base URL 127.0.0.1:5173 and the Windows Chrome executable. This is used by npm run test:ui. It does not run during a normal recruiter check. Another Chrome installation path requires adjustment here.

### README.md

Current setup and project manual: requirements, commands, wallets, pages, policies, architecture, experiments and limitations. It is human-readable documentation, not a program that changes permissions.

### BUILD_PLAN.md

The agreed nine-phase scope and completion map. It records what was built; it does not schedule or execute the phases.

## Root scripts folder

### scripts/start.mjs

The organiser behind npm start. It locates Hardhat and reads the shared network settings. Helpers: json reads JSON; launch starts a child process; run starts one and waits for its successful exit; rpc sends a timed local JSON-RPC request; portOpen checks a listener; shutdown stops children this script owns. Ctrl+C handlers call shutdown.

Main sequence: check installation/occupied frontend port; compile; start or reuse the node; confirm chain 31337; read the compiled artifact; hash its bytecode to identify the build; validate the deployment's build/network/block/code/ABI; deploy if needed; run demo setup; refresh optional PDF pack; generate missing/outdated-build benchmark results; launch Vite. An optional locked output pack does not block the app.

The printed public test keys are captured from Hardhat's startup output, not hardcoded into this source. Reusing an existing node can preserve its state; a fresh local node starts new state. The script stops processes it started, not every Node application on the computer.

### scripts/make-test-pdfs.mjs

Builds the six-PDF test pack. Its cases array names four sample IDs. It reads the prepared originals and, when the node is reachable, checks their fingerprints against current records. Four originals are copied unchanged; pdf-lib edits copies of the active/revoked documents. No edited copy is registered.

Writes six PDFs, START_HERE.md and expected-results.json into output/pdf/certificate-test-pack, then uses PowerShell Compress-Archive on Windows to make the ZIP. Startup refreshes these files so they correspond to the current demo originals. This script makes test material, not new internship attestations.

## The contracts workspace

The outer contracts folder contains configuration, scripts, tests and compiler output. Its inner contracts folder contains Solidity source. That repeated name is a normal convention.

### contracts/package.json

Blockchain workspace declaration. Lists ethers, OpenZeppelin contracts/Merkle tools and Hardhat. Its command menu runs hardhat compile/node, the deployment/demo/benchmark scripts and Node tests. Root npm scripts delegate here.

### contracts/compiler-settings.json

Single shared compilation recipe: Solidity 0.8.28, optimisation enabled with 200 runs, Cancun EVM target. The optimiser tuning is not a number of certificates or test iterations. Both Hardhat and benchmark reports use this file so settings agree.

### contracts/hardhat.config.ts

Imports that recipe and defines the local EDR-simulated L1-style development network: chain ID 31337, Cancun execution rules and 30,000,000 block gas limit. EDR is the supplied execution engine. These settings configure development; they do not implement issuer/certificate policy or a new consensus algorithm.

## contracts/contracts/CertificateRegistry.sol

The central on-chain rulebook. Imports OpenZeppelin AccessControl and MerkleProof. Changing this source alone does not update code already deployed at an address; compilation and deployment create the executable version.

Useful Solidity words: address identifies an account/program; bytes32 is 32 bytes; struct groups fields; enum names numeric states; mapping looks up a value by key; storage is persistent contract state; memory is temporary data; calldata holds inputs; msg.sender is the authorising caller; revert rejects and rolls back writes/logs. A private mapping is not encrypted blockchain data.

Data inside this file:

- ISSUER_ROLE identifies the issuer permission, projectName identifies the application and deployedBy records the creator.
- Status: None=0, Active=1, Revoked=2, Superseded=3.
- Certificate: id, documentHash, issuer, recipient, registeredAt, status, previousId, replacementId.
- CertificateInput: ID/hash/recipient for bulk issuance.
- Batch: root, issuer, timestamp and claimed item count.
- certificates and batches: two ID-to-record mappings.
- Custom errors describe bad IDs/hashes/recipients, duplicates, wrong owners and invalid states.
- Six events describe issuer approval/deactivation, issuance, revocation, replacement and batch registration. Indexed values support filtering; readable strings accompany hashed string topics.

Every function:

| Function | What it does |
| --- | --- |
| constructor | Runs once; saves deployer and grants administrator permission |
| approveIssuer | Admin supplies a nonzero address; grants issuer permission |
| deactivateIssuer | Admin removes issuer permission; existing certificate statuses stay unchanged |
| _grantRole | Internal OpenZeppelin hook; also emits custom approval history when the issuer role changes |
| _revokeRole | Internal removal hook; also emits custom deactivation history |
| isApprovedIssuer | Returns current issuer permission for an address |
| issueCertificate | Requires approved issuer; passes ID/hash/recipient to _create |
| issueCertificatesBulk | Requires approved issuer and nonempty list; creates equivalent full records; one bad item rolls back all |
| _create | Validates ID/nonzero hash/nonzero recipient/uniqueness; stores active record, caller, time and previous link; emits issuance |
| getCertificate | Returns the record for an ID; an absent ID has None status |
| revokeCertificate | Original issuer withdraws an active record permanently and emits revocation |
| replaceCertificate | Original issuer creates the new record and supersedes the old atomically; stores links both ways |
| _ownedActive | Internal ownership/Active-state check; rejects wrong callers or terminal records |
| registerBatch | Requires approved issuer, new valid batch ID, nonzero root/count; stores commitment and emits event |
| getBatch | Returns stored root/issuer/time/count |
| verifyBatchCertificate | Computes standard double-Keccak leaf and checks sibling proof against stored root; returns bool |
| _validateId | Requires 1-128 UTF-8 bytes, not necessarily 128 characters |

OpenZeppelin also supplies inherited hasRole/grantRole/revokeRole/renounceRole and interface/admin helpers. Underscore helpers are implementation details, not extra user buttons. Original issuers can revoke/correct existing active records even after deactivation; unrelated new issuance still requires approval. Names, attendance and work quality are not validated here. A batch root alone cannot reveal its leaf count or provide direct-record lifecycle.

## contracts/scripts

### local.mjs

Reusable Node helpers. readJson resolves files from a stable project root and strips an optional Windows BOM. connectLocal reads network settings, creates a JsonRpcProvider, checks chain ID and returns config/provider. deployRegistry reads the compiled ABI/bytecode, obtains local unlocked signer #0, builds a ContractFactory, deploys and waits for a successful receipt; returns contract/receipt/artifact. A provider reads; a signer authorises; a factory deploys. This helper does not itself rewrite the frontend registry address, allowing benchmark contracts to remain separate.

### deploy.mjs

Calls those helpers. After confirmation, writes public/deployment.local.json with network, contract address, deployment block/hash, transaction hash, ABI and compiled-bytecode fingerprint. Prints real deployment information and closes the provider. It stores no keys. Manually running it deliberately points the app at a new registry.

### pdf-fixtures.mjs

Exports demonstrationPdf(id,caption). Uses pdf-lib to draw a landscape document with LOCAL BLOCKCHAIN DEMONSTRATION, NOT AN ACTUAL INTERNSHIP CREDENTIAL, ID and explanatory text. qrcode generates its verification QR. Returns final bytes. It produces documents, not blockchain records, and does not claim real internships.

### demo-setup.mjs

Exports seedDemo(provider,config,deployment,directory). Verifies the deployment block, uses the local admin/issuer/student accounts, prepares PDFs/hashes, issues missing examples, revokes DEMO-REVOKED, replaces DEMO-OLD with DEMO-NEW and registers DEMO-BATCH. Exports the proof package and an edited example.

Existing registered examples reuse their original file bytes. Approval is requested only when missing fixtures need creation; repeated complete setup preserves a deliberate issuer deactivation. This preservation applies to the same chain, not persistence after restarting a fresh local node.

### demo.mjs

Small executable wrapper: connect, read deployment, call seedDemo, print account/ID/output-location messages, catch errors and close the provider. The console.log sentences are reports of work done, not the work themselves.

### benchmark.mjs

Creates actual final test PDFs in memory for 1/10/100 entries and hashes them. Reuses identical input values for Individual/Bulk/Merkle at each size. Deploys a fresh registry and approves the issuer for each method. Individual sends N record transactions, Bulk sends one full-record transaction, Merkle sends one reduced-state commitment.

Collects real receipt gasUsed, transaction hashes/count, gas per certificate, proof bytes, savings and separate setup costs. Exports JSON/CSV, metadata and failures. It does not silently shrink a failed batch or replace the frontend registry pointer. The 100 PDF inputs need not appear as 100 saved files because they are used in memory.

## contracts/test

### deployment.test.mjs

Checks a real local deployment, successful receipt, nonempty code, name/deployer and gas. Also checks the generated manifest against its real address/transaction/block/hash. Tests are repeatable checks, not ordinary page actions.

### registry.test.mjs

fixture creates a separate registry/issuer; rejected decodes expected errors; scenario handles repeated setup/cleanup. Cases cover permissions, authorised/unauthorised issuance, bad IDs/zero values/duplicates, original ownership, terminal states, atomic replacement, inactivity, equivalent bulk records, rollback and Merkle tampering. Some invalid bulk transactions are actually submitted to check their writes/events do not survive a revert.

### proof-package.test.mjs

Checks shared package validation: correct package accepted; wrong chain/contract, malformed proofs and within-batch duplicate IDs rejected. Dummy addresses are controlled test inputs, not genuine organisations.

### demo-setup.test.mjs

Creates its own registry and files, seeds demos, deactivates that issuer and repeats setup. Checks role stays inactive, no new approval, original bytes unchanged and lifecycle links intact. It catches the startup permission regression without deactivating the main classroom issuer.

## Frontend workspace entry and settings

### frontend/package.json

Declares React/react-dom for screens, ethers for blockchain integration, pdf-lib/qrcode for PDF/QR, the Merkle tool, TypeScript/type descriptions and Vite. dev runs Vite; build runs tsc --noEmit then vite build; preview serves the built dist snapshot. Type checking catches type mistakes; it does not prove the program is bug-free.

### frontend/index.html

The initial browser document. The head has text encoding, mobile viewport, theme/description and browser-tab title. The body has an empty div with id=root and a module reference to src/main.tsx. React fills that div; the entire certificate interface is not hand-written into this file.

### frontend/tsconfig.json

TypeScript checking settings: ES2022 target, browser APIs, module/bundler resolution, JSX, strict checks, noEmit and included source/config. noEmit means TypeScript checks without making its own separate JavaScript files; Vite builds. skipLibCheck reduces checking of supplied declaration files, not our source checks.

### frontend/vite.config.ts

Development host/port 127.0.0.1:5173, preview 127.0.0.1:4173, strictPort true. A fixed port avoids silently changing QR URLs and wallet site permissions. Vite may re-optimise cached dependencies after configuration changes. This is server/build configuration, not smart-contract policy.

## frontend/src: browser code

### main.tsx

Imports React, createRoot, App and styles. Finds index.html's root div and mounts App inside StrictMode. This is the interface-code entrance. StrictMode helps reveal development lifecycle mistakes; it does not independently register transactions.

### App.tsx

The screen organiser. Defines six tabs and lazy-loads their page components, displays header/wallet/connection/footer and supplies each page with connection/account/permissions. State remembers loading/error, refresh attempt, revision after changes, selected tab and roles. Effects check the deployment and read the selected wallet's admin/issuer permissions. useWallet handles MetaMask. Suspense supplies a loading message while a lazy page loads. changed increments revision after successful writes so dependent lists/results refresh.

Opening a tab changes the view, not your identity. The selected authorised wallet address and contract permissions determine authority. A full page reload may clear React's temporary form/account state.

### blockchain.ts

Defines NetworkConfig, Deployment and Connection type shapes. loadNetwork reads the trusted JSON. readConnection fetches deployment metadata, rejects a missing/non-JSON response, checks address/network, retrieves the deployment block and code, and calls projectName/deployedBy to confirm identity. It returns the connection description and closes its temporary provider. It is the initial connection checker, not a registration function. Block-hash checks catch stale metadata after a fresh local chain.

### registry.ts

The reusable browser-to-blockchain layer. Pages call these helpers rather than repeat ethers code.

| Name | Content/job |
| --- | --- |
| Certificate | Type describing direct record fields |
| HistoryItem | Type for action/time/wallet/transaction/block/order/related ID |
| BatchRecord | Type for root/issuer/time/count |
| STATUS | Numeric Solidity status to human labels |
| timestampCache | Browser-memory map of fetched block timestamps |
| toCertificate | Converts ethers results/big integers into display values |
| withRead | Creates provider, validates session, runs read callback, closes provider |
| readCertificate | Calls getCertificate and converts its struct |
| issuerApproved | Reads current issuer permission |
| readPermissions | Reads administrator and issuer roles |
| listCertificates | Filters issuance events by issuer/recipient, then reads current records |
| history | Queries logs, deduplicates, orders and attaches cached block timestamps |
| readIssuers | Finds approved-wallet history and today's permissions |
| readBatch | Reads root/issuer/time/count |
| verifyMembership | Calls read-only contract proof verification |
| readableError | Friendly wallet/contract/provider error messages |
| writeContract | Checks session/network, gets MetaMask signer, sends function call, waits for successful receipt and reports status |
| verificationUrl | Builds a URL with certificate query parameter |
| saveFile | Makes/revokes a temporary Blob download URL; no server upload |

A provider reads without needing a wallet; BrowserProvider connects to MetaMask for a signer. History sorts block, transaction and log positions and queries both sides of replacements. Stored state supplies current status. Session checks repeat before reads/writes because a node could restart after the page initially loaded.

### pdf.ts

sha256File takes Blob bytes, uses Web Crypto SHA-256 and returns a 0x-prefixed fingerprint. requirePdf checks the 20 MB limit and %PDF- header; this is not semantic validation of the document's claims. createCertificatePdf takes ID/name/organisation/role/duration/URL, dynamically loads pdf-lib and qrcode, draws the certificate and embeds the QR before saving bytes.

Human-readable fields normalise pasted tabs/non-breaking/repeated whitespace. Empty display fields are rejected and unsupported font characters get a clear message. IDs/URLs are not silently normalised into a different identity. Long text is sized to fit. This function returns a final file, not a blockchain record. The built-in Helvetica template supports Latin text; other scripts can use an externally prepared PDF.

### useWallet.ts

Reusable MetaMask hook with account/error/busy state and connect action. connect checks MetaMask, requests authorised accounts, switches/adds the local chain, verifies chain ID and rereads accounts. Its effect listens for account/network/disconnect events and clears the displayed account until rechecked. Consequently changing MetaMask's selected account can require reconnecting on the site. The hook does not import keys or issue a certificate. A wallet being open is not proof that the site is using the intended account.

### useTransaction.ts

Reusable busy/status/error state for writes. send(method,args) clears old messages, prevents repeats while busy, calls registry.writeContract and supplies a status callback. On success it calls onConfirmed to refresh data and returns true. On failure it shows a readable error and returns false. finally clears busy. Different pages share this behaviour instead of reimplementing confirmation handling.

### styles.css

Visual rules: base font/colours/sizing/focus; topbar/navigation/connection layout; panels/forms/inputs; action buttons; badges/notices/errors/transaction messages; record tables; timeline; gas bars; mobile media queries. A CSS class such as panel is a named group of visual instructions. CSS does not grant permissions or change registered data. Disabling a button helps the user; Solidity is still the security boundary.

## frontend/src/pages: every visible tab

### VerifyPage.tsx

Public lookup, local PDF hashing and results. State holds ID/record/issuer permission/file/hash/errors/loading/history. A query parameter opens QR-linked IDs. A submitted lookup reads the current record, issuer approval and histories. Effect cleanup ignores obsolete requests; a file version counter prevents an older hash overwriting a newer selection.

It displays integrity separately from lifecycle, shows issuer/recipient/time/hash, navigates previous/replacement IDs and includes the demo download accordion. Timeline renders ordered actions and block/transaction/log details; explorer links are only used if configured. historyApi updates the visible browser query URL. No issuance or wallet signature is needed here.

### IssuerPage.tsx

The organisation screen. State holds form values, prepared File/hash/ID, busy/errors, lifecycle target IDs and issued records. Its effect lists records issued by the connected wallet. prepare(file?) uses an existing final PDF or creates one from the text fields, then hashes final bytes. download saves it locally. registrationBlockedReason explains missing account/permission/recipient/file or a busy operation beside the action.

Register calls useTransaction with issueCertificate and ID/hash/recipient. Revoke passes an existing ID. Replace passes original ID and newly prepared replacement ID/hash/recipient. The table links issued records to public verification. Generating needs all printable text fields; selecting an already-finalised PDF needs its ID/recipient instead. Preparing/downloading alone does not register. The MetaMask account name does not determine approval.

### AdminPage.tsx

State holds target address, issuer list and errors. Validates the address, displays the current wallet's admin permission, calls approveIssuer/deactivateIssuer through useTransaction and refreshes the list after changes. The table distinguishes approved/inactive. The organisation's real-world identity must be checked outside the app; this page records the administrator's trust decision.

### StudentPage.tsx

State holds recipient records, errors and loading. When account/connection/revision changes, lists issuance events addressed to that wallet and reads current records. Displays IDs/issuers/statuses/verification links. It submits no transaction, stores no PDF and creates no special student role. The registered recipient address determines which records appear.

### BatchPage.tsx

Two workflows. prepare(files) validates/hashes multiple final PDFs, uses filenames as batch IDs and assigns one recipient. register builds the shared proof package, sends registerBatch and enables export after confirmation. importPackage validates JSON/size/schema/trusted chain/contract. verify hashes the selected PDF, checks its entry and registered root/count, calls proof verification and displays issuer information.

working locks file/package/entry inputs during asynchronous operations so an old result cannot appear beside changed inputs. Registration needs an approved issuer; checking needs no wallet. It explicitly separates batch membership from direct-record uniqueness and lifecycle. Imported files cannot replace trusted network/ABI settings.

### GasPage.tsx

Defines experiment row/report types. On opening, fetches actual results.json with no-store and validates its shape. Formats numbers/null failures, draws proportional gas-per-certificate bars for 1/10/100 cases, renders issuance/failure/setup tables and offers JSON/CSV downloads. It does not run experiments or invent data. Reopen the page after rerunning benchmarks to load fresh exports. Merkle reduced state is labelled separately from equivalent individual/bulk full records.

## Shared folder

### shared/merkle.mjs

Common encoding/validation for Node scripts and browser. LEAF_TYPES is string, bytes32, address. makeProofPackage validates inputs, nonzero hashes/recipients and within-batch ID uniqueness; uses StandardMerkleTree; returns schema version, chain/contract/batch/root and entries/proofs. validateProofPackage rejects wrong trusted network/contract, malformed shapes/entries/proofs, oversized packages and duplicates. It returns data, not new trusted connection settings. PDF SHA-256 and Merkle double-Keccak have different jobs.

### shared/merkle.d.mts

TypeScript descriptions for that JavaScript module: BatchEntry, ProofPackage, LEAF_TYPES and function signatures. Allows frontend type checks without duplicating runtime code. It is a description of inputs/outputs, not another Merkle algorithm or storage file.

## Root tests folder

### tests/app.spec.ts

Playwright runs actual browser workflows. Helpers load the manifest/demo paths, wait for connection and connect/switch a test wallet. installLocalTestWallet injects a test-only EIP-1193 adapter that delegates to the real Hardhat RPC/unlocked accounts. It does not invent successful chain state and is not shipped as the app's wallet. Actual MetaMask extension approval remains manual.

The inspected file contains 18 cases: original match/history; edited mismatch; matching revoked file; replacement links; unknown/non-PDF; absent MetaMask; missing deployment/RPC; stale metadata; valid batch proof; wrong-network/tampered proof; actual gas values; admin UI writes; issuer PDF/registration/student/correction/revocation; mobile layout; batch registration/export; input locking; pasted whitespace/unsupported fonts; and readiness explanations. Some integration tests add labelled test records; test output folders can be cleaned/replaced by later runs.

## Existing docs folder files

### PHASE_1_REPORT.md

Historical initial setup report: files, explanation, decisions, actual checks and viva/demo questions. It refers to the earlier ProjectIdentity contract that was later replaced by CertificateRegistry. Historic text is not the live application's source of truth.

### PHASES_2_TO_9_REPORT.md

Later phase reports with summaries, files, deep explanation, tradeoffs, running/demo steps, questions and limitations. Shared files implement features from several phases. The reports do not execute anything.

### PROJECT_EXPLAINED.md

Click-to-blockchain walkthrough, source map, demonstration script and viva answers covering permissions, signatures, hashing, lifecycle, events, proofs and gas. Existing local edits to this document were preserved while writing this new guide.

### RUN_AND_DEMO.md

Step-by-step operational guide: root startup, sample checks, three test accounts, issuing/correcting/revoking, batches, testing and stopping/resuming. It distinguishes normal startup from reinstalling libraries.

### VALIDATION.md

Actual test/build/benchmark evidence, methodology, dependency advisories and later focused regression results. Full-suite runs and focused checks are recorded separately; the most recent test output is not automatically a full-suite result.

### EXPLORER_GUIDE.md and EXPLORER_INVENTORY.txt

The new study references for this request. This document explains meaning and connections. The inventory lists exact discovered filenames and top-level package descriptions. Neither changes the application or blockchain state.

## frontend/public: data served by the local website

### network.local.json

Trusted settings: chainId 31337, Hardhat Local, RPC http://127.0.0.1:8545 and nativeCurrency Test Ether/ETH with 18 decimals. Currency metadata names/formats local units; it does not create a token or set a real price. Both Node helpers and browser code read this file.

### deployment.local.json

Generated after deployment. chainId identifies the network; address locates the contract; deploymentBlock/hash identify creation/session; transactionHash identifies the deployment transaction; abi describes callable functions/events/errors; buildFingerprint identifies compiled bytecode. It stores no keys and no complete certificate ledger. Editing its address does not deploy a contract.

### demo subfolder: every file

| File | Contents |
| --- | --- |
| DEMO-ACTIVE.pdf | Original whose direct record is initially active |
| DEMO-ACTIVE-edited.pdf | Changed bytes for mismatch testing; not separately registered |
| DEMO-REVOKED.pdf | Original actually issued then revoked |
| DEMO-OLD.pdf | Original superseded by a correction |
| DEMO-NEW.pdf | Replacement linked from DEMO-OLD |
| DEMO-BATCH-proofs.json | Schema/network/contract/batch/root plus two entries with ID/hash/recipient/sibling proofs |

Public assets are available through the local site. Personal PDFs selected in the forms are not silently saved here. A personal browser-generated PDF downloads to the user's chosen location, normally Downloads. These public documents are labelled demos.

### benchmarks/results.json

The full experiment export: schema/build fingerprint, run timestamp, compiler/network/hardfork/block-limit metadata, notes and nine rows with costs/transaction hashes/failures. GasPage reads it. Editing a displayed number would not change the actual transaction receipt; regenerate with the benchmark script.

### benchmarks/results.csv

Core numeric fields as spreadsheet columns, including size/method/success/transaction count/total gas/per-certificate gas/savings/proof bytes/setup costs/error. Exporting JSON and CSV makes the experiment inspectable outside the website.

## Generated contract files

### contracts/artifacts/contracts/CertificateRegistry.sol/CertificateRegistry.json

Compiled artifact. contractName/sourceName identify its source; abi is the external calling menu; bytecode creates the program; deployedBytecode describes runtime code; link/immutable references help tooling; buildInfoId identifies its compilation record. ContractFactory consumes it. It is not a backup of the live certificates mapping.

### contracts/artifacts/contracts/CertificateRegistry.sol/artifacts.d.ts

Generated TypeScript descriptions of this artifact for tooling. Not a second handwritten contract.

### contracts/artifacts/artifacts.d.ts

Top-level generated artifact/type mapping. Also type information rather than live state.

### contracts/artifacts/build-info/solc-0_8_28-<build-id>.json

Compiler-input record: exact compiler versions/type, source-name mapping, source contents/settings and input. The inspected build includes our registry and OpenZeppelin AccessControl, IAccessControl, Context, Hashes, MerkleProof, ERC165 and IERC165. Imported source is supplied library code, not extra team-written contracts.

### contracts/artifacts/build-info/solc-0_8_28-<build-id>.output.json

Corresponding compiler output: contracts, ABI/bytecode/metadata and diagnostics. The build ID pairs input/output and can change after compiling. Exact current filenames are in the inventory.

### contracts/cache/compile-cache.json

Compiler bookkeeping: which sources/configurations were compiled and which outputs can be reused. A cache is a bookmark to avoid repeating work. This file can retain a historical ProjectIdentity source-path entry although the current source/app uses CertificateRegistry. It is not your blockchain ledger.

### contracts/cache/build-info and contracts/node_modules

These directories were present but contained no separately listed files in the inspected snapshot. Tools may populate them. npm workspaces commonly hoist shared packages into root node_modules instead of copying them into each workspace.

## frontend/dist: the built website

### index.html

Production entry HTML that refers to built assets, unlike source index.html's direct main.tsx reference.

### assets: every file family in the snapshot

| Prefix | Contents |
| --- | --- |
| index-*.js | Compiled app/shared dependencies/runtime |
| index-*.css | Combined/minified stylesheet |
| AdminPage-*.js | Compiled administrator screen |
| IssuerPage-*.js | Compiled issuer screen |
| StudentPage-*.js | Compiled student screen |
| VerifyPage-*.js | Compiled verifier/timeline screen |
| BatchPage-*.js | Compiled batch screen and relevant code |
| GasPage-*.js | Compiled comparison screen |
| pdf-*.js | Built browser document/hash helpers |
| useTransaction-*.js | Shared compiled transaction hook |
| es-*.js | Dynamically loaded PDF library |
| browser-*.js | Dynamically loaded QR library |
| rolldown-runtime-*.js | Bundler module/chunk-loading helpers |

The suffixes are build identifiers; the inventory has exact names. Minification compresses spaces/names for delivery. Multiple chunks exist because selected pages/heavy libraries load when needed, not because the project has multiple competing websites. Edit src and rebuild rather than hand-edit these outputs.

### Other dist copies

network.local.json, deployment.local.json, all six demo assets and the two results files are copied from public at build time. They are snapshots and can be older than current development outputs. npm start serves development source/public; dist is build output. Rebuild after deployment/config changes before using a production preview.

## output/pdf: the test pack

### certificate-test-pack: every file

| File | Contents |
| --- | --- |
| 01_ACTIVE_original.pdf | Exact DEMO-ACTIVE original copy |
| 02_ACTIVE_edited.pdf | Changed duration text and a mismatch-testing label |
| 03_REVOKED_original.pdf | Exact DEMO-REVOKED original copy |
| 04_REVOKED_edited.pdf | Changed role text and a mismatch-testing label |
| 05_SUPERSEDED_original.pdf | Exact DEMO-OLD original copy |
| 06_REPLACEMENT_original.pdf | Exact DEMO-NEW original copy |
| expected-results.json | File/lookup ID/expected integrity/lifecycle/SHA-256 and live-check flag |
| START_HERE.md | Upload steps and expected results |

certificate-test-pack.zip next to that folder compresses the pack. None of these files is executable application code. Their presence does not register them. A fresh chain can generate new demo bytes; use refreshed files rather than old extracted copies.

## test-results and tmp

### test-results/.last-run.json

Playwright's status and failed-test IDs for the latest run. It can describe a focused run, not the whole suite. A passing last-run file alone does not prove every test was executed. Only this file remained in the inspected snapshot.

### Other test-results files when present

Screenshots show browser states; downloaded PDFs/JSON come from test interactions; error-context.md describes a failed state; videos/traces may appear if configured. Later tests can clean these outputs. They are not permanent certificate storage.

### tmp/pdfs/test-pack/*.png

Six rendered images named after the six test PDFs, used for visual document review. They do not participate in hashing or verification.

### tmp/pdfs/whitespace-fix/certificate.png

Rendered review image for the pasted-whitespace PDF regression. Also inspection output, not application data.

## Installed libraries: node_modules

There were 13,270 library files at inspection. We did not handwrite these. They contain supplied implementations, metadata, licences, documentation, type declarations, fonts/images, tests and platform binaries. The inventory lists every filename and top-level package description, allowing you to locate any unfamiliar one.

Important packages:

| Package/family | What it supplies |
| --- | --- |
| react / react-dom | Components/state and mounting into the browser document |
| ethers | Node providers, wallet signers, contract calls and Ethereum data |
| hardhat | Compilation, local development network and tooling |
| @openzeppelin/contracts | Imported Solidity permission/proof utilities |
| @openzeppelin/merkle-tree | Compatible off-chain trees/proofs |
| pdf-lib / qrcode | Document creation/editing and QR images |
| typescript | Type checker/tools |
| vite / rolldown | Development server and production bundler |
| @playwright/test / playwright / playwright-core | Test runner/browser automation |
| @types/* / csstype / undici-types | Static type descriptions |
| @nomicfoundation/edr* | Hardhat execution engine/native Windows binding |
| @nomicfoundation/solidity-analyzer* | Solidity analysis and platform components |
| @noble/* / @scure/* / ethereum-cryptography | Supplied cryptographic primitives |
| @ethereumjs/* | Ethereum transaction/protocol utilities |
| @metamask/* | ABI/schema/data utilities used by packages; not your Chrome wallet or its secrets |
| @pdf-lib/* / pako / pngjs | Font/image/PNG/compression support |
| chokidar / readdirp / fdir / tinyglobby / picomatch | Watching/finding files |
| yargs / cliui / enquirer / ANSI/colour packages | Terminal arguments/prompts/output |
| zod / @metamask/superstruct | Data validation inside tools |
| ws / undici / micro-ftch | Network connections/requests |

Direct dependencies are declared by our package.json files; transitive dependencies are required by those libraries. Some platform-specific packages are installed but not used on Windows. A native .node file can stay locked while Hardhat runs, explaining the earlier reinstall issue.

Inside a package, package.json describes the package, README documents it, LICENSE contains its terms, src contains source when supplied, lib/dist/esm/cjs contain distributed variants, and .d.ts files contain types. These are patterns: not every package has every subfolder. Refer to the complete inventory for actual names. Do not edit installed library copies as your app source; reinstalling replaces them.

### node_modules/.bin

Command launchers such as hardhat/vite/tsc/playwright, often with Windows .cmd/.ps1 variants. npm scripts add them to the command search path. A partial installation can remove them and cause a command-not-recognised error. They contain no certificate policy.

### node_modules/.package-lock.json

npm's internal installed-tree metadata. Separate from the root lockfile kept in source history.

### node_modules/@icv/contracts and @icv/frontend

Workspace links pointing to the real directories. A link is a pointer, not an extra independent application. The inventory avoids repeatedly traversing these links.

### frontend/node_modules/.vite/deps

Vite's browser dependency cache. _metadata.json stores configuration/lock/browser/build hashes and optimised/chunk mapping. package.json describes the generated module format. react.js, react-dom_client.js, ethers.js, pdf-lib.js, qrcode.js and @openzeppelin_merkle-tree.js are browser-prepared libraries. react_jsx-dev-runtime.js supports development JSX; hashed react/rolldown chunks are shared helpers. .map companions help debugging. Saving Vite settings or changing installation can regenerate them.

### frontend/node_modules/.vite-temp

Temporary processed Vite configuration can appear here. It was empty in the inspected file snapshot. It is not certificate or wallet state.

## .git: the hidden history folder

Git tracks source versions. It is not the blockchain. A Git commit/hash and a certificate transaction/block/hash are different things.

| File/folder | Purpose |
| --- | --- |
| HEAD | Current branch/commit pointer |
| config | Repository settings/remotes/options, not Hardhat settings |
| description | Git repository description, not website text |
| index | Staging-area snapshot for a future commit |
| COMMIT_EDITMSG | Last commit-message edit text |
| refs/heads | Branch pointers |
| refs/tags when present | Tag pointers |
| logs/HEAD and logs/refs | Local pointer-change history |
| objects/<prefix>/<hash> | Compressed content/tree/commit objects identified by hashes |
| info/exclude | Local ignore rules in addition to .gitignore |
| hooks/*.sample | Supplied, inactive example hook scripts |

The 14 hook examples present were applypatch-msg.sample, commit-msg.sample, fsmonitor-watchman.sample, post-update.sample, pre-applypatch.sample, pre-commit.sample, pre-merge-commit.sample, pre-push.sample, pre-rebase.sample, pre-receive.sample, prepare-commit-msg.sample, push-to-checkout.sample, sendemail-validate.sample and update.sample. They illustrate checks/actions around patching, committing, messages, merging, pushing, rebasing, receiving changes and file monitoring. They are not active app logic. The inventory records individual internal filenames; do not hand-edit history objects to modify the application.

## The connections: follow a click

### Startup

```text
Root package.json start
 -> scripts/start.mjs
 -> Hardhat config + compiler settings -> artifacts
 -> local node
 -> deploy.mjs -> local.mjs -> ContractFactory -> confirmed contract
 -> public/deployment.local.json
 -> demo.mjs -> demo-setup.mjs -> PDF fixtures + actual writes + proof JSON
 -> make-test-pdfs.mjs -> originals/edits/ZIP
 -> benchmark.mjs when needed -> JSON/CSV
 -> Vite -> browser
```

### Website entrance

```text
index.html -> main.tsx -> App.tsx
 -> blockchain.ts -> network/deployment JSON -> node identity checks
 -> useWallet.ts -> permitted MetaMask account
 -> registry.readPermissions -> contract roles
 -> selected page
```

### Generate and register

```text
IssuerPage form -> prepare()
 -> pdf.createCertificatePdf -> QR + final bytes
 -> pdf.sha256File -> fingerprint
 -> Download -> your chosen Downloads location
 -> Register -> useTransaction.send
 -> registry.writeContract -> MetaMask signer
 -> CertificateRegistry.issueCertificate -> _create -> state + event
 -> receipt -> Confirmed -> App revision -> updated data
```

Choosing an existing PDF takes prepare(file) instead of generating a new one.

### Verify

```text
VerifyPage ID -> registry.readCertificate -> contract.getCertificate
Local PDF -> requirePdf + sha256File -> compare fingerprints
Stored lifecycle + issuer approval -> separate current status
registry.history -> event filters -> ordering + block timestamps
 -> results and related-record links
```

This read does not create another record or require a wallet signature.

### Batch proof

```text
JSON -> shared.validateProofPackage
PDF -> SHA-256
registry.readBatch -> registered commitment
registry.verifyMembership -> contract.verifyBatchCertificate
 -> standard double-Keccak leaf + MerkleProof -> bool
 -> membership result, separate from direct lifecycle
```

### Gas comparison

```text
benchmark.mjs -> fresh experiment contracts -> actual receipts -> JSON/CSV
GasPage -> fetch exported JSON -> bars/tables/downloads
```

## Where data actually lives

| Thing | Location |
| --- | --- |
| Contract rules before compilation | Solidity source |
| Executing code/current certificates | Deployed registry in the running local node |
| ABI/creation code | Generated artifact JSON |
| App's selected contract/session | deployment.local.json |
| Form values/loading/selected account | React/browser memory |
| Personal final PDF | User-selected download location |
| Public demo documents/proofs | frontend/public/demo |
| Human names/internship text | PDF contents, not separate on-chain fields |
| Imported wallet secrets | MetaMask management, not our repository |
| Measured gas data | public/benchmarks exports |
| Versioned source history | Git |

PDF SHA-256 identifies exact document bytes. A Merkle root commits to a batch. A transaction hash identifies an operation; a block hash identifies a block/session. A build fingerprint identifies compiled code. Long 0x strings have different meanings; they are not all certificate hashes.

## Study order

Start with main/App to understand the website entrance. Read IssuerPage/pdf for the form/final file/fingerprint. Read registry.writeContract and contract.issueCertificate for the signed write. Read VerifyPage and the read/history helpers for checking. Then read shared Merkle helpers, BatchPage and contract proof verification; finally benchmark/GasPage. Configuration, setup, tests and docs support that path.

You should understand the handwritten source and why each supplied tool/output exists. You do not need to memorise every internal library file to explain the project. If any exact filename is unfamiliar, search the inventory and match its package/folder/file family to this guide.

## Clickable index of every original project file

These links open the inspected files on this laptop. The inventory is a snapshot from before the two explorer-reference documents were created.

- [.gitignore](<C:/Users/hp/OneDrive/Desktop/Documents/ChatGPT/blockchain 2/.gitignore>)
- [BUILD_PLAN.md](<C:/Users/hp/OneDrive/Desktop/Documents/ChatGPT/blockchain 2/BUILD_PLAN.md>)
- [README.md](<C:/Users/hp/OneDrive/Desktop/Documents/ChatGPT/blockchain 2/README.md>)
- [contracts/compiler-settings.json](<C:/Users/hp/OneDrive/Desktop/Documents/ChatGPT/blockchain 2/contracts/compiler-settings.json>)
- [contracts/contracts/CertificateRegistry.sol](<C:/Users/hp/OneDrive/Desktop/Documents/ChatGPT/blockchain 2/contracts/contracts/CertificateRegistry.sol>)
- [contracts/hardhat.config.ts](<C:/Users/hp/OneDrive/Desktop/Documents/ChatGPT/blockchain 2/contracts/hardhat.config.ts>)
- [contracts/package.json](<C:/Users/hp/OneDrive/Desktop/Documents/ChatGPT/blockchain 2/contracts/package.json>)
- [contracts/scripts/benchmark.mjs](<C:/Users/hp/OneDrive/Desktop/Documents/ChatGPT/blockchain 2/contracts/scripts/benchmark.mjs>)
- [contracts/scripts/demo-setup.mjs](<C:/Users/hp/OneDrive/Desktop/Documents/ChatGPT/blockchain 2/contracts/scripts/demo-setup.mjs>)
- [contracts/scripts/demo.mjs](<C:/Users/hp/OneDrive/Desktop/Documents/ChatGPT/blockchain 2/contracts/scripts/demo.mjs>)
- [contracts/scripts/deploy.mjs](<C:/Users/hp/OneDrive/Desktop/Documents/ChatGPT/blockchain 2/contracts/scripts/deploy.mjs>)
- [contracts/scripts/local.mjs](<C:/Users/hp/OneDrive/Desktop/Documents/ChatGPT/blockchain 2/contracts/scripts/local.mjs>)
- [contracts/scripts/pdf-fixtures.mjs](<C:/Users/hp/OneDrive/Desktop/Documents/ChatGPT/blockchain 2/contracts/scripts/pdf-fixtures.mjs>)
- [contracts/test/demo-setup.test.mjs](<C:/Users/hp/OneDrive/Desktop/Documents/ChatGPT/blockchain 2/contracts/test/demo-setup.test.mjs>)
- [contracts/test/deployment.test.mjs](<C:/Users/hp/OneDrive/Desktop/Documents/ChatGPT/blockchain 2/contracts/test/deployment.test.mjs>)
- [contracts/test/proof-package.test.mjs](<C:/Users/hp/OneDrive/Desktop/Documents/ChatGPT/blockchain 2/contracts/test/proof-package.test.mjs>)
- [contracts/test/registry.test.mjs](<C:/Users/hp/OneDrive/Desktop/Documents/ChatGPT/blockchain 2/contracts/test/registry.test.mjs>)
- [docs/PHASES_2_TO_9_REPORT.md](<C:/Users/hp/OneDrive/Desktop/Documents/ChatGPT/blockchain 2/docs/PHASES_2_TO_9_REPORT.md>)
- [docs/PHASE_1_REPORT.md](<C:/Users/hp/OneDrive/Desktop/Documents/ChatGPT/blockchain 2/docs/PHASE_1_REPORT.md>)
- [docs/PROJECT_EXPLAINED.md](<C:/Users/hp/OneDrive/Desktop/Documents/ChatGPT/blockchain 2/docs/PROJECT_EXPLAINED.md>)
- [docs/RUN_AND_DEMO.md](<C:/Users/hp/OneDrive/Desktop/Documents/ChatGPT/blockchain 2/docs/RUN_AND_DEMO.md>)
- [docs/VALIDATION.md](<C:/Users/hp/OneDrive/Desktop/Documents/ChatGPT/blockchain 2/docs/VALIDATION.md>)
- [frontend/index.html](<C:/Users/hp/OneDrive/Desktop/Documents/ChatGPT/blockchain 2/frontend/index.html>)
- [frontend/package.json](<C:/Users/hp/OneDrive/Desktop/Documents/ChatGPT/blockchain 2/frontend/package.json>)
- [frontend/public/network.local.json](<C:/Users/hp/OneDrive/Desktop/Documents/ChatGPT/blockchain 2/frontend/public/network.local.json>)
- [frontend/src/App.tsx](<C:/Users/hp/OneDrive/Desktop/Documents/ChatGPT/blockchain 2/frontend/src/App.tsx>)
- [frontend/src/blockchain.ts](<C:/Users/hp/OneDrive/Desktop/Documents/ChatGPT/blockchain 2/frontend/src/blockchain.ts>)
- [frontend/src/main.tsx](<C:/Users/hp/OneDrive/Desktop/Documents/ChatGPT/blockchain 2/frontend/src/main.tsx>)
- [frontend/src/pages/AdminPage.tsx](<C:/Users/hp/OneDrive/Desktop/Documents/ChatGPT/blockchain 2/frontend/src/pages/AdminPage.tsx>)
- [frontend/src/pages/BatchPage.tsx](<C:/Users/hp/OneDrive/Desktop/Documents/ChatGPT/blockchain 2/frontend/src/pages/BatchPage.tsx>)
- [frontend/src/pages/GasPage.tsx](<C:/Users/hp/OneDrive/Desktop/Documents/ChatGPT/blockchain 2/frontend/src/pages/GasPage.tsx>)
- [frontend/src/pages/IssuerPage.tsx](<C:/Users/hp/OneDrive/Desktop/Documents/ChatGPT/blockchain 2/frontend/src/pages/IssuerPage.tsx>)
- [frontend/src/pages/StudentPage.tsx](<C:/Users/hp/OneDrive/Desktop/Documents/ChatGPT/blockchain 2/frontend/src/pages/StudentPage.tsx>)
- [frontend/src/pages/VerifyPage.tsx](<C:/Users/hp/OneDrive/Desktop/Documents/ChatGPT/blockchain 2/frontend/src/pages/VerifyPage.tsx>)
- [frontend/src/pdf.ts](<C:/Users/hp/OneDrive/Desktop/Documents/ChatGPT/blockchain 2/frontend/src/pdf.ts>)
- [frontend/src/registry.ts](<C:/Users/hp/OneDrive/Desktop/Documents/ChatGPT/blockchain 2/frontend/src/registry.ts>)
- [frontend/src/styles.css](<C:/Users/hp/OneDrive/Desktop/Documents/ChatGPT/blockchain 2/frontend/src/styles.css>)
- [frontend/src/useTransaction.ts](<C:/Users/hp/OneDrive/Desktop/Documents/ChatGPT/blockchain 2/frontend/src/useTransaction.ts>)
- [frontend/src/useWallet.ts](<C:/Users/hp/OneDrive/Desktop/Documents/ChatGPT/blockchain 2/frontend/src/useWallet.ts>)
- [frontend/tsconfig.json](<C:/Users/hp/OneDrive/Desktop/Documents/ChatGPT/blockchain 2/frontend/tsconfig.json>)
- [frontend/vite.config.ts](<C:/Users/hp/OneDrive/Desktop/Documents/ChatGPT/blockchain 2/frontend/vite.config.ts>)
- [package-lock.json](<C:/Users/hp/OneDrive/Desktop/Documents/ChatGPT/blockchain 2/package-lock.json>)
- [package.json](<C:/Users/hp/OneDrive/Desktop/Documents/ChatGPT/blockchain 2/package.json>)
- [playwright.config.ts](<C:/Users/hp/OneDrive/Desktop/Documents/ChatGPT/blockchain 2/playwright.config.ts>)
- [scripts/make-test-pdfs.mjs](<C:/Users/hp/OneDrive/Desktop/Documents/ChatGPT/blockchain 2/scripts/make-test-pdfs.mjs>)
- [scripts/start.mjs](<C:/Users/hp/OneDrive/Desktop/Documents/ChatGPT/blockchain 2/scripts/start.mjs>)
- [shared/merkle.d.mts](<C:/Users/hp/OneDrive/Desktop/Documents/ChatGPT/blockchain 2/shared/merkle.d.mts>)
- [shared/merkle.mjs](<C:/Users/hp/OneDrive/Desktop/Documents/ChatGPT/blockchain 2/shared/merkle.mjs>)
- [tests/app.spec.ts](<C:/Users/hp/OneDrive/Desktop/Documents/ChatGPT/blockchain 2/tests/app.spec.ts>)
