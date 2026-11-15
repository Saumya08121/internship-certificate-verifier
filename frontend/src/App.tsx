import { useEffect, useState } from "react";
import { readConnection, type Connection } from "./blockchain";
import { useWallet } from "./useWallet";

export default function App() {
  const [connection, setConnection] = useState<Connection>();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);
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
        if (active)
          setError(
            cause instanceof Error
              ? cause.message
              : "Could not read the local chain.",
          );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [attempt]);

  return (
    <>
      <header className="topbar">
        <a className="brand" href="/" aria-label="Certificate Verifier home">
          <span className="brand-icon">✓</span>
          <span>
            Certificate<span className="brand-light"> / Verifier</span>
          </span>
        </a>
        <span className="local-label">
          <i />
          LOCAL DEVELOPMENT
        </span>
      </header>
      <main>
        <section className="intro">
          <span className="eyebrow">INTERNSHIP CERTIFICATE VERIFIER</span>
          <h1>
            A verifiable record.
            <br />
            <span>A clearer history.</span>
          </h1>
          <p>
            A blockchain registry for internship certificates. First, establish
            a real connection between this interface and your local blockchain.
          </p>
          <div className="phase-label">
            01 <span>Tooling & project skeleton</span>
          </div>
        </section>
        <section className="connection-card" aria-labelledby="connection-title">
          <div className="card-heading">
            <div>
              <span className="eyebrow">BLOCKCHAIN CONNECTION</span>
              <h2 id="connection-title">Your local registry</h2>
            </div>
            <span
              className={`badge ${connection ? "success" : "neutral"}`}
              role="status"
            >
              {loading
                ? "Checking connection…"
                : connection
                  ? "Connected to local chain"
                  : "Connection needs attention"}
            </span>
          </div>
          {error && (
            <div className="error" role="alert">
              <strong>Unable to confirm deployment</strong>
              <p>{error}</p>
              <p>
                Keep <code>npm run chain</code> running and run{" "}
                <code>npm run deploy</code> in another terminal.
              </p>
            </div>
          )}
          {connection && (
            <dl className="details">
              <div>
                <dt>Contract address</dt>
                <dd data-testid="contract-address">
                  {connection.deployment.address}
                </dd>
              </div>
              <div>
                <dt>Project name · read from contract</dt>
                <dd>{connection.projectName}</dd>
              </div>
              <div>
                <dt>Network</dt>
                <dd>
                  {connection.config.chainName}{" "}
                  <span className="muted">
                    / Chain {connection.config.chainId}
                  </span>
                </dd>
              </div>
              <div>
                <dt>Deployment block</dt>
                <dd>{connection.deployment.deploymentBlock}</dd>
              </div>
              <div>
                <dt>Deployed by</dt>
                <dd>{connection.deployedBy}</dd>
              </div>
              <div>
                <dt>Deployment transaction</dt>
                <dd>{connection.deployment.transactionHash}</dd>
              </div>
            </dl>
          )}
          <div className="card-footer">
            <p>Live contract reads. No wallet required.</p>
            <button
              className="secondary"
              disabled={loading}
              onClick={() => setAttempt((value) => value + 1)}
            >
              Refresh connection <span aria-hidden="true">↻</span>
            </button>
          </div>
        </section>
        <div className="lower-grid">
          <section className="wallet-card">
            <span className="eyebrow">OPTIONAL WALLET CONNECTION</span>
            <h2>Connect your test account</h2>
            <p>
              MetaMask will be used to authorise issuer actions in later phases.
              This step checks your account and local network.
            </p>
            <button
              className="primary"
              disabled={wallet.busy}
              onClick={wallet.connect}
            >
              {wallet.busy
                ? "Waiting for MetaMask…"
                : wallet.account
                  ? "Reconnect MetaMask"
                  : "Connect MetaMask"}
              <span aria-hidden="true">↗</span>
            </button>
            {wallet.account && (
              <p className="wallet-address" role="status">
                Connected: {wallet.account}
              </p>
            )}
            {wallet.error && (
              <p className="wallet-error" role="alert">
                {wallet.error}
              </p>
            )}
            <a className="text-link" href="#network-setup">
              Local network settings ↓
            </a>
          </section>
          <aside className="note-card">
            <span className="eyebrow">WHAT THIS PHASE PROVES</span>
            <h2>One complete connection.</h2>
            <p>
              The contract address comes from a confirmed deployment. The
              project name and deployer are read from that contract through the
              local node.
            </p>
            <p className="small">
              Certificate issuance, PDF verification and history will be added
              in the next phases.
            </p>
          </aside>
        </div>
        <section className="setup" id="network-setup">
          <div>
            <span className="eyebrow">METAMASK NETWORK SETTINGS</span>
            <h2>Keep it local.</h2>
            <p>
              Use Hardhat test accounts only. Local ETH has no real monetary
              value.
            </p>
          </div>
          <dl>
            <div>
              <dt>RPC URL</dt>
              <dd>http://127.0.0.1:8545</dd>
            </div>
            <div>
              <dt>Chain ID</dt>
              <dd>31337</dd>
            </div>
            <div>
              <dt>Currency symbol</dt>
              <dd>ETH</dd>
            </div>
          </dl>
        </section>
        <footer>
          Phase 1 of 9{" "}
          <span>
            Fresh local chain = fresh records. Redeploy after restarting.
          </span>
        </footer>
      </main>
    </>
  );
}
