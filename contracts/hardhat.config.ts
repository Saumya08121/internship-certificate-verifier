import { defineConfig } from "hardhat/config";
import compiler from "./compiler-settings.json" with { type: "json" };

export default defineConfig({
  // The benchmark reads this same JSON; compiler settings have one source of truth.
  solidity: compiler,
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
