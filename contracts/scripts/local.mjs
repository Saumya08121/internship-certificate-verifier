import { readFile } from "node:fs/promises";
import { JsonRpcProvider, ContractFactory } from "ethers";

const projectRoot = new URL("../../", import.meta.url);
export async function readJson(relativePath) {
  return JSON.parse(
    (await readFile(new URL(relativePath, projectRoot), "utf8")).replace(
      /^\uFEFF/,
      "",
    ),
  );
}
export async function connectLocal() {
  const config = await readJson("frontend/public/network.local.json");
  const provider = new JsonRpcProvider(config.rpcUrl, undefined, {
    batchMaxCount: 1,
    cacheTimeout: -1,
  });
  const network = await provider.getNetwork();
  if (network.chainId !== BigInt(config.chainId)) {
    provider.destroy();
    throw new Error(
      `Expected chain ${config.chainId}, received ${network.chainId}`,
    );
  }
  return { config, provider };
}
export async function deployRegistry(provider) {
  const artifact = await readJson(
    "contracts/artifacts/contracts/CertificateRegistry.sol/CertificateRegistry.json",
  );
  const signer = await provider.getSigner(0);
  const factory = new ContractFactory(artifact.abi, artifact.bytecode, signer);
  const contract = await factory.deploy();
  await contract.waitForDeployment();
  const receipt = await contract.deploymentTransaction().wait();
  if (!receipt || receipt.status !== 1)
    throw new Error("Deployment was not confirmed");
  return { contract, receipt, artifact };
}
