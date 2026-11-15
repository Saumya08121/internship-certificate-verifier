import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";

const manifest = JSON.parse(
  await readFile(
    new URL("../frontend/public/deployment.local.json", import.meta.url),
    "utf8",
  ),
);

test("reads the actual deployed contract without a browser wallet", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.getByText("Connected to local chain", { exact: true }),
  ).toBeVisible();
  await expect(page.getByTestId("contract-address")).toHaveText(
    manifest.address,
  );
  await expect(
    page
      .getByRole("definition")
      .filter({ hasText: "Internship Certificate Verifier" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Refresh connection" }).click();
  await expect(
    page.getByText("Connected to local chain", { exact: true }),
  ).toBeVisible();
  await page.screenshot({
    path: "test-results/phase1-desktop.png",
    fullPage: true,
  });
});

test("explains missing MetaMask while preserving wallet-free reads", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.getByText("Connected to local chain", { exact: true }),
  ).toBeVisible();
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

test("explains a missing deployment instead of displaying a made-up address", async ({
  page,
}) => {
  // Deliberate fault injection tests the failure path; no fabricated chain response.
  await page.route("**/deployment.local.json", (route) =>
    route.fulfill({ status: 404, body: "Not found" }),
  );
  await page.goto("/");
  await expect(page.getByRole("alert")).toContainText("No deployment found");
  await expect(page.getByTestId("contract-address")).toHaveCount(0);
});

test("reports an unavailable RPC node", async ({ page }) => {
  await page.route("http://127.0.0.1:8545/**", (route) => route.abort());
  await page.goto("/");
  await expect(page.getByRole("alert")).toContainText(
    "Unable to confirm deployment",
  );
  await expect(page.getByTestId("contract-address")).toHaveCount(0);
});

test("mobile page remains readable without horizontal overflow", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(
    page.getByText("Connected to local chain", { exact: true }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: "test-results/phase1-mobile.png",
    fullPage: true,
  });
});
