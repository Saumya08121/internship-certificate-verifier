# 1. PHASE SUMMARY

Phase 1 establishes a working local blockchain connection for the Internship Certificate Verifier. It creates a two-workspace project, compiles a real Solidity contract, deploys it to a local Hardhat node and has React read its identity. This proves the toolchain works before certificate permissions and records are introduced. Work stopped at Phase 1 as requested.

# 2. FILES CREATED OR CHANGED

All paths below are relative to the project root, C:/Users/hp/OneDrive/Desktop/Documents/ChatGPT/blockchain 2.

- .gitignore: excludes dependencies, compiler outputs, generated deployment metadata, local environments and test outputs.
- package.json: root workspace configuration, Node requirement and commands.
- package-lock.json: exact resolved dependency versions for npm ci.
- BUILD_PLAN.md: agreed nine-phase scope, including timeline and gas comparison.
- README.md: setup, architecture, compiler settings, wallet instructions, privacy and limitations.
- docs/PHASE_1_REPORT.md: this teaching and validation report.
- contracts/package.json: Hardhat/ethers dependencies and contract commands.
- contracts/hardhat.config.ts: pinned compiler, optimiser, execution hardfork and local network settings.
- contracts/contracts/ProjectIdentity.sol: minimal on-chain project identity and deployer.
- contracts/scripts/local.mjs: shared JSON loading, local-chain connection and deployment helpers.
- contracts/scripts/deploy.mjs: confirmed deployment and frontend manifest export.
- contracts/test/phase1.test.mjs: real-node deployment and manifest integration checks.
- frontend/package.json: React, Vite, TypeScript and ethers dependencies and commands.
- frontend/tsconfig.json: strict frontend type checking.
- frontend/vite.config.ts: fixed loopback host and development/preview ports.
- frontend/index.html: browser entry document and metadata.
- frontend/public/network.local.json: shared trusted local RPC and wallet network settings.
- frontend/src/main.tsx: React mount and stylesheet import.
- frontend/src/App.tsx: real blockchain status, deployment details, wallet action and setup guidance.
- frontend/src/blockchain.ts: manifest validation and read-only contract calls.
- frontend/src/useWallet.ts: optional MetaMask account/network connection and change handling.
- frontend/src/styles.css: responsive desktop and mobile presentation.
- playwright.config.ts: Chrome test configuration, one worker and local app URL.
- tests/phase1.spec.ts: five browser checks against the live local deployment, plus explicit error-path fault injection.

Generated and deliberately not committed: frontend/public/deployment.local.json (public deployment metadata), contracts/artifacts and contracts/cache (compiler output), frontend/dist (production build), test-results (browser screenshots and run metadata), node_modules (installed packages).

# 3. HOW IT WORKS (DEEP EXPLANATION)

## Compile the contract

A smart contract is a program executed by the blockchain's virtual machine. ProjectIdentity is deliberately small: it proves deployment and reading work and does not pretend to implement certificates yet.

The contract declares projectName as a public constant. Constant means its value cannot change. Public makes Solidity generate a getter function, so JavaScript can call projectName(). deployedBy is public and immutable: it is assigned once during deployment. The constructor takes no arguments and saves msg.sender, the account that created the contract. The generated deployedBy() getter returns that address. This phase has no contract events or certificate operations.

Hardhat reads hardhat.config.ts. Solidity 0.8.28 compiles the contract into bytecode (the executable instructions) and an ABI (the description ethers uses to encode function calls and decode responses). Optimisation is enabled with 200 runs; this tunes a code-size versus execution-cost tradeoff, not the number of tests. The EVM target and local execution hardfork are Cancun. The local chain ID is 31337 and block gas limit is 30,000,000. These choices are explicit to support fair later gas experiments. Compilation can fail on Solidity errors or if the pinned compiler cannot be downloaded on first use.

## Connect and deploy

readJson(relativePath) loads project JSON relative to a stable source-file URL rather than depending on the terminal's directory. It strips an optional Windows UTF-8 BOM and fails if a file is missing or invalid.

connectLocal() reads network.local.json and creates an ethers JsonRpcProvider. A provider is a connection for reading the blockchain and sending RPC requests. RPC is the request/response interface exposed by the node. The helper checks the reported chain ID against 31337 and returns the config and provider. It fails if the node is unavailable or the network is wrong.

