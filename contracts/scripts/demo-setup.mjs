import { mkdir, writeFile, readFile } from "node:fs/promises";
import { Contract, sha256 } from "ethers";
import { demonstrationPdf } from "./pdf-fixtures.mjs";
import { makeProofPackage } from "../../shared/merkle.mjs";

/// Seed real demonstration transactions without changing an existing issuer's permissions.
export async function seedDemo(provider, config, deployment, directory) {
  const block = await provider.getBlock(deployment.deploymentBlock);
  if (block?.hash !== deployment.deploymentBlockHash)
    throw new Error("Stale deployment; run npm run deploy first.");
  const admin = new Contract(
    deployment.address,
    deployment.abi,
    await provider.getSigner(0),
  );
  const issuer = await provider.getSigner(1);
  const recipient = await (await provider.getSigner(2)).getAddress();
  const issuerAddress = await issuer.getAddress();
  const contract = admin.connect(issuer);
  async function approveForMissingDemoRecords() {
    // Approval is needed only when creating missing fixtures. A normal restart
    // must preserve the administrator's intentional deactivation of an issuer.
    if (!(await contract.isApprovedIssuer(issuerAddress))) {
      await (await admin.approveIssuer(issuerAddress)).wait();
    }
  }
  await mkdir(directory, { recursive: true });
  const hashes = {};
  for (const id of ["DEMO-ACTIVE", "DEMO-REVOKED", "DEMO-OLD", "DEMO-NEW"]) {
    const registered = await contract.getCertificate(id);
    const bytes =
      registered.status === 0n
        ? await demonstrationPdf(id)
        : new Uint8Array(await readFile(new URL(`${id}.pdf`, directory)));
    hashes[id] = sha256(bytes);
    if (registered.status !== 0n && registered.documentHash !== hashes[id])
      throw new Error(
        `Demo PDF ${id} no longer matches its record. Keep your original registered PDF or use a new deployment for fresh examples.`,
      );
    await writeFile(new URL(`${id}.pdf`, directory), bytes);
    if (id !== "DEMO-NEW" && registered.status === 0n) {
      await approveForMissingDemoRecords();
      await (await contract.issueCertificate(id, hashes[id], recipient)).wait();
    }
  }
  if ((await contract.getCertificate("DEMO-REVOKED")).status === 1n)
    await (await contract.revokeCertificate("DEMO-REVOKED")).wait();
  if ((await contract.getCertificate("DEMO-OLD")).status === 1n)
    await (
      await contract.replaceCertificate(
        "DEMO-OLD",
        "DEMO-NEW",
        hashes["DEMO-NEW"],
        recipient,
      )
    ).wait();
  await writeFile(
    new URL("DEMO-ACTIVE-edited.pdf", directory),
    await demonstrationPdf(
      "DEMO-ACTIVE",
      "Edited local demonstration document - bytes have changed",
    ),
  );
  const rows = ["DEMO-ACTIVE", "DEMO-REVOKED"].map((id) => [
    id,
    hashes[id],
    recipient,
  ]);
  const pkg = makeProofPackage(
    rows,
    config.chainId,
    deployment.address,
    "DEMO-BATCH",
  );
  const batch = await contract.getBatch(pkg.batchId);
  if (batch.count === 0n) {
    await approveForMissingDemoRecords();
    await (
      await contract.registerBatch(pkg.batchId, pkg.root, rows.length)
    ).wait();
  } else if (batch.root !== pkg.root) {
    throw new Error(
      "Existing demo batch uses different PDF bytes. Preserve the original files or use a new deployment for fresh examples.",
    );
  }
  await writeFile(
    new URL("DEMO-BATCH-proofs.json", directory),
    JSON.stringify(pkg, null, 2) + "\n",
  );
  return { issuerAddress, recipient, root: pkg.root };
}
