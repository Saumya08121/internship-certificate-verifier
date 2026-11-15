import { useRef, useState, useEffect } from "react";
import type { Connection } from "../blockchain";
import {
  readCertificate,
  issuerApproved,
  history,
  readableError,
  STATUS,
  type Certificate,
  type HistoryItem,
} from "../registry";
import { requirePdf, sha256File } from "../pdf";

function Timeline({
  items,
  connection,
  onLookup,
}: {
  items: HistoryItem[];
  connection: Connection;
  onLookup: (id: string) => void;
}) {
  const explorer = (connection.config as { explorerUrl?: string }).explorerUrl;
  return (
    <ol className="timeline">
      {items.map((item) => (
        <li key={`${item.transactionHash}:${item.index}`}>
          <strong>
            {
              (
                {
                  CertificateIssued: "Certificate issued",
                  CertificateRevoked: "Certificate revoked",
                  CertificateReplaced: "Certificate replaced",
                  IssuerApproved: "Issuer approved",
                  IssuerDeactivated: "Issuer deactivated",
                } as Record<string, string>
              )[item.action]
            }
          </strong>
          <time>{new Date(item.timestamp * 1000).toLocaleString()}</time>
          <span className="mono">Issuer: {item.issuer}</span>
          <span className="mono">
            Block {item.blockNumber} · transaction {item.transactionIndex} · log{" "}
            {item.index}
          </span>
          {explorer ? (
            <a
              href={`${explorer}/tx/${item.transactionHash}`}
              target="_blank"
              rel="noreferrer"
            >
              {item.transactionHash}
            </a>
          ) : (
            <span className="mono">{item.transactionHash}</span>
          )}
          {item.relatedId && (
            <button
              className="text-button"
              onClick={() => onLookup(item.relatedId!)}
            >
              View related certificate: {item.relatedId} →
            </button>
          )}
        </li>
      ))}
    </ol>
  );
}

