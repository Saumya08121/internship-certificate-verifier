# Internship Certificate Verifier

A student blockchain project built in nine approved phases. **Current implementation: Phase 1 only.** The interface reads a confirmed local deployment; certificate operations are intentionally scheduled for later phases.

## Open in VS Code

Open this folder using File > Open Folder, or run `code .` from this directory. All commands below run from the project root. On Windows PowerShell, use `npm.cmd` if execution policy blocks `npm.ps1`.

## Requirements

- Node.js 24 LTS and npm (verified with Node 24.15.0).
- Chrome for the optional automated browser checks (the test configuration uses its Windows installation path).
- MetaMask browser extension for the optional wallet connection. The app's blockchain reads require no wallet.

## Run Phase 1

For a first installation, or to repair/reinstall dependencies, stop this project's Hardhat and Vite servers with Ctrl+C before running `npm ci`. On Windows, a running Hardhat node locks its native EDR module and can make reinstallation fail with EPERM. You do not need to reinstall dependencies every time you run the app. If installation was interrupted, stop the servers and rerun `npm ci` before compiling.

Install dependencies and compile:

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

Open http://127.0.0.1:5173. The page should say **Connected to local chain** and display the contract address, on-chain project name, deployment block, deployer and deployment transaction.

Terminal 3, while the chain and frontend are running:

```powershell
npm.cmd run test:ui
```

The chain, frontend and tests use loopback addresses on this laptop. Stop a running server with Ctrl+C. Restarting a fresh Hardhat node resets its records. Run `npm.cmd run deploy` after each fresh node startup, then refresh the interface. Deploying again also creates a new contract; the generated manifest always points at the latest deployment.

## MetaMask setup

1. Install or enable MetaMask in your browser. Keep real assets separate from this local demonstration.
2. Open the running application and click **Connect MetaMask**. Approve the account connection and switch/add network request.
3. If manual setup is needed, add network **Hardhat Local**, RPC **http://127.0.0.1:8545**, chain ID **31337**, currency **ETH**, and leave explorer empty.
4. For the funded test account needed in later phases, use MetaMask's account import option and copy a LOCAL test account private key from the `npm run chain` terminal. Hardhat prints these publicly known test keys. Never save them in source files or use these accounts on a public network. These keys are not committed to this repository.
5. Select that imported test account, connect it to this site and click **Connect MetaMask** again if needed. Account or network changes clear the displayed connection until rechecked.

Phase 1 only requests account/network access; it does not ask MetaMask to sign a transaction. Deployment uses the local node's unlocked test account. Real extension approval and account import are manual steps, not claimed as automated browser coverage.

## How the pieces connect

```text
Solidity source --> Hardhat compiler --> ABI + bytecode
                                           |
Local unlocked test account --> deployment transaction --> Hardhat node
                                           |
                              deployment.local.json
                                           |
React page --> ethers read-only provider --> local node --> contract getters

Optional: React page --> MetaMask --> account access + local network selection
```

A smart contract is a program executed by the blockchain's virtual machine. The compiler turns Solidity into bytecode (the executable program) and an ABI (the description JavaScript uses to call it). Deployment is a transaction that creates the program at an address. A provider reads chain data. A signer authorises transactions; Phase 1 deployment uses an unlocked local test signer, while browser reads only use a provider.

## Reproducible configuration

`contracts/hardhat.config.ts` is the single source for compiler and optimiser settings:

- Solidity 0.8.28, optimiser enabled, 200 runs, Cancun EVM target.
- Local execution hardfork Cancun, chain ID 31337, block gas limit 30,000,000.
- `frontend/public/network.local.json` holds the shared RPC URL and wallet network information. Contract scripts read the same file.
- `package-lock.json` fixes the dependency tree. Use `npm ci` to reproduce it.

Optimisation transforms compiled code to reduce execution work. The runs setting tunes the tradeoff between deployment size and expected repeated use; it is not the number of test executions. Pinning compiler and network settings helps make later gas comparisons meaningful. Gas measures execution work; transaction fees also depend on gas price. Local ETH is test currency.

The deployment script waits for a successful receipt before exporting the address, ABI, chain ID, transaction hash, block number and block hash. The page checks chain ID, deployment block hash, deployed code and contract identity before claiming a connection. The block hash helps detect stale deployment data after a local chain restart.

## Scope and privacy

The final project includes approved issuer permissions, SHA-256 PDF verification, revocation, atomic replacement, QR lookup, issuer/student views, event history, separate Merkle membership proofs, and measured individual/bulk/Merkle gas comparisons. See BUILD_PLAN.md.

PDFs and personal details will stay off-chain. Wallet addresses and on-chain metadata are visible to network participants. The project verifies issuer attestations and document integrity, not real-world attendance or internship quality. Administrator approval remains a central trust decision. A local Hardhat node demonstrates contract behaviour, not independently decentralised consensus.

No database, token, NFT, AI detector or production hosting is needed for this project. Future features will be introduced only in their approved phase.

## References

- Hardhat setup: https://hardhat.org/docs/getting-started
- Hardhat configuration: https://hardhat.org/docs/reference/configuration
- ethers.js v6: https://docs.ethers.org/v6/single-page/
- MetaMask network methods: https://docs.metamask.io/wallet/how-to/manage-networks/add-network/

## Dependency audit at Phase 1 completion

The full `npm audit` reports 3 high-severity findings in the development dependency chain: Hardhat, hardhat-zod-utils and Zod. They trace to the same Zod oversized-collection validation advisory (GHSA-mrhx-c7xc-m3w5). Hardhat 3.22.0 requires Zod 3; the audit's automatic suggestion changes Hardhat to major version 2, and overriding Zod to major version 4 would violate the declared dependency contract. No forced incompatible upgrade was applied.

`npm audit --omit=dev` reports 0 vulnerabilities. The full-tree findings remain a known limitation, not a claim that the complete toolchain has a clean audit. Keep the development servers on loopback and review compatible upstream fixes before any production use.

Advisory: https://github.com/advisories/GHSA-mrhx-c7xc-m3w5
