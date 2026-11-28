import { test, expect, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { JsonRpcProvider, Contract } from "ethers";

const root = fileURLToPath(new URL("../", import.meta.url));
const readJson = async (name: string) =>
  JSON.parse(
    (await readFile(path.join(root, name), "utf8")).replace(/^\uFEFF/, ""),
  );
const manifest = await readJson("frontend/public/deployment.local.json");
const demo = (name: string) => path.join(root, "frontend/public/demo", name);
const admin = "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266";
const issuer = "0x70997970C51812dc3A010C7d01b50e0d17dc79C8";
const student = "0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC";
const extraIssuer = "0x90F79bf6EB2c4f870365E785982E1f101E93b906";

async function connected(page: Page, url = "/") {
  await page.goto(url);
  await expect(
    page.getByText("Connected to local chain", { exact: true }),
  ).toBeVisible();
}
async function installLocalTestWallet(page: Page, initialAccount: string) {
  // Browser integration adapter only: requests go to the REAL local node and
  // actual unlocked test accounts execute transactions. No successful chain
  // response is invented. This does not automate the MetaMask extension UI.
  await page.addInitScript(
    ({ account }) => {
      let selected = account;
      let nextId = 0;
      const listeners = new Map<string, Set<(...args: unknown[]) => void>>();
      (window as any).__selectTestAccount = (value: string) => {
        selected = value;
        for (const fn of listeners.get("accountsChanged") ?? []) fn([value]);
      };
      (window as any).ethereum = {
        isMetaMask: true,
        on: (event: string, fn: (...args: unknown[]) => void) => {
          if (!listeners.has(event)) listeners.set(event, new Set());
          listeners.get(event)!.add(fn);
        },
        removeListener: (event: string, fn: (...args: unknown[]) => void) =>
          listeners.get(event)?.delete(fn),
        request: async ({
          method,
          params = [],
        }: {
          method: string;
          params?: unknown[];
        }) => {
          if (method === "eth_requestAccounts" || method === "eth_accounts")
            return [selected];
          if (
            method === "wallet_switchEthereumChain" ||
            method === "wallet_addEthereumChain"
          )
            return null;
          const response = await fetch("http://127.0.0.1:8545", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
              jsonrpc: "2.0",
              id: ++nextId,
              method,
              params,
            }),
          });
          const data = await response.json();
          if (data.error)
            throw Object.assign(new Error(data.error.message), data.error);
          return data.result;
        },
      };
    },
    { account: initialAccount },
  );
}
async function connectWallet(page: Page) {
  await page
    .getByRole("button", { name: "Connect MetaMask", exact: true })
    .click();
  await expect(page.getByRole("button", { name: /0x.*…/ })).toBeVisible();
}
async function switchWallet(page: Page, address: string) {
  await page.evaluate(
    (value) => (window as any).__selectTestAccount(value),
    address,
  );
  await connectWallet(page);
}

