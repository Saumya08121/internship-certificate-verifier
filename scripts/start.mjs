import { sha256 } from "ethers";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import net from "node:net";

const root = fileURLToPath(new URL("../", import.meta.url));
const cli = fileURLToPath(
  new URL("../node_modules/hardhat/dist/src/cli.js", import.meta.url),
);
const children = [];
const json = async (url) =>
  JSON.parse((await readFile(url, "utf8")).replace(/^\uFEFF/, ""));
const config = await json(
  new URL("../frontend/public/network.local.json", import.meta.url),
);
function launch(file, args, cwd = root, quiet = false) {
  const child = spawn(process.execPath, [file, ...args], {
    cwd,
    stdio: quiet ? ["ignore", "pipe", "pipe"] : "inherit",
    windowsHide: true,
  });
  children.push(child);
  if (quiet) child.stderr.on("data", (data) => process.stderr.write(data));
  return child;
}
function run(file, args, cwd = root) {
  return new Promise((resolve, reject) => {
    const child = launch(file, args, cwd);
    child.once("error", reject);
    child.once("exit", (code) =>
      code === 0
        ? resolve()
        : reject(new Error(`Command failed (${code}): ${file}`)),
    );
  });
}
async function rpc(method, params = []) {
  const response = await fetch(config.rpcUrl, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    signal: AbortSignal.timeout(2000),
  });
  const data = await response.json();
  if (data.error) throw new Error(data.error.message);
  return data.result;
}
function portOpen(port) {
  return new Promise((resolve) => {
    const socket = net.connect({ host: "127.0.0.1", port });
    socket.once("connect", () => {
      socket.destroy();
      resolve(true);
    });
    socket.once("error", () => resolve(false));
  });
}
function shutdown() {
  for (const child of children) if (child.exitCode === null) child.kill();
}
process.on("SIGINT", () => {
  shutdown();
  process.exit(0);
});
process.on("SIGTERM", () => {
  shutdown();
  process.exit(0);
});
try {
  if (!existsSync(cli))
    throw new Error(
      "Dependencies are missing. Stop project servers, then run npm.cmd ci once.",
    );
  if (await portOpen(5173))
    throw new Error(
      "Port 5173 is already serving an app. Use the existing page, or stop that frontend before npm start.",
    );
  await run(
    cli,
    ["compile"],
    fileURLToPath(new URL("../contracts/", import.meta.url)),
  );
  if (!(await portOpen(8545))) {
    let startupLogs = "";
    const child = launch(
      cli,
      ["node", "--network", "local", "--hostname", "127.0.0.1"],
      fileURLToPath(new URL("../contracts/", import.meta.url)),
      true,
    );
    child.stdout.on("data", (data) => {
      if (startupLogs.length < 15000) startupLogs += data.toString();
    }); // Keep continuous RPC logs and public test keys out of the main app console.
    let ready = false;
    for (let attempt = 0; attempt < 60; attempt++) {
      try {
        if ((await rpc("eth_chainId")) === "0x7a69") {
          ready = true;
          break;
        }
      } catch {}
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
    if (!ready) throw new Error("Local blockchain did not start.");
    console.log("Local Hardhat node ready on 127.0.0.1:8545.");
    console.log(
      "Public development-only accounts for MetaMask import (never use for real assets):",
    );
    console.log(
      startupLogs
        .split(/\r?\n/)
        .filter(
          (line) =>
            line.startsWith("Account #") || line.startsWith("Private Key:"),
        )
        .slice(0, 6)
        .join("\n"),
    );
  }
  if (BigInt(await rpc("eth_chainId")) !== BigInt(config.chainId))
    throw new Error("Port 8545 is serving the wrong blockchain.");
  const artifact = await json(
    new URL(
      "../contracts/artifacts/contracts/CertificateRegistry.sol/CertificateRegistry.json",
      import.meta.url,
    ),
  );
  const buildFingerprint = sha256(artifact.bytecode);
  let valid = false;
  try {
    const deployment = await json(
      new URL("../frontend/public/deployment.local.json", import.meta.url),
    );
    const block = await rpc("eth_getBlockByNumber", [
      `0x${deployment.deploymentBlock.toString(16)}`,
      false,
    ]);
    valid =
      deployment.buildFingerprint === buildFingerprint &&
      deployment.chainId === config.chainId &&
      block?.hash === deployment.deploymentBlockHash &&
      (await rpc("eth_getCode", [deployment.address, "latest"])) !== "0x" &&
      deployment.abi.some((item) => item.name === "getCertificate");
  } catch {}
  if (!valid)
    await run(
      fileURLToPath(
        new URL("../contracts/scripts/deploy.mjs", import.meta.url),
      ),
      [],
    );
  // Demo setup is idempotent and preserves already-registered PDF bytes.
  await run(
    fileURLToPath(new URL("../contracts/scripts/demo.mjs", import.meta.url)),
    [],
  );
  try {
    await run(
      fileURLToPath(new URL("./make-test-pdfs.mjs", import.meta.url)),
      [],
    );
  } catch {
    console.warn(
      "The optional test PDF pack could not refresh. Close any open files in output/pdf/certificate-test-pack, then run npm run test:pdfs. The app will still start.",
    );
  }
  let benchmarksCurrent = false;
  try {
    const report = await json(
      new URL("../frontend/public/benchmarks/results.json", import.meta.url),
    );
    benchmarksCurrent = report.buildFingerprint === buildFingerprint;
  } catch {}
  if (!benchmarksCurrent) {
    console.log(
      "Measuring gas for this contract build. First startup takes longer; these results are reused afterwards.",
    );
    await run(
      fileURLToPath(
        new URL("../contracts/scripts/benchmark.mjs", import.meta.url),
      ),
      [],
    );
  }
  const vite = launch(
    fileURLToPath(new URL("../node_modules/vite/bin/vite.js", import.meta.url)),
    [],
    fileURLToPath(new URL("../frontend/", import.meta.url)),
  );
  console.log(
    "Leave this terminal running. Ctrl+C stops servers started here. No dependency reinstall is needed.",
  );
  vite.once("exit", (code) => {
    shutdown();
    process.exit(code ?? 0);
  });
} catch (error) {
  console.error(error.message);
  shutdown();
  process.exitCode = 1;
}
