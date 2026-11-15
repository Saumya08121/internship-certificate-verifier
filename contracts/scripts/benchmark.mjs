import { mkdir, writeFile } from "node:fs/promises";
import { sha256 } from "ethers";
import { StandardMerkleTree } from "@openzeppelin/merkle-tree";
import { connectLocal, deployRegistry, readJson } from "./local.mjs";
import { demonstrationPdf } from "./pdf-fixtures.mjs";

let provider;
try {
  const connection = await connectLocal();
  provider = connection.provider;
  const issuer = await provider.getSigner(1);
  const issuerAddress = await issuer.getAddress();
  const recipient = await (await provider.getSigner(2)).getAddress();
  const artifact = await readJson(
    "contracts/artifacts/contracts/CertificateRegistry.sol/CertificateRegistry.json",
  );
  const compiler = await readJson("contracts/compiler-settings.json");
  const latest = await provider.getBlock("latest");
  const rows = [];
  for (const size of [1, 10, 100]) {
    // Hash actual final PDF bytes. Reuse the exact same inputs for all 3 methods.
    const inputs = [];
    for (let i = 0; i < size; i++) {
      const id = `BENCH-${String(i).padStart(4, "0")}`;
      inputs.push({
        id,
        documentHash: sha256(
          await demonstrationPdf(
            id,
            "Controlled benchmark input, not a genuine credential",
          ),
        ),
        recipient,
      });
    }
    const tree = StandardMerkleTree.of(
      inputs.map((input) => [input.id, input.documentHash, input.recipient]),
      ["string", "bytes32", "address"],
    );
    for (const method of ["Individual", "Bulk", "Merkle"]) {
      const { contract, receipt } = await deployRegistry(provider);
      const approval = await (
        await contract.approveIssuer(issuerAddress)
      ).wait();
      const issued = contract.connect(issuer);
      const result = {
        size,
        method,
        success: false,
        transactions: 0,
        totalGas: null,
        gasPerCertificate: null,
        savingsPercent: null,
        proofBytes:
          method === "Merkle"
            ? Math.max(...inputs.map((_, i) => tree.getProof(i).length * 32))
            : 0,
        deploymentGas: Number(receipt.gasUsed),
        approvalGas: Number(approval.gasUsed),
        transactionHashes: [],
      };
      let gas = 0;
      try {
        const collect = async (transaction) => {
          const tx = await transaction;
          result.transactionHashes.push(tx.hash);
          result.transactions++;
          const r = await tx.wait();
          if (!r || r.status !== 1) throw new Error("Transaction failed");
          gas += Number(r.gasUsed);
        };
        if (method === "Individual")
          for (const input of inputs)
            await collect(
              issued.issueCertificate(
                input.id,
                input.documentHash,
                input.recipient,
              ),
            );
        if (method === "Bulk")
          await collect(issued.issueCertificatesBulk(inputs));
        if (method === "Merkle")
          await collect(issued.registerBatch("BENCH-BATCH", tree.root, size));
        result.success = true;
        result.totalGas = gas;
        result.gasPerCertificate = gas / size;
      } catch (error) {
        result.error = error.shortMessage ?? error.message;
        result.partialGas = gas;
      }
      rows.push(result);
      console.log(
        `${size} / ${method}: ${result.success ? `${result.totalGas} gas, ${result.transactions} transaction(s)` : `FAILED: ${result.error}`}`,
      );
    }
    const baseline = rows.find(
      (row) => row.size === size && row.method === "Individual",
    );
    for (const row of rows.filter((row) => row.size === size))
      if (row.success && baseline.success)
        row.savingsPercent = (1 - row.totalGas / baseline.totalGas) * 100;
  }
  const report = {
    schemaVersion: 1,
    buildFingerprint: sha256(artifact.bytecode),
    generatedAt: new Date().toISOString(),
    chainId: connection.config.chainId,
    compiler,
    hardfork: "cancun",
    blockGasLimit: Number(latest.gasLimit),
    notes: [
      "Fresh contract and issuer approval per scenario",
      "Final PDFs are actual generated and clearly labelled benchmark inputs",
      "Deployment and approval excluded from issuance totals",
      "Merkle commits reduced state, not equivalent lifecycle records",
      "Proof bytes count sibling hashes only; RPC reads have no user-paid transaction",
    ],
    rows,
  };
  const output = new URL("../../frontend/public/benchmarks/", import.meta.url);
  await mkdir(output, { recursive: true });
  await writeFile(
    new URL("results.json", output),
    JSON.stringify(report, null, 2) + "\n",
  );
  const columns = [
    "size",
    "method",
    "success",
    "transactions",
    "totalGas",
    "gasPerCertificate",
    "savingsPercent",
    "proofBytes",
    "deploymentGas",
    "approvalGas",
    "error",
  ];
  const escape = (value) => `"${String(value ?? "").replaceAll('"', '""')}"`;
  await writeFile(
    new URL("results.csv", output),
    [
      columns.join(","),
      ...rows.map((row) =>
        columns.map((column) => escape(row[column])).join(","),
      ),
    ].join("\n") + "\n",
  );
  if (rows.some((row) => !row.success)) process.exitCode = 1;
  console.log(
    "Exported actual measurements to frontend/public/benchmarks/results.json and results.csv",
  );
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  provider?.destroy();
}
