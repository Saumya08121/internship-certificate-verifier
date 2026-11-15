import assert from "node:assert/strict";
import { test } from "node:test";
import { Contract } from "ethers";
import { connectLocal, deployRegistry, readJson } from "../scripts/local.mjs";

test("deploys a real contract on chain 31337 and exposes its identity", async () => {
  const { provider } = await connectLocal();
  try {
    const { contract, receipt } = await deployRegistry(provider);
    assert.equal(receipt.status, 1);
    assert.ok(receipt.gasUsed > 0n);
    assert.notEqual(await provider.getCode(await contract.getAddress()), "0x");
    assert.equal(
      await contract.projectName(),
      "Internship Certificate Verifier",
    );
    assert.equal(
      await contract.deployedBy(),
      await (await provider.getSigner(0)).getAddress(),
    );
  } finally {
    provider.destroy();
  }
});

test("generated frontend manifest points to a confirmed, readable deployment", async () => {
  const { provider, config } = await connectLocal();
  try {
    const manifest = await readJson("frontend/public/deployment.local.json");
    assert.equal(manifest.chainId, config.chainId);
    const receipt = await provider.getTransactionReceipt(
      manifest.transactionHash,
    );
    assert.ok(receipt, "Redeploy after restarting the local chain");
    assert.equal(receipt.status, 1);
    assert.equal(receipt.contractAddress, manifest.address);
    assert.equal(receipt.blockHash, manifest.deploymentBlockHash);
    assert.equal(receipt.blockNumber, manifest.deploymentBlock);
    const readOnlyContract = new Contract(
      manifest.address,
      manifest.abi,
      provider,
    );
    assert.equal(
      await readOnlyContract.projectName(),
      "Internship Certificate Verifier",
    );
  } finally {
    provider.destroy();
  }
});