deployIdentity(provider) loads the compiled ABI and bytecode, requests local signer 0 and uses ContractFactory to create a deployment transaction. A signer authorises transactions. Here Hardhat's local node supplies an unlocked test account; no secret is saved in the project. The helper waits until the contract exists and the transaction has a successful receipt, then returns the contract, receipt and artifact. A receipt records the result of an included transaction, including its block, status and gas used. Deployment fails if compilation has not run, the account is unavailable or the transaction cannot execute.

deploy.mjs calls those helpers and writes deployment.local.json only after confirmation. It exports the chain ID, contract address, deployment block number/hash, transaction hash and ABI. The address locates the program; the block hash identifies the particular deployment block. The script prints actual values and closes the provider even on failure. It does not export private keys.

Gas measures the execution work a transaction consumes. The measured Phase 1 deployment used 116456 gas. This is deployment work, not the certificate benchmark scheduled for Phase 8. Monetary fees depend on gas price; local ETH is test currency.

## Read from React

main.tsx mounts App in the HTML root. App uses state for the connection, loading flag, error and refresh attempt. Its effect calls readConnection on mount and refresh. A cleanup flag prevents an old request from updating an unmounted component or replacing the result of a newer refresh.

loadNetwork() fetches the shared trusted local network settings. readConnection() fetches the generated deployment manifest, rejects a missing/non-JSON response, validates its address and chain ID, and connects directly to the local RPC. It checks the actual network, deployment block hash and deployed code before constructing an ethers Contract. It calls projectName() and deployedBy() with a provider, not a signer, and returns the real values to App. Failure becomes a visible message instead of an invented address. The block hash helps detect an old manifest after restarting a fresh local chain. The provider is destroyed after reading to avoid leaving polling connections open.

App displays the confirmed deployment details and offers Refresh connection. The UI contains no invented certificate records, statistics or benchmark numbers. The address comes from the deployment receipt, and the displayed project name and deployer come from contract getters.

## Optional MetaMask connection

useWallet() handles the optional Connect MetaMask button. It takes no arguments and exposes account, error, busy and connect to App. connect() checks for MetaMask, requests account access, requests the configured local chain, adds the chain if MetaMask reports it is unknown, verifies the final chain ID and rereads the selected account. A rejected request becomes an understandable cancellation message; a missing extension also has guidance. Listeners clear the displayed account after account, network or disconnect events; reconnecting rechecks it. Listeners are removed when the hook unmounts.

This phase does not request a transaction signature in the browser. Connecting a wallet is different from signing a transaction. Reading the deployed contract does not require account access, so the public page works without MetaMask.

```text
Solidity --> Hardhat compiler --> ABI + bytecode
                                    |
Local signer --> deployment transaction --> Hardhat node
                                    |
                       confirmed receipt --> deployment JSON
                                                    |
React --> manifest validation --> ethers provider --> node --> contract getters

Optional React action --> MetaMask --> approve account + select chain 31337
```

# 4. DESIGN DECISIONS AND TRADE-OFFS

- Two npm workspaces separate contracts from frontend without introducing a backend or database.
- Plain ethers deployment and Node's built-in test runner keep the initial toolchain small. Hardhat handles compilation and the local chain. These tests require the node and deployment to exist; they are integration checks, not isolated unit tests.
- The minimal identity contract demonstrates a genuine end-to-end connection. AccessControl and certificate storage belong to Phase 2.
- The generated manifest removes manual address copying and records the starting block needed for later event reads. It is ignored by Git because a fresh local chain needs a fresh deployment.
- Compiler and network settings are pinned in one Hardhat config. The shared RPC/wallet file avoids duplicating connection settings across frontend and deployment scripts. The lockfile fixes installed package versions.
- The local chain is a learning and testing environment, not a demonstration of independent decentralised consensus. An administrator will remain the issuer approval authority.
- Browser tests use the installed Windows Chrome path. Change playwright.config.ts if Chrome is installed elsewhere. Real MetaMask approval remains a manual check.

# 5. HOW I CAN RUN AND TEST IT MYSELF

Open the project folder in VS Code. Commands run from the project root. npm.cmd avoids the Windows execution policy issue that can block npm.ps1.

First installation:

```powershell
npm.cmd ci
npm.cmd run compile
```

Terminal 1, leave running:

```powershell
npm.cmd run chain
```

Terminal 2:

```powershell
npm.cmd run deploy
npm.cmd test
npm.cmd run build
npm.cmd run dev
```

