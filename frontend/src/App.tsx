import { lazy, Suspense, useEffect, useState } from "react";
import { readConnection, type Connection } from "./blockchain";
import { readPermissions, readableError } from "./registry";
import { useWallet } from "./useWallet";
const VerifyPage = lazy(() => import("./pages/VerifyPage"));
const IssuerPage = lazy(() => import("./pages/IssuerPage"));
const AdminPage = lazy(() => import("./pages/AdminPage"));
const StudentPage = lazy(() => import("./pages/StudentPage"));
const BatchPage = lazy(() => import("./pages/BatchPage"));
const GasPage = lazy(() => import("./pages/GasPage"));

type Tab = "verify" | "issuer" | "admin" | "student" | "batch" | "gas";
const tabs: { id: Tab; label: string }[] = [
  { id: "verify", label: "Verify certificate" },
  { id: "issuer", label: "Issuer workspace" },
  { id: "admin", label: "Admin" },
  { id: "student", label: "My certificates" },
  { id: "batch", label: "Batch proofs" },
  { id: "gas", label: "Gas comparison" },
];
export default function App() {
  const [connection, setConnection] = useState<Connection>();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);
  const [revision, setRevision] = useState(0);
  const [tab, setTab] = useState<Tab>("verify");
  const [permissions, setPermissions] = useState({
    admin: false,
    issuer: false,
  });
  const wallet = useWallet();
  useEffect(() => {
    let active = true;
    setLoading(true);
    setConnection(undefined);
    setError("");
    readConnection()
      .then((value) => {
        if (active) setConnection(value);
      })
      .catch((cause) => {
        if (active) setError(readableError(cause));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [attempt]);
  useEffect(() => {
    let active = true;
    setPermissions({ admin: false, issuer: false });
    if (!connection || !wallet.account) return;
    readPermissions(connection, wallet.account)
      .then((value) => {
        if (active) setPermissions(value);
      })
      .catch((cause) => {
        if (active) setError(readableError(cause));
      });
    return () => {
      active = false;
    };
  }, [connection, wallet.account, revision]);
  const changed = () => setRevision((value) => value + 1);
  return (
    <>
      <header className="topbar">
        <a className="brand" href="/" aria-label="Certificate Verifier home">
          <span className="brand-icon">✓</span>
          <span>
            Certificate<span className="brand-light"> / Verifier</span>
          </span>
        </a>
        <div className="wallet-top">
          <span className="local-label">
            <i />
            HARDHAT LOCAL
          </span>
          <button
            className="secondary"
            disabled={wallet.busy}
            onClick={wallet.connect}
          >
            {wallet.busy
              ? "Connecting…"
              : wallet.account
                ? `${wallet.account.slice(0, 6)}…${wallet.account.slice(-4)}`
                : "Connect MetaMask"}
          </button>
        </div>
      </header>
      <nav className="navigation" aria-label="Main navigation">
        {tabs.map((item) => (
          <button
            key={item.id}
            aria-current={tab === item.id ? "page" : undefined}
            onClick={() => setTab(item.id)}
          >
            {item.label}
          </button>
        ))}
      </nav>
      <main>
        {wallet.error && (
          <p role="alert" className="error">
            {wallet.error}
          </p>
        )}
        {loading && (
          <p role="status" className="notice">
            Connecting to your local registry…
          </p>
        )}
        {error && (
          <div className="error" role="alert">
            <strong>Unable to confirm deployment</strong>
            <p>{error}</p>
            <p>
              Keep the local node running. After a fresh chain restart, run{" "}
              <code>npm run deploy</code> and refresh.
            </p>
          </div>
        )}
        {connection && (
          <>
            <div className="connection-strip">
              <span className="badge success" role="status">
                Connected to local chain
              </span>
              <span className="mono" data-testid="contract-address">
                {connection.deployment.address}
              </span>
              <span>Chain {connection.config.chainId}</span>
              <button
                className="text-button"
                onClick={() => {
                  changed();
                  setAttempt((value) => value + 1);
                }}
              >
                Refresh connection ↻
              </button>
            </div>
            <Suspense fallback={<p role="status">Loading page…</p>}>
              {tab === "verify" && (
                <VerifyPage connection={connection} revision={revision} />
              )}{" "}
              {tab === "issuer" && (
                <IssuerPage
                  connection={connection}
                  account={wallet.account}
                  approved={permissions.issuer}
                  onChanged={changed}
                  revision={revision}
                />
              )}{" "}
              {tab === "admin" && (
                <AdminPage
                  connection={connection}
                  account={wallet.account}
                  admin={permissions.admin}
                  onChanged={changed}
                  revision={revision}
                />
              )}{" "}
              {tab === "student" && (
                <StudentPage
                  connection={connection}
                  account={wallet.account}
                  revision={revision}
                />
              )}{" "}
              {tab === "batch" && (
                <BatchPage
                  connection={connection}
                  account={wallet.account}
                  approved={permissions.issuer}
                  onChanged={changed}
                />
              )}{" "}
              {tab === "gas" && <GasPage />}
            </Suspense>
          </>
        )}
        {!loading && !connection && (
          <button
            className="secondary"
            onClick={() => setAttempt((value) => value + 1)}
          >
            Retry connection
          </button>
        )}
        <footer>
          <span>
            SHA-256 integrity · issuer authentication · lifecycle history ·
            Merkle proofs
          </span>
          <span>Local chain only. PDFs stay off-chain.</span>
        </footer>
      </main>
    </>
  );
}