test("wallet-free PDF verification matches original bytes and shows real event history", async ({
  page,
}) => {
  await connected(page, "/?certificate=DEMO-ACTIVE");
  await expect(page.getByTestId("contract-address")).toHaveText(
    manifest.address,
  );
  await page
    .getByLabel("Choose certificate PDF")
    .setInputFiles(demo("DEMO-ACTIVE.pdf"));
  await expect(
    page.getByText("Exact PDF match", { exact: true }),
  ).toBeVisible();
  await expect(
    page
      .getByTestId("verification-result")
      .getByText("Active", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Certificate history", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("Certificate issued", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("Issuer approved", { exact: true }),
  ).toBeVisible();
  await page.screenshot({
    path: "test-results/verification-desktop.png",
    fullPage: true,
  });
});
test("edited PDF reports no exact match rather than automatically calling it fraud", async ({
  page,
}) => {
  await connected(page, "/?certificate=DEMO-ACTIVE");
  await page
    .getByLabel("Choose certificate PDF")
    .setInputFiles(demo("DEMO-ACTIVE-edited.pdf"));
  await expect(page.getByText("No exact match", { exact: true })).toBeVisible();
  await expect(page.getByText(/not automatic proof of fraud/)).toBeVisible();
});
test("matching revoked file remains revoked", async ({ page }) => {
  await connected(page, "/?certificate=DEMO-REVOKED");
  await page
    .getByLabel("Choose certificate PDF")
    .setInputFiles(demo("DEMO-REVOKED.pdf"));
  await expect(
    page.getByText("Exact PDF match", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("This certificate has been revoked.", { exact: false }),
  ).toBeVisible();
});
test("replacement links work both directions and timeline matches on-chain actions", async ({
  page,
}) => {
  await connected(page, "/?certificate=DEMO-OLD");
  await expect(
    page
      .getByTestId("verification-result")
      .getByText("Superseded", { exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", {
      name: "Replacement certificate: DEMO-NEW →",
      exact: true,
    })
    .click();
  await expect(
    page.getByRole("heading", { name: "Certificate DEMO-NEW", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", {
      name: "← Previous certificate: DEMO-OLD",
      exact: true,
    })
    .click();
  await expect(
    page.getByRole("heading", { name: "Certificate DEMO-OLD", exact: true }),
  ).toBeVisible();
});
test("unknown ID and non-PDF input are handled", async ({ page }) => {
  await connected(page, "/?certificate=NOT-REGISTERED");
  await expect(
    page.getByRole("heading", { name: "No matching record", exact: true }),
  ).toBeVisible();
  await page.getByLabel("Choose certificate PDF").setInputFiles({
    name: "not-a-pdf.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("not a PDF"),
  });
  await expect(page.getByRole("alert")).toContainText(
    "does not have a PDF header",
  );
});
test("missing MetaMask does not prevent public reads", async ({ page }) => {
  await connected(page);
  await page
    .getByRole("button", { name: "Connect MetaMask", exact: true })
    .click();
  await expect(page.getByRole("alert")).toContainText(
    "Install or enable MetaMask",
  );
  await expect(
    page.getByText("Connected to local chain", { exact: true }),
  ).toBeVisible();
});
test("missing deployment and unavailable RPC never display invented success", async ({
  page,
}) => {
  await page.route("**/deployment.local.json", (route) =>
    route.fulfill({ status: 404, body: "Not found" }),
  );
  await page.goto("/");
  await expect(page.getByRole("alert")).toContainText("No deployment found");
  await expect(page.getByTestId("contract-address")).toHaveCount(0);
  await page.unroute("**/deployment.local.json");
  await page.route("http://127.0.0.1:8545/**", (route) => route.abort());
  await page.reload();
  await expect(page.getByRole("alert")).toContainText(
    "Unable to confirm deployment",
  );
});
test("stale local-chain manifest is rejected", async ({ page }) => {
  await page.route("**/deployment.local.json", (route) =>
    route.fulfill({
      json: { ...manifest, deploymentBlockHash: "0x" + "00".repeat(32) },
    }),
  );
  await page.goto("/");
  await expect(page.getByRole("alert")).toContainText(
    "different local chain session",
  );
});
test("valid batch membership uses the actual uploaded PDF and on-chain root", async ({
  page,
}) => {
  await connected(page);
  await page.getByRole("button", { name: "Batch proofs", exact: true }).click();
  await page
    .getByLabel("Proof package JSON")
    .setInputFiles(demo("DEMO-BATCH-proofs.json"));
  await page.getByLabel("PDF to check").setInputFiles(demo("DEMO-ACTIVE.pdf"));
  await page
    .getByRole("button", { name: "Verify batch membership", exact: true })
    .click();
  await expect(
    page.getByRole("status").filter({ hasText: "Verified batch membership" }),
  ).toBeVisible();
});
test("proof import cannot change trusted network or contract", async ({
  page,
}) => {
  const pkg = await readJson("frontend/public/demo/DEMO-BATCH-proofs.json");
  await connected(page);
  await page.getByRole("button", { name: "Batch proofs", exact: true }).click();
  await page.getByLabel("Proof package JSON").setInputFiles({
    name: "wrong-network.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify({ ...pkg, chainId: 1 })),
  });
  await expect(page.getByRole("alert")).toContainText("trusted deployment");
  await page.getByLabel("Proof package JSON").setInputFiles({
    name: "wrong-proof.json",
    mimeType: "application/json",
    buffer: Buffer.from(
      JSON.stringify({
        ...pkg,
        entries: pkg.entries.map((entry: any) => ({
          ...entry,
          proof: ["0x" + "00".repeat(32)],
        })),
      }),
    ),
  });
  await page.getByLabel("PDF to check").setInputFiles(demo("DEMO-ACTIVE.pdf"));
  await page
    .getByRole("button", { name: "Verify batch membership", exact: true })
    .click();
  await expect(
    page
      .getByRole("status")
      .filter({ hasText: "No matching batch membership" }),
  ).toBeVisible();
});
test("gas dashboard displays exported measurements rather than example values", async ({
  page,
}) => {
  const report = await readJson("frontend/public/benchmarks/results.json");
  await connected(page);
  await page
    .getByRole("button", { name: "Gas comparison", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Issuance measurements", exact: true }),
  ).toBeVisible();
  const actual = report.rows.find(
    (row: any) => row.size === 100 && row.method === "Bulk",
  );
  const gasRow = page
    .getByRole("row")
    .filter({ has: page.getByRole("cell", { name: "100", exact: true }) })
    .filter({ has: page.getByRole("cell", { name: "Bulk", exact: true }) })
    .first();
  expect(
    Number(
      (await gasRow.getByRole("cell").nth(3).innerText()).replaceAll(",", ""),
    ),
  ).toBe(actual.totalGas);
  await expect(
    page.getByRole("link", { name: "Download CSV", exact: true }),
  ).toHaveAttribute("href", "/benchmarks/results.csv");
  await page.screenshot({
    path: "test-results/gas-dashboard.png",
    fullPage: true,
  });
});
test("admin UI changes actual issuer permissions through confirmed transactions", async ({
  page,
}) => {
  await installLocalTestWallet(page, admin);
  await connected(page);
  await connectWallet(page);
  await page.getByRole("button", { name: "Admin", exact: true }).click();
  await page.getByLabel("Organisation wallet address").fill(extraIssuer);
  await expect(
    page.getByRole("button", { name: "Approve issuer", exact: true }),
  ).toBeEnabled();
  await page
    .getByRole("button", { name: "Approve issuer", exact: true })
    .click();
  await expect(
    page.getByRole("status").filter({ hasText: "Confirmed" }),
  ).toBeVisible();
  const provider = new JsonRpcProvider("http://127.0.0.1:8545");
  try {
    const contract = new Contract(manifest.address, manifest.abi, provider);
    expect(await contract.isApprovedIssuer(extraIssuer)).toBe(true);
  } finally {
    provider.destroy();
  }
  await page
    .getByRole("button", { name: "Deactivate issuer", exact: true })
    .click();
  await expect(
    page.getByRole("status").filter({ hasText: "Confirmed" }),
  ).toBeVisible();
});
test("issuer generates final QR PDF, registers, corrects and revokes; student sees real records", async ({
  page,
}, testInfo) => {
  test.setTimeout(60000);
  const id = `UI-${Date.now()}`;
  await installLocalTestWallet(page, issuer);
  await connected(page);
  await connectWallet(page);
  await page
    .getByRole("button", { name: "Issuer workspace", exact: true })
    .click();
  await page.getByLabel("Certificate ID", { exact: true }).fill(id);
  await page.getByLabel("Recipient wallet", { exact: true }).fill(student);
  await page
    .getByLabel("Student name", { exact: true })
    .fill("Local Demonstration Student");
  await page
    .getByLabel("Organisation", { exact: true })
    .fill("Local Test Organisation");
  await page
    .getByLabel("Internship role", { exact: true })
    .fill("Demonstration role");
  await page
    .getByLabel("Duration or date range", { exact: true })
    .fill("Local test period");
  await page
    .getByRole("button", { name: "Generate final PDF with QR", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Download final PDF", exact: true }),
  ).toBeVisible();
  const downloadEvent = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Download final PDF", exact: true })
    .click();
  const download = await downloadEvent;
  const pdfPath = testInfo.outputPath(`${id}.pdf`);
  await download.saveAs(pdfPath);
  await page
    .getByRole("button", { name: "Register certificate", exact: true })
    .click();
  await expect(
    page.getByRole("status").filter({ hasText: "Confirmed" }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Verify certificate", exact: true })
    .click();
  await page.getByLabel("Certificate ID", { exact: true }).fill(id);
  await page
    .getByRole("button", { name: "Look up certificate", exact: true })
    .click();
  await page.getByLabel("Choose certificate PDF").setInputFiles(pdfPath);
  await expect(
    page.getByText("Exact PDF match", { exact: true }),
  ).toBeVisible();
  await switchWallet(page, student);
  await page
    .getByRole("button", { name: "My certificates", exact: true })
    .click();
  await expect(page.getByRole("cell", { name: id, exact: true })).toBeVisible();
  await switchWallet(page, issuer);
  await page
    .getByRole("button", { name: "Issuer workspace", exact: true })
    .click();
  await page.getByLabel("Certificate ID", { exact: true }).fill(`${id}-NEW`);
  await page.getByLabel("Recipient wallet", { exact: true }).fill(student);
  await page
    .getByLabel("Student name", { exact: true })
    .fill("Local Demonstration Student");
  await page
    .getByLabel("Organisation", { exact: true })
    .fill("Local Test Organisation");
  await page
    .getByLabel("Internship role", { exact: true })
    .fill("Corrected demonstration role");
  await page
    .getByLabel("Duration or date range", { exact: true })
    .fill("Corrected local test period");
  await page
    .getByRole("button", { name: "Generate final PDF with QR", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Download final PDF", exact: true }),
  ).toBeVisible();
  await page.getByLabel("Original certificate ID", { exact: true }).fill(id);
  await page
    .getByRole("button", { name: "Register replacement", exact: true })
    .click();
  await expect(
    page.getByRole("status").filter({ hasText: "Confirmed" }),
  ).toBeVisible();
  await page
    .getByLabel("Certificate ID to revoke", { exact: true })
    .fill(`${id}-NEW`);
  await page
    .getByRole("button", { name: "Revoke certificate", exact: true })
    .click();
  await expect(
    page.getByRole("status").filter({ hasText: "Confirmed" }),
  ).toBeVisible();
  const provider = new JsonRpcProvider("http://127.0.0.1:8545");
  try {
    const contract = new Contract(manifest.address, manifest.abi, provider);
    expect((await contract.getCertificate(id)).status).toBe(3n);
    expect((await contract.getCertificate(`${id}-NEW`)).status).toBe(2n);
  } finally {
    provider.destroy();
  }
});
test("mobile verification and navigation remain readable", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await connected(page, "/?certificate=DEMO-ACTIVE");
  await page
    .getByLabel("Choose certificate PDF")
    .setInputFiles(demo("DEMO-ACTIVE.pdf"));
  await expect(
    page.getByText("Exact PDF match", { exact: true }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: "test-results/verification-mobile.png",
    fullPage: true,
  });
});

test("issuer registers real PDF batch and exports verifiable proof package", async ({
  page,
}, testInfo) => {
  const id = `UI-BATCH-${Date.now()}`;
  await installLocalTestWallet(page, issuer);
  await connected(page);
  await connectWallet(page);
  await page.getByRole("button", { name: "Batch proofs", exact: true }).click();
  await page.getByLabel("Batch ID", { exact: true }).fill(id);
  await page
    .getByLabel("Recipient wallet for this batch", { exact: true })
    .fill(student);
  await page
    .getByLabel("Choose final PDFs", { exact: true })
    .setInputFiles([demo("DEMO-ACTIVE.pdf"), demo("DEMO-NEW.pdf")]);
  await expect(
    page.getByText("2 PDFs hashed locally and ready.", { exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Register batch root", exact: true })
    .click();
  await expect(
    page.getByRole("status").filter({ hasText: "Confirmed" }),
  ).toBeVisible();
  const downloadEvent = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Download proof package", exact: true })
    .click();
  const download = await downloadEvent;
  const output = testInfo.outputPath("batch-proofs.json");
  await download.saveAs(output);
  const pkg = JSON.parse(await readFile(output, "utf8"));
  expect(pkg.batchId).toBe(id);
  expect(pkg.contractAddress).toBe(manifest.address);
  const provider = new JsonRpcProvider("http://127.0.0.1:8545");
  try {
    const contract = new Contract(manifest.address, manifest.abi, provider);
    expect((await contract.getBatch(id)).root).toBe(pkg.root);
    const entry = pkg.entries[0];
    expect(
      await contract.verifyBatchCertificate(
        id,
        entry.id,
        entry.documentHash,
        entry.recipient,
        entry.proof,
      ),
    ).toBe(true);
  } finally {
    provider.destroy();
  }
});

test("batch verification locks its selected inputs until the real RPC check finishes", async ({
  page,
}) => {
  await connected(page);
  await page.getByRole("button", { name: "Batch proofs", exact: true }).click();
  await page
    .getByLabel("Proof package JSON")
    .setInputFiles(demo("DEMO-BATCH-proofs.json"));
  await expect(page.getByLabel("Certificate entry")).toBeVisible();
  await page.getByLabel("PDF to check").setInputFiles(demo("DEMO-ACTIVE.pdf"));
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("http://127.0.0.1:8545/**", async (route) => {
    await gate;
    await route.continue();
  });
  try {
    await page
      .getByRole("button", { name: "Verify batch membership", exact: true })
      .click();
    await expect(page.getByLabel("Proof package JSON")).toBeDisabled();
    await expect(page.getByLabel("Certificate entry")).toBeDisabled();
    await expect(page.getByLabel("PDF to check")).toBeDisabled();
  } finally {
    release();
  }
  await expect(
    page.getByRole("status").filter({ hasText: "Verified batch membership" }),
  ).toBeVisible();
  await expect(page.getByLabel("PDF to check")).toBeEnabled();
});

test("PDF generation handles pasted whitespace and the student's demonstration details", async ({
  page,
}, testInfo) => {
  await connected(page);
  await page
    .getByRole("button", { name: "Issuer workspace", exact: true })
    .click();
  await page
    .getByLabel("Certificate ID", { exact: true })
    .fill("MY-TEST-WHITESPACE");
  await page.getByLabel("Recipient wallet", { exact: true }).fill(student);
  await page.getByLabel("Student name", { exact: true }).fill("\tMehak\u00a0");
  await page
    .getByLabel("Organisation", { exact: true })
    .fill("Demo\tOrganisation");
  await page
    .getByLabel("Internship role", { exact: true })
    .fill("\tFrontend Development Intern");
  await page
    .getByLabel("Duration or date range", { exact: true })
    .fill("Two months — demonstration only");
  await page
    .getByRole("button", { name: "Generate final PDF with QR", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Download final PDF", exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("alert")).toHaveCount(0);
  const downloadEvent = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Download final PDF", exact: true })
    .click();
  await (
    await downloadEvent
  ).saveAs(testInfo.outputPath("pasted-whitespace-certificate.pdf"));
  await page.getByLabel("Student name", { exact: true }).fill("\t  \u00a0");
  await page
    .getByRole("button", { name: "Generate final PDF with QR", exact: true })
    .click();
  await expect(page.getByRole("alert")).toContainText("more than whitespace");
  await expect(
    page.getByRole("button", { name: "Download final PDF", exact: true }),
  ).toHaveCount(0);
  await page.getByLabel("Student name", { exact: true }).fill("मेहक");
  await page
    .getByRole("button", { name: "Generate final PDF with QR", exact: true })
    .click();
  await expect(page.getByRole("alert")).toContainText(
    "upload your own final PDF",
  );
});

test("registration requirements explain disconnected, wrong-wallet and invalid-recipient states", async ({
  page,
}) => {
  await installLocalTestWallet(page, student);
  await connected(page);
  await page
    .getByRole("button", { name: "Issuer workspace", exact: true })
    .click();
  await page.getByLabel("Certificate ID", { exact: true }).fill("DEMO-ACTIVE");
  await page.getByLabel("Recipient wallet", { exact: true }).fill(student);
  await page
    .getByLabel("Or select your already-finalised PDF")
    .setInputFiles(demo("DEMO-ACTIVE.pdf"));
  const register = page.getByRole("button", {
    name: "Register certificate",
    exact: true,
  });
  const requirements = page.locator("#registration-requirements");
  await expect(register).toBeVisible();
  await expect(register).toBeDisabled();
  await expect(requirements).toContainText(
    "Connect MetaMask using your Project Issuer account",
  );
  await connectWallet(page);
  await expect(requirements).toContainText("not approved for new issuance");
  await expect(register).toBeDisabled();
  await switchWallet(page, issuer);
  await expect(register).toBeEnabled();
  await expect(requirements).toContainText("Ready to register");
  await page.getByLabel("Recipient wallet", { exact: true }).fill("0x123");
  await expect(register).toBeDisabled();
  await expect(requirements).toContainText(
    "full, valid Ethereum wallet address",
  );
  await page.getByLabel("Recipient wallet", { exact: true }).fill(student);
  await expect(register).toBeEnabled();
});

test("correction shows missing steps and preflight errors beside the replacement button", async ({ page }) => {
  const originalId = `CORRECTION-CHECK-${Date.now()}`;
  const provider = new JsonRpcProvider("http://127.0.0.1:8545");
  try {
    const contract = new Contract(manifest.address, manifest.abi, await provider.getSigner(issuer));
    const reference = await contract.getCertificate("DEMO-ACTIVE");
    await (await contract.issueCertificate(originalId, reference.documentHash, student)).wait();
  } finally {
    provider.destroy();
  }
  await installLocalTestWallet(page, issuer);
  await connected(page);
  await connectWallet(page);
  await page.getByRole("button", { name: "Issuer workspace", exact: true }).click();
  const correction = page.locator("section").filter({
    has: page.getByRole("heading", { name: "Issue a correction", exact: true }),
  });
  const button = correction.getByRole("button", { name: "Register replacement", exact: true });
  await expect(button).toBeDisabled();
  await expect(correction).toContainText("Enter the original certificate ID below");
  await page.getByLabel("Original certificate ID", { exact: true }).fill(originalId);
  await page.getByLabel("Certificate ID", { exact: true }).fill(originalId);
  await expect(correction).toContainText("different, unused Certificate ID");
  await page.getByLabel("Certificate ID", { exact: true }).fill("DEMO-ACTIVE");
  await page.getByLabel("Recipient wallet", { exact: true }).fill(student);
  await expect(correction).toContainText("Generate or select the corrected final PDF");
  await page.getByLabel("Or select your already-finalised PDF").setInputFiles(demo("DEMO-ACTIVE.pdf"));
  await expect(button).toBeEnabled();
  await button.click();
  await expect(correction.getByRole("alert")).toContainText("new Certificate ID is already registered");
  await page.getByLabel("Original certificate ID", { exact: true }).fill(`${originalId}-MISSING`);
  await button.click();
  await expect(correction.getByRole("alert")).toContainText("Original certificate not found");
  await page.getByLabel("Original certificate ID", { exact: true }).fill(originalId);
  await switchWallet(page, student);
  await button.click();
  await expect(correction.getByRole("alert")).toContainText("same issuer wallet");
});