Open http://127.0.0.1:5173. In Terminal 3, while both servers run:

```powershell
npm.cmd run test:ui
```

Actual successful output from this phase (npm wrapper banners omitted):

```text
Compiled 1 Solidity file with solc 0.8.28 (evm target: cancun)

Started HTTP and WebSocket JSON-RPC server at http://127.0.0.1:8545/

Project: Internship Certificate Verifier
Contract: 0x5FbDB2315678afecb367f032d93F642f64180aa3
Chain ID: 31337
Deployment block: 1
Transaction: 0x34d0f0423db10a7887de1912e79829a5186143096c27dee819bae677121e6f4e
Deployment gas used: 116456
Saved frontend/public/deployment.local.json

✔ deploys a real contract on chain 31337 and exposes its identity
✔ generated frontend manifest points to a confirmed, readable deployment
ℹ tests 2
ℹ pass 2
ℹ fail 0

vite v8.3.8 building client environment for production...
✓ 165 modules transformed.
✓ built in 235ms

VITE v8.3.8 ready in 221 ms
Local: http://127.0.0.1:5173/

5 passed (5.6s)
```

The browser checks cover a real wallet-free contract read and refresh, missing MetaMask guidance, missing deployment guidance, unavailable RPC handling and mobile layout without horizontal overflow. Error tests intentionally remove a file response or abort RPC access; they do not fabricate successful chain results. Desktop and mobile screenshots were visually inspected.

Initial attempts to connect from the execution sandbox failed with loopback access errors. Running the servers and integration checks in the same permitted network context resolved that environment restriction. The successful results above came from the real local chain.

The full dependency audit reports 3 high-severity development-chain findings rooted in a Zod advisory, GHSA-mrhx-c7xc-m3w5. Production-only audit (`npm audit --omit=dev`) reports 0 vulnerabilities. The advisory remains documented; forcing the suggested Hardhat major-version downgrade or overriding Zod across incompatible majors was avoided.

MetaMask manual setup: enable the extension, use network Hardhat Local, RPC http://127.0.0.1:8545, chain ID 31337 and symbol ETH; leave explorer empty. Click Connect MetaMask and approve the requests. For later funded transaction demos, import a local test account key from the Hardhat terminal using MetaMask's import option. Never save those keys in the repository or use those accounts for real assets. This manual extension flow has not been claimed as automated test coverage.

# 6. HOW TO DEMONSTRATE THIS PHASE

1. Show ProjectIdentity.sol and say: "This is a small deployed program that exposes its name and the account that deployed it."
2. Compile, start the node and deploy. Point out the confirmed address and transaction in terminal output.
3. Open the interface without connecting a wallet. Compare its address with the deployment output. Say: "The name and deployer shown here are read from the contract through RPC."
4. Click Refresh connection. Explain that this performs another read, not a paid transaction.
5. If MetaMask is enabled, connect and approve the local network. Explain that account connection is preparation for later issuer transactions, not certificate issuance yet.
6. Run the integration and browser checks and show their actual pass counts.

# 7. LIKELY VIVA QUESTIONS

1. What is Hardhat doing? It compiles Solidity and runs an Ethereum-compatible local development chain; we are not implementing a consensus algorithm.
2. What is the difference between ABI and bytecode? Bytecode executes on the virtual machine; the ABI describes how external programs call contract functions and decode results.
3. What is the difference between provider and signer? A provider accesses chain data; a signer authorises transactions. Our page reads with a provider and deployment uses a local test signer.
4. Why does the page work without MetaMask? Public contract reads can go directly to the RPC node and do not require the user's transaction signature or a gas payment.
5. What happens when the local node restarts? A fresh chain loses the old records. We redeploy, regenerate the manifest and refresh the page; the block-hash check helps detect stale metadata.

# 8. KNOWN LIMITATIONS AND NEXT STEP

Only Phase 1 is implemented. Issuer permissions, certificates, hashing, revocation, QR, timelines, Merkle proofs and benchmarks are scheduled for later phases. The UI describes its current scope explicitly. MetaMask account import and approval are manual; no real browser-wallet transaction was signed. Full dependency audit findings remain as documented. The local environment is not a production deployment.

The next phase implements issuer permissions, certificate registration, validation and contract tests. The working local chain and frontend were left running at Phase 1 completion. Fresh-chain restarts require redeployment. Phase 1 is recorded in a dedicated Git commit.

Reply 'approved, continue to Phase 2' when ready.
