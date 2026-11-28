import { useState, useEffect } from "react";
import { isAddress, ZeroAddress } from "ethers";
import type { Connection } from "../blockchain";
import { useTransaction } from "../useTransaction";
import { readIssuers, readableError } from "../registry";

export default function AdminPage({
  connection,
  account,
  admin,
  onChanged,
  revision,
}: {
  connection: Connection;
  account?: string;
  admin: boolean;
  onChanged: () => void;
  revision: number;
}) {
  const [address, setAddress] = useState("");
  const [issuers, setIssuers] = useState<
    { address: string; approved: boolean }[]
  >([]);
  const [error, setError] = useState("");
  const tx = useTransaction(connection, account, onChanged);
  useEffect(() => {
    let active = true;
    readIssuers(connection)
      .then((rows) => {
        if (active) setIssuers(rows);
      })
      .catch((cause) => {
        if (active) setError(readableError(cause));
      });
    return () => {
      active = false;
    };
  }, [connection, revision]);
  const valid = isAddress(address) && address !== ZeroAddress;
  return (
    <>
      <section className="page-heading">
        <span className="eyebrow">ADMINISTRATION</span>
        <h1>
          Approve the issuer.
          <br />
          <span>Establish trust.</span>
        </h1>
        <p>
          The administrator checks the organisation outside the app, then
          approves its wallet. Blockchain does not establish an organisation's
          real-world identity.
        </p>
      </section>
      <section className="panel">
        <h2>Issuer permissions</h2>
        <p className="help">
          {!account
            ? "Connect the administrator wallet to manage issuers."
            : admin
              ? "Your wallet has the administrator role."
              : "Your connected wallet does not have the administrator role."}
        </p>
        <label>
          Organisation wallet address
          <input
            value={address}
            onChange={(e) => setAddress(e.target.value.trim())}
            placeholder="0x…"
          />
        </label>
        <div className="actions">
          <button
            className="primary"
            disabled={!admin || !valid || tx.busy}
            onClick={() => void tx.send("approveIssuer", [address])}
          >
            Approve issuer
          </button>
          <button
            className="secondary danger"
            disabled={!admin || !valid || tx.busy}
            onClick={() => void tx.send("deactivateIssuer", [address])}
          >
            Deactivate issuer
          </button>
        </div>
        {tx.status && (
          <p className="transaction" role="status">
            {tx.status}
          </p>
        )}
        {(tx.error || error) && (
          <p className="error" role="alert">
            {tx.error || error}
          </p>
        )}
      </section>
      <section className="panel">
        <h2>Registered issuer wallets</h2>
        {issuers.length ? (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Wallet</th>
                  <th>Current permission</th>
                </tr>
              </thead>
              <tbody>
                {issuers.map((issuer) => (
                  <tr key={issuer.address}>
                    <td className="mono">{issuer.address}</td>
                    <td>
                      <span
                        className={`badge ${issuer.approved ? "success" : "neutral"}`}
                      >
                        {issuer.approved ? "Approved" : "Inactive"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="empty">
            No issuers have been approved on this deployment.
          </p>
        )}
        <p className="help">
          Deactivation blocks new issuance and batch registration. It does not
          revoke existing certificates; original issuers retain correction and
          revocation rights.
        </p>
      </section>
    </>
  );
}
