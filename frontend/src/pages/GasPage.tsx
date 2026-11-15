import { useEffect, useState } from "react";

type GasRow = {
  size: number;
  method: string;
  success: boolean;
  transactions: number;
  totalGas: number | null;
  gasPerCertificate: number | null;
  savingsPercent: number | null;
  proofBytes: number;
  deploymentGas: number;
  approvalGas: number;
  error?: string;
};
type Report = {
  schemaVersion: number;
  generatedAt: string;
  chainId: number;
  compiler: unknown;
  blockGasLimit: number;
  rows: GasRow[];
};
export default function GasPage() {
  const [report, setReport] = useState<Report>();
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    fetch("/benchmarks/results.json", { cache: "no-store" })
      .then(async (response) => {
        if (
          !response.ok ||
          !response.headers.get("content-type")?.includes("application/json")
        )
          throw new Error(
            "No benchmark results yet. Run npm run benchmark with the local chain running.",
          );
        const data = await response.json();
        if (data.schemaVersion !== 1 || !Array.isArray(data.rows))
          throw new Error("Invalid benchmark results file.");
        if (active) setReport(data);
      })
      .catch((cause) => {
        if (active) setError(cause.message);
      });
    return () => {
      active = false;
    };
  }, []);
  const number = (value: number | null) =>
    value === null
      ? "—"
      : value.toLocaleString(undefined, { maximumFractionDigits: 1 });
  return (
    <>
      <section className="page-heading">
        <span className="eyebrow">MEASURED EXPERIMENTS</span>
        <h1>
          Measure the work.
          <br />
          <span>Explain the tradeoff.</span>
        </h1>
        <p>
          Actual transaction receipt measurements for individual records, bulk
          records and reduced-state Merkle commitments.
        </p>
      </section>
      <aside className="notice">
        Individual and bulk issuance store the same complete certificate records
        and events. Merkle registration stores only a root, issuer and count;
        its lower cost comes with different capabilities.
      </aside>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {report && (
        <>
          <section className="panel">
            <div className="section-title">
              <h2>Gas per certificate</h2>
              <span className="step">ACTUAL LOCAL RECEIPTS</span>
            </div>
            <p className="help">
              Run: {new Date(report.generatedAt).toLocaleString()} · chain{" "}
              {report.chainId} · block gas limit{" "}
              {report.blockGasLimit.toLocaleString()}
            </p>
            {[1, 10, 100].map((size) => {
              const rows = report.rows.filter((row) => row.size === size);
              const max = Math.max(
                ...rows.map((row) => row.gasPerCertificate ?? 0),
                1,
              );
              return (
                <div className="chart-group" key={size}>
                  <h3>
                    {size} certificate{size === 1 ? "" : "s"}
                  </h3>
                  {rows.map((row) => (
                    <div className="chart-row" key={row.method}>
                      <span>{row.method}</span>
                      <div className="bar-track">
                        <div
                          className={`bar ${row.method.toLowerCase()}`}
                          style={{
                            width: `${Math.max(1, ((row.gasPerCertificate ?? 0) / max) * 100)}%`,
                          }}
                        />
                      </div>
                      <strong>
                        {row.success ? number(row.gasPerCertificate) : "Failed"}
                      </strong>
                    </div>
                  ))}
                </div>
              );
            })}
          </section>
          <section className="panel">
            <h2>Issuance measurements</h2>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Certificates</th>
                    <th>Method</th>
                    <th>Transactions</th>
                    <th>Total gas</th>
                    <th>Gas / certificate</th>
                    <th>Savings vs individual</th>
                    <th>Max proof bytes</th>
                  </tr>
                </thead>
                <tbody>
                  {report.rows.map((row) => (
                    <tr key={`${row.size}-${row.method}`}>
                      <td>{row.size}</td>
                      <td>{row.method}</td>
                      <td>{row.transactions}</td>
                      <td>{number(row.totalGas)}</td>
                      <td>{number(row.gasPerCertificate)}</td>
                      <td>
                        {row.savingsPercent === null
                          ? "—"
                          : `${row.savingsPercent.toFixed(1)}%`}
                      </td>
                      <td>{row.proofBytes}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {report.rows
              .filter((row) => !row.success)
              .map((row) => (
                <p className="error" key={`${row.size}-${row.method}`}>
                  {row.size} / {row.method}: {row.error}
                </p>
              ))}
            <div className="actions">
              <a className="secondary" href="/benchmarks/results.json" download>
                Download JSON
              </a>
              <a className="secondary" href="/benchmarks/results.csv" download>
                Download CSV
              </a>
            </div>
          </section>
          <section className="panel">
            <h2>Setup costs · excluded from issuance totals</h2>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Certificates</th>
                    <th>Method</th>
                    <th>Deployment gas</th>
                    <th>Issuer approval gas</th>
                  </tr>
                </thead>
                <tbody>
                  {report.rows.map((row) => (
                    <tr key={`${row.size}-${row.method}`}>
                      <td>{row.size}</td>
                      <td>{row.method}</td>
                      <td>{number(row.deploymentGas)}</td>
                      <td>{number(row.approvalGas)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="help">
              Each scenario starts with a fresh registry and the same issuer,
              recipient and final-PDF input schema. Browser proof verification
              and contract reads require no user-paid transaction. Proof bytes
              count sibling hashes only.
            </p>
          </section>
        </>
      )}
      <p className="help">
        Gas units measure execution work. Monetary fees also depend on gas
        price; no real money was spent here. The scripts report block-limit
        failures rather than shrinking a batch. These numbers describe this
        pinned local configuration, not guaranteed mainnet costs.
      </p>
    </>
  );
}
