import { useEffect, useState } from "react";
import { isAddress, ZeroAddress } from "ethers";
import type { Connection } from "../blockchain";
import { createCertificatePdf, requirePdf, sha256File } from "../pdf";
import {
  listCertificates,
  readableError,
  saveFile,
  verificationUrl,
  STATUS,
  type Certificate,
} from "../registry";
import { useTransaction } from "../useTransaction";

export default function IssuerPage({
  connection,
  account,
  approved,
  onChanged,
  revision,
}: {
  connection: Connection;
  account?: string;
  approved: boolean;
  onChanged: () => void;
  revision: number;
}) {
  const [id, setId] = useState("");
  const [recipient, setRecipient] = useState("");
  const [name, setName] = useState("");
  const [organisation, setOrganisation] = useState("");
  const [role, setRole] = useState("");
  const [duration, setDuration] = useState("");
  const [prepared, setPrepared] = useState<{
    file: File;
    hash: string;
    id: string;
  }>();
  const [working, setWorking] = useState(false);
  const [error, setError] = useState("");
  const [oldId, setOldId] = useState("");
  const [revokeId, setRevokeId] = useState("");
  const [records, setRecords] = useState<Certificate[]>([]);
  const tx = useTransaction(connection, onChanged);
  useEffect(() => {
    let active = true;
    if (!account) {
      setRecords([]);
      return;
    }
    listCertificates(connection, account, "issuer")
      .then((rows) => {
        if (active) setRecords(rows);
      })
      .catch((cause) => {
        if (active) setError(readableError(cause));
      });
    return () => {
      active = false;
    };
  }, [connection, account, revision]);
  async function prepare(file?: File) {
    setError("");
    setPrepared(undefined);
    setWorking(true);
    try {
      const snapshotId = id.trim();
      if (!snapshotId)
        throw new Error(
          "Assign a certificate ID before preparing the final PDF.",
        );
      let finalFile = file;
      if (!finalFile) {
        if (!name || !organisation || !role || !duration)
          throw new Error(
            "Complete all PDF fields before generating the certificate.",
          );
        const bytes = await createCertificatePdf({
          id: snapshotId,
          name,
          organisation,
          role,
          duration,
          url: verificationUrl(snapshotId),
        });
        finalFile = new File(
          [new Uint8Array(bytes).buffer],
          `${snapshotId}.pdf`,
          { type: "application/pdf" },
        );
      }
      await requirePdf(finalFile);
      const hash = await sha256File(finalFile);
      setPrepared({ file: finalFile, hash, id: snapshotId });
    } catch (cause) {
      setError(readableError(cause));
    } finally {
      setWorking(false);
    }
  }
  const valid =
    prepared?.id === id.trim() &&
    isAddress(recipient) &&
    recipient !== ZeroAddress;
  const registrationBlockedReason = tx.busy
    ? "Wait for the current transaction to finish."
    : working
      ? "Wait for PDF preparation to finish."
      : !account
        ? "Connect MetaMask using your Project Issuer account. After changing accounts or refreshing, reconnect using the wallet button at the top."
        : !approved
          ? `The connected wallet ${account} is not approved for new issuance. Select Project Issuer in MetaMask, then reconnect using the wallet button at the top.`
          : !isAddress(recipient) || recipient === ZeroAddress
            ? "Enter the student's full, valid Ethereum wallet address in Recipient wallet."
            : !prepared || prepared.id !== id.trim()
              ? "Generate or select the final PDF for this certificate ID."
              : "";
  async function download() {
    if (prepared)
      saveFile(
        prepared.file.name,
        await prepared.file.arrayBuffer(),
        "application/pdf",
      );
  }
  return (
    <>
      <section className="page-heading">
        <span className="eyebrow">ISSUER WORKSPACE</span>
        <h1>
          Issue with confidence.
          <br />
          <span>Correct with a history.</span>
        </h1>
        <p>
          Prepare the final PDF, register its fingerprint, and manage
          certificates using the original issuer wallet.
        </p>
      </section>
      <div className="notice">
        {!account
          ? "Connect an approved issuer wallet to register certificates."
          : approved
            ? "Your wallet is approved for new issuance."
            : "This wallet is not active for new issuance. Original issuers can still revoke or correct their existing certificates."}
      </div>
      <section className="panel">
        <div className="section-title">
          <h2>1. Assign certificate details</h2>
          <span className="step">OFF-CHAIN PREPARATION</span>
        </div>
        <div className="form-grid">
          <label>
            Certificate ID
            <input
              value={id}
              maxLength={128}
              disabled={working || tx.busy}
              onChange={(e) => {
                setId(e.target.value);
                setPrepared(undefined);
              }}
              placeholder="A unique ID for this certificate"
            />
          </label>
          <label>
            Recipient wallet
            <input
              value={recipient}
              disabled={tx.busy}
              onChange={(e) => setRecipient(e.target.value.trim())}
              placeholder="0x…"
            />
          </label>
          <label>
            Student name
            <input
              value={name}
              disabled={working}
              onChange={(e) => {
                setName(e.target.value);
                setPrepared(undefined);
              }}
              maxLength={55}
            />
          </label>
          <label>
            Organisation
            <input
              value={organisation}
              disabled={working}
              onChange={(e) => {
                setOrganisation(e.target.value);
                setPrepared(undefined);
              }}
              maxLength={60}
            />
          </label>
          <label>
            Internship role
            <input
              value={role}
              disabled={working}
              onChange={(e) => {
                setRole(e.target.value);
                setPrepared(undefined);
              }}
              maxLength={65}
            />
          </label>
          <label>
            Duration or date range
            <input
              value={duration}
              disabled={working}
              onChange={(e) => {
                setDuration(e.target.value);
                setPrepared(undefined);
              }}
              maxLength={65}
            />
          </label>
        </div>
        <div className="actions">
          <button
            className="secondary"
            disabled={working || tx.busy || !id.trim()}
            onClick={() => void prepare()}
          >
            {working ? "Preparing PDF…" : "Generate final PDF with QR"}
          </button>
          <label className="upload-button">
            Or select your already-finalised PDF
            <input
              type="file"
              accept="application/pdf,.pdf"
              disabled={working || tx.busy || !id.trim()}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void prepare(file);
              }}
            />
          </label>
        </div>
        <p className="help">
          Generated PDFs embed the verification QR before hashing. For your own
          PDF, embed its QR first using this link:{" "}
          <span className="mono">
            {id.trim()
              ? verificationUrl(id.trim())
              : "Assign an ID to create the link."}
          </span>
        </p>
        <p className="help">
          Names and internship details stay in the PDF; only the fingerprint and
          wallet metadata go on-chain. The built-in template supports Latin
          text.
        </p>
      </section>
      <section className="panel">
        <h2>2. Review and register</h2>
        <p id="registration-requirements" className="help" role="status">
          {registrationBlockedReason ||
            `Ready to register using issuer wallet ${account}.`}
        </p>
        {prepared ? (
          <>
            <p>
              {prepared.file.name} · {prepared.file.size.toLocaleString()} bytes
            </p>
            <p className="mono hash">SHA-256: {prepared.hash}</p>
            <div className="actions">
              <button className="secondary" onClick={() => void download()}>
                Download final PDF
              </button>
              <button
                className="primary"
                disabled={Boolean(registrationBlockedReason)}
                aria-describedby="registration-requirements"
                onClick={() =>
                  void tx.send("issueCertificate", [
                    id.trim(),
                    prepared.hash,
                    recipient,
                  ])
                }
              >
                Register certificate
              </button>
            </div>
            <p className="help">
              Review the downloaded PDF. Register these exact bytes and do not
              edit or re-export them afterwards.
            </p>
          </>
        ) : (
          <p className="empty">
            Prepare or select the final PDF above to calculate its fingerprint.
          </p>
        )}
        {tx.status && (
          <p className="transaction" role="status">
            {tx.status}
          </p>
        )}
        {(error || tx.error) && (
          <p role="alert" className="error">
            {error || tx.error}
          </p>
        )}
      </section>
      <div className="two-columns">
        <section className="panel">
          <h2>Revoke a certificate</h2>
          <p className="help">
            Revocation is permanent and keeps the original record and hash.
          </p>
          <label>
            Certificate ID to revoke
            <input
              value={revokeId}
              onChange={(e) => setRevokeId(e.target.value)}
            />
          </label>
          <button
            className="secondary danger"
            disabled={!account || !revokeId.trim() || tx.busy}
            onClick={() => void tx.send("revokeCertificate", [revokeId.trim()])}
          >
            Revoke certificate
          </button>
        </section>
        <section className="panel">
          <h2>Issue a correction</h2>
          <p className="help">
            Prepare the corrected PDF above with a new ID. One transaction
            creates the new record and supersedes the old one.
          </p>
          <label>
            Original certificate ID
            <input value={oldId} onChange={(e) => setOldId(e.target.value)} />
          </label>
          <button
            className="secondary"
            disabled={!account || !oldId.trim() || !valid || tx.busy}
            onClick={() =>
              void tx.send("replaceCertificate", [
                oldId.trim(),
                id.trim(),
                prepared!.hash,
                recipient,
              ])
            }
          >
            Register replacement
          </button>
        </section>
      </div>
      <section className="panel">
        <h2>Certificates issued by this wallet</h2>
        {records.length ? (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Recipient</th>
                  <th>Current status</th>
                  <th>Verify</th>
                </tr>
              </thead>
              <tbody>
                {records.map((record) => (
                  <tr key={record.id}>
                    <td>{record.id}</td>
                    <td className="mono">{record.recipient}</td>
                    <td>{STATUS[record.status]}</td>
                    <td>
                      <a href={verificationUrl(record.id)}>Open record →</a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="empty">
            No certificate records for the connected issuer on this deployment.
          </p>
        )}
      </section>
    </>
  );
}
