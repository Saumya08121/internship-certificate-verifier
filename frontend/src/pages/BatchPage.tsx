import { useState } from "react";
import { isAddress, ZeroAddress } from "ethers";
import {
  makeProofPackage,
  validateProofPackage,
  type ProofPackage,
} from "../../../shared/merkle.mjs";
import type { Connection } from "../blockchain";
import { requirePdf, sha256File } from "../pdf";
import {
  issuerApproved,
  readBatch,
  readableError,
  saveFile,
  verifyMembership,
} from "../registry";
import { useTransaction } from "../useTransaction";

export default function BatchPage({
  connection,
  account,
  approved,
  onChanged,
}: {
  connection: Connection;
  account?: string;
  approved: boolean;
  onChanged: () => void;
}) {
  const [batchId, setBatchId] = useState("");
  const [recipient, setRecipient] = useState("");
  const [rows, setRows] = useState<string[][]>([]);
  const [built, setBuilt] = useState<ProofPackage>();
  const [imported, setImported] = useState<ProofPackage>();
  const [selected, setSelected] = useState(0);
  const [pdf, setPdf] = useState<File>();
  const [error, setError] = useState("");
  const [result, setResult] = useState("");
  const [working, setWorking] = useState(false);
  const tx = useTransaction(connection, account, onChanged);
  async function prepare(files: FileList | null) {
    setError("");
    setBuilt(undefined);
    setRows([]);
    if (!files?.length) return;
    setWorking(true);
    try {
      if (files.length > 1000) throw new Error("Use 1–1000 PDFs per batch.");
      if (!isAddress(recipient) || recipient === ZeroAddress)
        throw new Error("Enter a nonzero recipient wallet first.");
      const next = [];
      for (const file of Array.from(files)) {
        await requirePdf(file);
        next.push([
          file.name.replace(/\.pdf$/i, ""),
          await sha256File(file),
          recipient,
        ]);
      }
      makeProofPackage(
        next,
        connection.config.chainId,
        connection.deployment.address,
        batchId,
      );
      setRows(next);
    } catch (cause) {
      setError(readableError(cause));
    } finally {
      setWorking(false);
    }
  }
  async function register() {
    setError("");
    try {
      if (!batchId.trim()) throw new Error("Assign a batch ID.");
      const pkg = makeProofPackage(
        rows,
        connection.config.chainId,
        connection.deployment.address,
        batchId.trim(),
      );
      const confirmed = await tx.send("registerBatch", [
        pkg.batchId,
        pkg.root,
        pkg.entries.length,
      ]);
      if (confirmed) setBuilt(pkg);
    } catch (cause) {
      setError(readableError(cause));
    }
  }
  async function importPackage(file?: File) {
    setImported(undefined);
    setResult("");
    setError("");
    setSelected(0);
    setPdf(undefined);
    if (!file) return;
    setWorking(true);
    try {
      if (file.size > 5 * 1024 * 1024)
        throw new Error("Proof package must be smaller than 5 MB.");
      setImported(
        validateProofPackage(
          JSON.parse(await file.text()),
          connection.config.chainId,
          connection.deployment.address,
        ),
      );
    } catch (cause) {
      setError(readableError(cause));
    } finally {
      setWorking(false);
    }
  }
  async function verify() {
    setResult("");
    setError("");
    setWorking(true);
    try {
      if (!imported || !pdf)
        throw new Error("Import a proof package and choose the matching PDF.");
      await requirePdf(pdf);
      const entry = imported.entries[selected];
      const hash = await sha256File(pdf);
      if (hash !== entry.documentHash)
        throw new Error(
          "No exact PDF match for the selected proof entry. Re-exporting or editing changes file bytes.",
        );
      const batch = await readBatch(connection, imported.batchId);
      if (!batch.count) throw new Error("No registered batch with this ID.");
      if (
        batch.root.toLowerCase() !== imported.root.toLowerCase() ||
        batch.count !== imported.entries.length
      )
        throw new Error(
          "The package root or item count does not match the registered batch.",
        );
      const valid = await verifyMembership(
        connection,
        imported.batchId,
        entry.id,
        hash,
        entry.recipient,
        entry.proof,
      );
      const active = await issuerApproved(connection, batch.issuer);
      setResult(
        valid
          ? `Verified batch membership · issuer ${batch.issuer} · ${active ? "approved" : "currently inactive"}. This does not provide individual certificate revocation or replacement status.`
          : "No matching batch membership. The file bytes, entry data or Merkle proof do not match the registered root.",
      );
    } catch (cause) {
      setError(readableError(cause));
    } finally {
      setWorking(false);
    }
  }
  return (
    <>
      <section className="page-heading">
        <span className="eyebrow">MERKLE MEMBERSHIP DEMONSTRATION</span>
        <h1>
          Many fingerprints.
          <br />
          <span>One registered root.</span>
        </h1>
        <p>
          Commit to a group of PDFs with one on-chain root, then verify an entry
          using its Merkle proof.
        </p>
      </section>
      <aside className="notice">
        This is a separate membership demonstration. IDs are scoped to the
        batch; it does not provide the direct registry's global duplicate
        prevention or individual lifecycle.
      </aside>
      <section className="panel">
        <h2>Build and register a batch</h2>
        <p className="help">
          PDF filenames become batch-scoped certificate IDs. This simple demo
          assigns the same recipient to all selected PDFs.
        </p>
        <div className="form-grid">
          <label>
            Batch ID
            <input
              value={batchId}
              maxLength={128}
              disabled={working || tx.busy}
              onChange={(e) => {
                setBatchId(e.target.value);
                setBuilt(undefined);
              }}
            />
          </label>
          <label>
            Recipient wallet for this batch
            <input
              value={recipient}
              disabled={working || tx.busy}
              onChange={(e) => {
                setRecipient(e.target.value.trim());
                setRows([]);
                setBuilt(undefined);
              }}
            />
          </label>
        </div>
        <label className="file-drop">
          Choose final PDFs
          <input
            type="file"
            multiple
            accept="application/pdf,.pdf"
            disabled={working || tx.busy}
            onChange={(e) => void prepare(e.target.files)}
          />
        </label>
        {rows.length > 0 && <p>{rows.length} PDFs hashed locally and ready.</p>}
        <button
          className="primary"
          disabled={!account || !approved || !rows.length || working || tx.busy}
          onClick={() => void register()}
        >
          Register batch root
        </button>
        {tx.status && (
          <p className="transaction" role="status">
            {tx.status}
          </p>
        )}
        {tx.error && (
          <p className="error" role="alert">
            {tx.error}
          </p>
        )}
        {built && (
          <>
            <p className="mono hash">Registered root: {built.root}</p>
            <button
              className="secondary"
              onClick={() =>
                saveFile(
                  `${built.batchId}-proofs.json`,
                  JSON.stringify(built, null, 2),
                  "application/json",
                )
              }
            >
              Download proof package
            </button>
          </>
        )}
      </section>
      <section className="panel">
        <h2>Verify a batch entry · no wallet needed</h2>
        <label>
          Proof package JSON
          <input
            type="file"
            accept="application/json,.json"
            disabled={working}
            onChange={(e) => void importPackage(e.target.files?.[0])}
          />
        </label>
        {imported && (
          <>
            <p>
              Batch: {imported.batchId} · {imported.entries.length} entries
            </p>
            <label>
              Certificate entry
              <select
                value={selected}
                disabled={working}
                onChange={(e) => {
                  setSelected(Number(e.target.value));
                  setResult("");
                }}
              >
                {imported.entries.map((entry, index) => (
                  <option key={entry.id} value={index}>
                    {entry.id}
                  </option>
                ))}
              </select>
            </label>
          </>
        )}
        <label>
          PDF to check
          <input
            type="file"
            accept="application/pdf,.pdf"
            disabled={working}
            onChange={(e) => {
              setPdf(e.target.files?.[0]);
              setResult("");
            }}
          />
        </label>
        <button
          className="primary"
          disabled={!imported || !pdf || working}
          onClick={() => void verify()}
        >
          {working ? "Working…" : "Verify batch membership"}
        </button>
        {result && (
          <p role="status" className="notice">
            {result}
          </p>
        )}
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
      </section>
      <p className="help">
        SHA-256 fingerprints the PDF. StandardMerkleTree uses Keccak-256 over
        typed, double-hashed entries to build the tree. The verifier reads the
        root from the trusted on-chain registry; importing a package cannot
        change the application's network or contract.
      </p>
    </>
  );
}
