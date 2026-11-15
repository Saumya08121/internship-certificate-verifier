import { Contract, JsonRpcProvider, isAddress } from "ethers";

export type NetworkConfig = {
  chainId: number;
  chainName: string;
  rpcUrl: string;
  nativeCurrency: { name: string; symbol: string; decimals: number };
};
export type Deployment = {
  chainId: number;
  address: string;
  deploymentBlock: number;
  deploymentBlockHash: string;
  transactionHash: string;
  abi: ConstructorParameters<typeof Contract>[1];
};
export type Connection = {
  config: NetworkConfig;
  deployment: Deployment;
  projectName: string;
  deployedBy: string;
};

export async function loadNetwork(): Promise<NetworkConfig> {
  const response = await fetch("/network.local.json", { cache: "no-store" });
  if (!response.ok)
    throw new Error("Local network configuration is unavailable.");
  return response.json();
}

export async function readConnection(): Promise<Connection> {
  const config = await loadNetwork();
  const response = await fetch("/deployment.local.json", { cache: "no-store" });
  // Vite may return index.html for a missing file; check the content type too.
  if (
    !response.ok ||
    !response.headers.get("content-type")?.includes("application/json")
  ) {
    throw new Error(
      "No deployment found. Start the local chain, then run npm run deploy.",
    );
  }
  const deployment: Deployment = await response.json();
  if (deployment.chainId !== config.chainId || !isAddress(deployment.address)) {
    throw new Error(
      "Deployment configuration does not match the trusted local network. Redeploy.",
    );
  }
  const provider = new JsonRpcProvider(config.rpcUrl, undefined, {
    batchMaxCount: 1,
  });
  try {
    const network = await provider.getNetwork();
    if (network.chainId !== BigInt(config.chainId))
      throw new Error("Wrong RPC network. Expected chain 31337.");
    const block = await provider.getBlock(deployment.deploymentBlock);
    if (!block || block.hash !== deployment.deploymentBlockHash) {
      throw new Error(
        "Deployment is from a different local chain session. Run npm run deploy again.",
      );
    }
    if ((await provider.getCode(deployment.address)) === "0x") {
      throw new Error("No contract at this address. Run npm run deploy again.");
    }
    const contract = new Contract(deployment.address, deployment.abi, provider);
    const [projectName, deployedBy] = await Promise.all([
      contract.projectName(),
      contract.deployedBy(),
    ]);
    if (projectName !== "Internship Certificate Verifier")
      throw new Error("Unexpected contract identity. Redeploy.");
    return { config, deployment, projectName, deployedBy };
  } finally {
    // Reads do not need a wallet or a persistent polling connection.
    provider.destroy();
  }
}
