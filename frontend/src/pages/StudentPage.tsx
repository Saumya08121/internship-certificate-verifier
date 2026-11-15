import { useEffect, useState } from "react";
import type { Connection } from "../blockchain";
import {
  listCertificates,
  readableError,
  verificationUrl,
  STATUS,
  type Certificate,
} from "../registry";

export default function StudentPage({
  connection,
  account,
  revision,
}: {
  connection: Connection;
  account?: string;
  revision: number;
}) {
  const [records, setRecords] = useState<Certificate[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let active = true;
    setRecords([]);
    setError("");
    if (!account) return;
    setBusy(true);
    listCertificates(connection, account, "recipient")
      .then((rows) => {
        if (active) setRecords(rows);
      })
      .catch((cause) => {
        if (active) setError(readableError(cause));
      })
      .finally(() => {
        if (active) setBusy(false);
      });
    return () => {
      active = false;
    };
  }, [connection, account, revision]);
  return (
    <>
      <section className="page-heading">
        <span className="eyebrow">STUDENT VIEW</span>
        <h1>
          Your certificates.
          <br />
          <span>Their current status.</span>
        </h1>
        <p>
          Records addressed to your connected wallet, read from issuance events
          and current contract state.
        </p>
      </section>
      <section className="panel">
        <h2>My certificate records</h2>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        {!account ? (
          <p className="empty">
            Connect your recipient wallet to find its certificates.
          </p>
        ) : busy ? (
          <p>Reading blockchain…</p>
        ) : records.length ? (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Issuer</th>
                  <th>Status</th>
                  <th>Record</th>
                </tr>
              </thead>
              <tbody>
                {records.map((record) => (
                  <tr key={record.id}>
                    <td>{record.id}</td>
                    <td className="mono">{record.issuer}</td>
                    <td>{STATUS[record.status]}</td>
                    <td>
                      <a href={verificationUrl(record.id)}>
                        Verify & view history →
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="empty">
            No direct certificate records for this recipient on this deployment.
          </p>
        )}
        <p className="help">
          Wallet control alone does not prove real-world identity. PDFs are not
          stored by the application; obtain them from your issuer.
        </p>
      </section>
    </>
  );
}
