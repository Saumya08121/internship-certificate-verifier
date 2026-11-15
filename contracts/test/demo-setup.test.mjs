import assert from "node:assert/strict";
import { test } from "node:test";
import { readFile } from "node:fs/promises";
import { connectLocal, deployRegistry } from "../scripts/local.mjs";
import { seedDemo } from "../scripts/demo-setup.mjs";

test("repeated demo setup preserves deactivation, original PDFs and existing records on repeat", async () => {
  const { provider, config } = await connectLocal();
  try {
    const { contract, receipt, artifact } = await deployRegistry(provider);
    const deployment = {
      address: await contract.getAddress(),
      deploymentBlock: receipt.blockNumber,
      deploymentBlockHash: receipt.blockHash,
      abi: artifact.abi,
    };
    const directory = new URL(
      `../../test-results/demo-regression-${Date.now()}/`,
      import.meta.url,
    );
    await seedDemo(provider, config, deployment, directory);
    const original = await readFile(new URL("DEMO-ACTIVE.pdf", directory));
    const issuer = await (await provider.getSigner(1)).getAddress();
    await (await contract.deactivateIssuer(issuer)).wait();
    const before = await contract.queryFilter(
      contract.filters.IssuerApproved(issuer),
    );
    await seedDemo(provider, config, deployment, directory);
    assert.equal(await contract.isApprovedIssuer(issuer), false);
    assert.equal(
      (await contract.queryFilter(contract.filters.IssuerApproved(issuer)))
        .length,
      before.length,
      "Repeated setup must not create a fresh approval event",
    );
    assert.deepEqual(
      await readFile(new URL("DEMO-ACTIVE.pdf", directory)),
      original,
    );
    assert.equal((await contract.getCertificate("DEMO-ACTIVE")).status, 1n);
    assert.equal((await contract.getCertificate("DEMO-REVOKED")).status, 2n);
    assert.equal(
      (await contract.getCertificate("DEMO-OLD")).replacementId,
      "DEMO-NEW",
    );
  } finally {
    provider.destroy();
  }
});
