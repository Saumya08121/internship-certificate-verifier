import { sha256 } from "ethers";
import { writeFile } from "node:fs/promises";
import { connectLocal, deployRegistry } from "./local.mjs";

let provider;
try {
  const connection = await connectLocal();
  provider = connection.provider;
  const { contract, receipt, artifact } = await deployRegistry(provider);
  const address = await contract.getAddress();
  const manifest = {
    chainId: connection.config.chainId,
    buildFingerprint: sha256(artifact.bytecode),
    address,
    deploymentBlock: receipt.blockNumber,
    deploymentBlockHash: receipt.blockHash,
    transactionHash: receipt.hash,
    abi: artifact.abi,
  };
  // This generated file contains public deployment metadata, never secrets.
  await writeFile(
    new URL("../../frontend/public/deployment.local.json", import.meta.url),
    JSON.stringify(manifest, null, 2) + "\n",
  );
  console.log(`Project: ${await contract.projectName()}`);
  console.log(`Contract: ${address}`);
  console.log(`Chain ID: ${connection.config.chainId}`);
  console.log(`Deployment block: ${receipt.blockNumber}`);
  console.log(`Transaction: ${receipt.hash}`);
  console.log(`Deployment gas used: ${receipt.gasUsed}`);
  console.log("Saved frontend/public/deployment.local.json");
} catch (error) {
  console.error(
    "Deployment failed. Start npm run chain, compile, and try again.",
  );
  console.error(error.message);
  process.exitCode = 1;
} finally {
  provider?.destroy();
}
