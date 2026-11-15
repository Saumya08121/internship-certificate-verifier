import { readFile, writeFile, mkdir, copyFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { Contract, JsonRpcProvider, sha256 } from "ethers";

const source = new URL("../frontend/public/demo/", import.meta.url);
const output = new URL("../output/pdf/certificate-test-pack/", import.meta.url);
const archive = new URL(
  "../output/pdf/certificate-test-pack.zip",
  import.meta.url,
);
const readJson = async (url) =>
  JSON.parse((await readFile(url, "utf8")).replace(/^\uFEFF/, ""));
const cases = [
  {
    id: "DEMO-ACTIVE",
    file: "01_ACTIVE_original.pdf",
    status: "Active",
    edited: "02_ACTIVE_edited.pdf",
    change: "EDITED TEST COPY: internship duration changed to 6 months",
  },
  {
    id: "DEMO-REVOKED",
    file: "03_REVOKED_original.pdf",
    status: "Revoked",
    edited: "04_REVOKED_edited.pdf",
    change: "EDITED TEST COPY: internship role changed to Software Engineer",
  },
  { id: "DEMO-OLD", file: "05_SUPERSEDED_original.pdf", status: "Superseded" },
  { id: "DEMO-NEW", file: "06_REPLACEMENT_original.pdf", status: "Active" },
];
await mkdir(output, { recursive: true });
for (const item of cases)
  item.bytes = await readFile(new URL(`${item.id}.pdf`, source));
const network = await readJson(
  new URL("../frontend/public/network.local.json", import.meta.url),
);
let online = false;
try {
  const result = await fetch(network.rpcUrl, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "eth_chainId",
      params: [],
    }),
    signal: AbortSignal.timeout(1500),
  });
  const data = await result.json();
  online = BigInt(data.result) === BigInt(network.chainId);
} catch {}
if (online) {
  const deployment = await readJson(
    new URL("../frontend/public/deployment.local.json", import.meta.url),
  );
  const provider = new JsonRpcProvider(network.rpcUrl);
  try {
    const block = await provider.getBlock(deployment.deploymentBlock);
    if (block?.hash !== deployment.deploymentBlockHash)
      throw new Error(
        "Stale local deployment. Run npm start before refreshing test PDFs.",
      );
    const registry = new Contract(deployment.address, deployment.abi, provider);
    for (const item of cases) {
      const record = await registry.getCertificate(item.id);
      if (!record.status || record.documentHash !== sha256(item.bytes))
        throw new Error(
          `${item.id} does not match the current registry. Use npm start to prepare the matching demo assets.`,
        );
      item.status = ["None", "Active", "Revoked", "Superseded"][
        Number(record.status)
      ];
    }
  } finally {
    provider.destroy();
  }
}
const manifest = [];
for (const item of cases) {
  await copyFile(new URL(`${item.id}.pdf`, source), new URL(item.file, output));
  manifest.push({
    file: item.file,
    lookupId: item.id,
    expectedIntegrity: "Exact PDF match",
    lifecycle: item.status,
    sha256: sha256(item.bytes),
  });
  if (item.edited) {
    // Edit a COPY of the exact original, retaining its certificate ID and QR.
    // Never modify the registered original or register this tampered copy.
    const document = await PDFDocument.load(item.bytes);
    const page = document.getPage(0);
    const font = await document.embedFont(StandardFonts.Helvetica);
    page.drawRectangle({
      x: 50,
      y: 336,
      width: 735,
      height: 35,
      color: rgb(1, 1, 1),
    });
    page.drawText(item.change, {
      x: 55,
      y: 350,
      font,
      size: 13,
      color: rgb(0.7, 0.13, 0.1),
    });
    page.drawText(
      "INTENTIONALLY EDITED FOR HASH-MISMATCH TESTING - NOT A REAL CREDENTIAL",
      { x: 55, y: 38, font, size: 9, color: rgb(0.7, 0.13, 0.1) },
    );
    const bytes = new Uint8Array(await document.save());
    if (sha256(bytes) === sha256(item.bytes))
      throw new Error("Edited copy unexpectedly has the original fingerprint");
    await writeFile(new URL(item.edited, output), bytes);
    manifest.push({
      file: item.edited,
      lookupId: item.id,
      expectedIntegrity: "No exact match",
      lifecycle: item.status,
      sha256: sha256(bytes),
    });
  }
}
let guide =
  "# Certificate test PDFs\n\nThese are labelled local demonstration documents, not real internship credentials. The originals are byte-for-byte copies of the PDFs prepared by this project. Edited copies retain the original ID and QR, but change visible text and the SHA-256 fingerprint. No altered copy was registered.\n\n1. Run npm.cmd start from the project root.\n2. Open http://127.0.0.1:5173 and choose Verify certificate.\n3. Enter the lookup ID below, then upload the corresponding PDF.\n4. Integrity and lifecycle are separate: a revoked original can still be an exact PDF match.\n\n| PDF | Lookup ID | Expected integrity | Lifecycle |\n| --- | --- | --- | --- |\n";
for (const item of manifest)
  guide += `| ${item.file} | ${item.lookupId} | ${item.expectedIntegrity} | ${item.lifecycle} |\n`;
guide +=
  "\n" +
  (online
    ? "The original fingerprints were checked against the running local registry when this pack was created."
    : "The local node was offline when this pack was created. The files match the project's prepared demo assets; live registration must be checked after startup.") +
  "\n\nA fresh blockchain restart regenerates demo originals. npm start automatically refreshes this folder and ZIP. If you have an old extracted ZIP or previously downloaded PDFs, use the newly refreshed copies. To refresh manually while the app runs, use npm.cmd run test:pdfs. Keep the originals unchanged.\n";
await writeFile(new URL("START_HERE.md", output), guide);
await writeFile(
  new URL("expected-results.json", output),
  JSON.stringify({ liveRegistryChecked: online, cases: manifest }, null, 2) +
    "\n",
);
if (process.platform === "win32") {
  execFileSync(
    "powershell.exe",
    [
      "-NoProfile",
      "-NonInteractive",
      "-Command",
      "Compress-Archive -LiteralPath $env:ICV_TEST_PACK_PATH -DestinationPath $env:ICV_TEST_ZIP_PATH -Force",
    ],
    {
      windowsHide: true,
      env: {
        ...process.env,
        ICV_TEST_PACK_PATH: fileURLToPath(output),
        ICV_TEST_ZIP_PATH: fileURLToPath(archive),
      },
      stdio: "inherit",
    },
  );
}
console.log(
  "Test PDFs ready: output/pdf/certificate-test-pack (6 PDFs, including 2 visibly edited copies).",
);
console.log(
  online
    ? "Original fingerprints verified against the running registry."
    : "Node offline; originals copied from prepared demo assets. Startup will refresh the pack.",
);
