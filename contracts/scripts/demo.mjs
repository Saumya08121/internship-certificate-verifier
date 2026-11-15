import { mkdir, writeFile, readFile } from "node:fs/promises";
import { Contract, sha256 } from "ethers";
import { connectLocal, readJson } from "./local.mjs";
import { demonstrationPdf } from "./pdf-fixtures.mjs";
import { makeProofPackage } from "../../shared/merkle.mjs";

let provider;
try {
  const connection = await connectLocal();
  provider = connection.provider;
  const deployment = await readJson("frontend/public/deployment.local.json");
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
  await (await admin.approveIssuer(issuerAddress)).wait();
  const directory = new URL("../../frontend/public/demo/", import.meta.url);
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
        `Demo PDF ${id} no longer matches its record. Start with a fresh deploy.`,
      );
    await writeFile(new URL(`${id}.pdf`, directory), bytes);
    if (id !== "DEMO-NEW" && (await contract.getCertificate(id)).status === 0n)
      await (await contract.issueCertificate(id, hashes[id], recipient)).wait();
  }
  // Repeated runs preserve already-registered original PDFs. Their byte-for-byte
  // originals are reused below rather than overwriting them with regenerated files.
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
    connection.config.chainId,
    deployment.address,
    "DEMO-BATCH",
  );
  const batch = await contract.getBatch(pkg.batchId);
  if (batch.count === 0n)
    await (
      await contract.registerBatch(pkg.batchId, pkg.root, rows.length)
    ).wait();
  else if (batch.root !== pkg.root)
    throw new Error(
      "Existing demo batch uses different PDF bytes. Use npm run demo after a fresh deploy.",
    );
  await writeFile(
    new URL("DEMO-BATCH-proofs.json", directory),
    JSON.stringify(pkg, null, 2) + "\n",
  );
  console.log(`Demo registry: ${deployment.address}`);
  console.log(`Admin: ${await (await provider.getSigner(0)).getAddress()}`);
  console.log(`Issuer: ${issuerAddress}`);
  console.log(`Student: ${recipient}`);
  console.log(
    "Real local records: DEMO-ACTIVE (active), DEMO-REVOKED (revoked), DEMO-OLD -> DEMO-NEW (replacement)",
  );
  console.log(
    "PDFs and batch proof package written to frontend/public/demo; these are labelled test credentials.",
  );
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  provider?.destroy();
}
