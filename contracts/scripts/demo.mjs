import { connectLocal, readJson } from "./local.mjs";
import { seedDemo } from "./demo-setup.mjs";

let provider;
try {
  const connection = await connectLocal();
  provider = connection.provider;
  const deployment = await readJson("frontend/public/deployment.local.json");
  const result = await seedDemo(
    provider,
    connection.config,
    deployment,
    new URL("../../frontend/public/demo/", import.meta.url),
  );
  console.log(`Demo registry: ${deployment.address}`);
  console.log(`Admin: ${await (await provider.getSigner(0)).getAddress()}`);
  console.log(`Issuer: ${result.issuerAddress}`);
  console.log(`Student: ${result.recipient}`);
  console.log(
    "Demo IDs: DEMO-ACTIVE, DEMO-REVOKED, DEMO-OLD, DEMO-NEW. Existing certificate status and issuer permissions are preserved on repeated setup.",
  );
  console.log(
    "PDFs and batch proof package are in frontend/public/demo; these are labelled test credentials.",
  );
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  provider?.destroy();
}
