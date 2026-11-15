import { defineConfig } from "hardhat/config";

// Keep these settings fixed when comparing gas in Phase 8.
export default defineConfig({
  solidity: {
    version: "0.8.28",
    settings: {
      optimizer: { enabled: true, runs: 200 },
      evmVersion: "cancun",
    },
  },
  networks: {
    local: {
      type: "edr-simulated",
      chainType: "l1",
      chainId: 31337,
      hardfork: "cancun",
      blockGasLimit: 30_000_000,
    },
  },
});