export default function VerifyPage({
  connection,
  revision,
}: {
  connection: Connection;
  revision: number;
}) {
  const [id, setId] = useState(
    () => new URLSearchParams(location.search).get("certificate") ?? "",
  );
  const [record, setRecord] = useState<Certificate>();
  const [approved, setApproved] = useState(false);
  const [file, setFile] = useState<File>();
  const [hash, setHash] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [events, setEvents] = useState<{
    certificates: HistoryItem[];
    issuers: HistoryItem[];
  }>();
  const fileVersion = useRef(0);
  const [lookup, setLookup] = useState({ id, version: 0 });
  useEffect(() => {
    if (!lookup.id) {
      setBusy(false);
      return;
    }
    let active = true;
    setBusy(true);
    setError("");
    setRecord(undefined);
    setEvents(undefined);
    (async () => {
      const r = await readCertificate(connection, lookup.id);
      if (!active) return;
      if (r.status) {
        const [a, h] = await Promise.all([
          issuerApproved(connection, r.issuer),
          history(connection, lookup.id, r.issuer),
        ]);
        if (active) {
          setRecord(r);
          setApproved(a);
          setEvents(h);
        }
      } else {
        setRecord(r);
      }
    })()
      .catch((cause) => {
        if (active) setError(readableError(cause));
      })
      .finally(() => {
        if (active) setBusy(false);
      });
    return () => {
      active = false;
    };
    // Lookups are explicit, so editing an ID never sends a query on every keystroke.
  }, [lookup, revision, connection]);
  async function selectFile(value?: File) {
    const version = ++fileVersion.current;
    setFile(undefined);
    setHash("");
    setError("");
    if (!value) return;
    try {
      await requirePdf(value);
      const h = await sha256File(value);
      if (version === fileVersion.current) {
        setFile(value);
        setHash(h);
      }
    } catch (cause) {
      if (version === fileVersion.current) setError(readableError(cause));
    }
  }
  const exact = Boolean(record?.status && hash && record.documentHash === hash);
  function related(next: string) {
    setId(next);
    setLookup((previous) => ({ id: next, version: previous.version + 1 }));
    const url = new URL(location.href);
    url.searchParams.set("certificate", next);
    historyApi(url);
  }
  return (
    <>
      <section className="page-heading">
        <span className="eyebrow">PUBLIC VERIFICATION · NO WALLET NEEDED</span>
        <h1>
          Check a certificate.
          <br />
          <span>Read its history.</span>
        </h1>
        <p>
          Compare the exact PDF fingerprint with the issuer's on-chain record
          and check its current status.
        </p>
      </section>
      <div className="two-columns">
        <section className="panel">
          <h2>Find the record</h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setLookup((previous) => ({
                id: id.trim(),
                version: previous.version + 1,
              }));
            }}
          >
            <label>
              Certificate ID
              <input
                required
                maxLength={128}
                value={id}
                onChange={(e) => {
                  setId(e.target.value);
                  setLookup((previous) => ({
                    id: "",
                    version: previous.version + 1,
                  }));
                  setRecord(undefined);
                  setEvents(undefined);
                }}
                placeholder="Enter the ID printed on the PDF"
              />
            </label>
            <button className="primary" disabled={busy}>
              {busy ? "Reading blockchain…" : "Look up certificate"}
            </button>
          </form>
          <p className="help">
            A QR code locates a record. Uploading the file below checks its
            integrity.
          </p>
        </section>
        <section className="panel upload-panel">
          <h2>Check the PDF bytes</h2>
          <label className="file-drop">
            Choose certificate PDF
            <input
              type="file"
              accept="application/pdf,.pdf"
              onChange={(e) => void selectFile(e.target.files?.[0])}
            />
          </label>
          <p className="help">
            Your PDF stays in this browser. SHA-256 runs locally.
          </p>
          {file && <p>{file.name}</p>}
          {hash && (
            <p className="mono hash" data-testid="uploaded-hash">
              {hash}
            </p>
          )}
        </section>
      </div>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {record && (
        <section
          className="panel result-panel"
          data-testid="verification-result"
        >
          <div className="section-title">
            <h2>
              {record.status
                ? `Certificate ${record.id}`
                : "No matching record"}
            </h2>
            <span
              className={`badge ${record.status === 1 ? "success" : "neutral"}`}
            >
              {STATUS[record.status]}
            </span>
          </div>
          {record.status > 0 && (
            <>
              <div
                className={`integrity ${hash ? (exact ? "match" : "mismatch") : ""}`}
              >
                <strong>
                  {hash
                    ? exact
                      ? "Exact PDF match"
                      : "No exact match"
                    : "Upload the PDF to check document integrity"}
                </strong>
                <p>
                  {hash
                    ? exact
                      ? "These bytes match the fingerprint registered by the issuer."
                      : "The bytes differ from the registered file. Re-exporting a PDF can also change its bytes; this is not automatic proof of fraud."
                    : "Record lookup alone does not establish that a document matches."}
                </p>
              </div>
              {record.status === 2 && (
                <p className="notice">
                  This certificate has been revoked. A matching PDF does not
                  make it active.
                </p>
              )}
              {record.status === 3 && (
                <p className="notice">
                  This certificate has been superseded by a corrected
                  certificate.
                </p>
              )}
              <dl className="record-details">
                <div>
                  <dt>Issuer wallet</dt>
                  <dd>{record.issuer}</dd>
                </div>
                <div>
                  <dt>Issuer permission today</dt>
                  <dd>
                    {approved
                      ? "Approved"
                      : "Inactive — certificate lifecycle status is separate"}
                  </dd>
                </div>
                <div>
                  <dt>Recipient wallet</dt>
                  <dd>{record.recipient}</dd>
                </div>
                <div>
                  <dt>Registered on-chain</dt>
                  <dd>
                    {new Date(record.registeredAt * 1000).toLocaleString()} ·
                    not internship completion time
                  </dd>
                </div>
                <div>
                  <dt>Registered SHA-256</dt>
                  <dd>{record.documentHash}</dd>
                </div>
              </dl>
              {record.previousId && (
                <button
                  className="text-button"
                  onClick={() => related(record.previousId)}
                >
                  ← Previous certificate: {record.previousId}
                </button>
              )}
              {record.replacementId && (
                <button
                  className="text-button"
                  onClick={() => related(record.replacementId)}
                >
                  Replacement certificate: {record.replacementId} →
                </button>
              )}
            </>
          )}
        </section>
      )}
      {events && (
        <div className="two-columns">
          <section className="panel">
            <h2>Certificate history</h2>
            <Timeline
              items={events.certificates}
              connection={connection}
              onLookup={related}
            />
          </section>
          <section className="panel">
            <h2>Issuer permission history</h2>
            <p className="help">
              Approval changes are shown separately. Current certificate status
              comes from contract state.
            </p>
            <Timeline
              items={events.issuers}
              connection={connection}
              onLookup={related}
            />
          </section>
        </div>
      )}
      <details className="panel demo-library">
        <summary>Try the local demonstration</summary>
        <p className="help">
          These labelled test PDFs have real records in this local deployment.
          They are not actual internship credentials.
        </p>
        <div className="actions">
          <a href="/?certificate=DEMO-ACTIVE">Active record</a>
          <a href="/?certificate=DEMO-REVOKED">Revoked record</a>
          <a href="/?certificate=DEMO-OLD">Replacement history</a>
        </div>
        <div className="actions">
          <a href="/demo/DEMO-ACTIVE.pdf" download>
            Original PDF
          </a>
          <a href="/demo/DEMO-ACTIVE-edited.pdf" download>
            Edited PDF
          </a>
          <a href="/demo/DEMO-REVOKED.pdf" download>
            Revoked PDF
          </a>
          <a href="/demo/DEMO-BATCH-proofs.json" download>
            Batch proof package
          </a>
        </div>
      </details>
      <aside className="notice">
        This verifies an approved issuer's attestation and exact file integrity.
        It does not establish real-world internship attendance, identity or work
        quality.
      </aside>
    </>
  );
}
function historyApi(url: URL) {
  window.history.replaceState({}, "", url);
}
