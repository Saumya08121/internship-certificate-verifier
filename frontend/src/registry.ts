import {
  BrowserProvider,
  Contract,
  JsonRpcProvider,
  type EventLog,
} from "ethers";
import type { Connection } from "./blockchain";

export type Certificate = {
  id: string;
  documentHash: string;
  issuer: string;
  recipient: string;
  registeredAt: number;
  status: number;
  previousId: string;
  replacementId: string;
};
export type HistoryItem = {
  action: string;
  timestamp: number;
  issuer: string;
  transactionHash: string;
  blockNumber: number;
  transactionIndex: number;
  index: number;
  relatedId?: string;
};
export type BatchRecord = {
  root: string;
  issuer: string;
  registeredAt: number;
  count: number;
};
export const STATUS = ["No matching record", "Active", "Revoked", "Superseded"];
const timestampCache = new Map<string, number>();

function toCertificate(record: any): Certificate {
  return {
    id: record.id,
    documentHash: record.documentHash,
    issuer: record.issuer,
    recipient: record.recipient,
    registeredAt: Number(record.registeredAt),
    status: Number(record.status),
    previousId: record.previousId,
    replacementId: record.replacementId,
  };
}
async function withRead<T>(
  connection: Connection,
  work: (contract: Contract, provider: JsonRpcProvider) => Promise<T>,
): Promise<T> {
  const provider = new JsonRpcProvider(connection.config.rpcUrl, undefined, {
    batchMaxCount: 1,
    cacheTimeout: -1,
  });
  try {
    // Validate the session again: a node may have restarted after the page loaded.
    const block = await provider.getBlock(
      connection.deployment.deploymentBlock,
    );
    if (
      (await provider.getNetwork()).chainId !==
        BigInt(connection.config.chainId) ||
      block?.hash !== connection.deployment.deploymentBlockHash
    )
      throw new Error("Local chain changed. Redeploy and refresh the page.");
    return await work(
      new Contract(
        connection.deployment.address,
        connection.deployment.abi,
        provider,
      ),
      provider,
    );
  } finally {
    provider.destroy();
  }
}
export async function readCertificate(connection: Connection, id: string) {
  return withRead(connection, async (contract) =>
    toCertificate(await contract.getCertificate(id)),
  );
}
export async function issuerApproved(connection: Connection, address: string) {
  return withRead(connection, async (contract) =>
    Boolean(await contract.isApprovedIssuer(address)),
  );
}
export async function readPermissions(connection: Connection, address: string) {
  return withRead(connection, async (contract) => ({
    admin: Boolean(
      await contract.hasRole(await contract.DEFAULT_ADMIN_ROLE(), address),
    ),
    issuer: Boolean(await contract.isApprovedIssuer(address)),
  }));
}
export async function listCertificates(
  connection: Connection,
  account: string,
  kind: "issuer" | "recipient",
) {
  return withRead(connection, async (contract) => {
    const filter =
      kind === "issuer"
        ? contract.filters.CertificateIssued(null, account)
        : contract.filters.CertificateIssued(null, null, account);
    const events = await contract.queryFilter(
      filter,
      connection.deployment.deploymentBlock,
    );
    const ids = [
      ...new Set(events.map((event) => String((event as EventLog).args.id))),
    ];
    return Promise.all(
      ids.map(async (id) => toCertificate(await contract.getCertificate(id))),
    );
  });
}
export async function history(
  connection: Connection,
  id: string,
  issuer: string,
) {
  return withRead(connection, async (contract, provider) => {
    const start = connection.deployment.deploymentBlock;
    const certificateLogs = (
      await Promise.all([
        contract.queryFilter(contract.filters.CertificateIssued(id), start),
        contract.queryFilter(contract.filters.CertificateRevoked(id), start),
        contract.queryFilter(contract.filters.CertificateReplaced(id), start),
        contract.queryFilter(
          contract.filters.CertificateReplaced(null, id),
          start,
        ),
      ])
    ).flat() as EventLog[];
    const issuerLogs = (
      await Promise.all([
        contract.queryFilter(contract.filters.IssuerApproved(issuer), start),
        contract.queryFilter(contract.filters.IssuerDeactivated(issuer), start),
      ])
    ).flat() as EventLog[];
    async function transform(logs: EventLog[]): Promise<HistoryItem[]> {
      const unique = [
        ...new Map(
          logs.map((log) => [`${log.transactionHash}:${log.index}`, log]),
        ).values(),
      ];
      unique.sort(
        (a, b) =>
          a.blockNumber - b.blockNumber ||
          a.transactionIndex - b.transactionIndex ||
          a.index - b.index,
      );
      return Promise.all(
        unique.map(async (log) => {
          const cacheKey = `${connection.config.chainId}:${log.blockHash}`;
          let timestamp = timestampCache.get(cacheKey);
          if (timestamp === undefined) {
            const block = await provider.getBlock(log.blockNumber);
            if (!block) throw new Error("History block unavailable");
            timestamp = block.timestamp;
            timestampCache.set(cacheKey, timestamp);
          }
          const replaced = log.eventName === "CertificateReplaced";
          return {
            action: log.eventName,
            timestamp,
            issuer: String(log.args.issuer),
            transactionHash: log.transactionHash,
            blockNumber: log.blockNumber,
            transactionIndex: log.transactionIndex,
            index: log.index,
            relatedId: replaced
              ? String(log.args.oldId === id ? log.args.newId : log.args.oldId)
              : undefined,
          };
        }),
      );
    }
    return {
      certificates: await transform(certificateLogs),
      issuers: await transform(issuerLogs),
    };
  });
}
export async function readIssuers(connection: Connection) {
  return withRead(connection, async (contract) => {
    const logs = await contract.queryFilter(
      contract.filters.IssuerApproved(),
      connection.deployment.deploymentBlock,
    );
    const addresses = [
      ...new Set(logs.map((log) => String((log as EventLog).args.issuer))),
    ];
    return Promise.all(
      addresses.map(async (address) => ({
        address,
        approved: Boolean(await contract.isApprovedIssuer(address)),
      })),
    );
  });
}
export async function readBatch(
  connection: Connection,
  id: string,
): Promise<BatchRecord> {
  return withRead(connection, async (contract) => {
    const b = await contract.getBatch(id);
    return {
      root: b.root,
      issuer: b.issuer,
      registeredAt: Number(b.registeredAt),
      count: Number(b.count),
    };
  });
}
export async function verifyMembership(
  connection: Connection,
  batchId: string,
  id: string,
  hash: string,
  recipient: string,
  proof: string[],
) {
  return withRead(connection, async (contract) =>
    Boolean(
      await contract.verifyBatchCertificate(
        batchId,
        id,
        hash,
        recipient,
        proof,
      ),
    ),
  );
}
export function readableError(error: unknown): string {
  const value = error as {
    code?: string | number;
    shortMessage?: string;
    reason?: string;
    message?: string;
    revert?: { name?: string };
  };
  if (value.code === "ACTION_REJECTED" || value.code === 4001)
    return "Request cancelled in your wallet. No success has been recorded.";
  return (
    value.revert?.name ??
    value.reason ??
    value.shortMessage ??
    value.message ??
    "Operation failed. Check the local node and your selected wallet."
  );
}
export async function writeContract(
  connection: Connection,
  account: string | undefined,
  method: string,
  args: unknown[],
  onStatus: (status: string) => void,
) {
  if (!account || !window.ethereum) throw new Error("Connect MetaMask first.");
  // Read validation before opening a signature prompt avoids signing against a stale deployment.
  await withRead(connection, async () => undefined);
  const provider = new BrowserProvider(window.ethereum);
  try {
    if (
      (await provider.getNetwork()).chainId !==
      BigInt(connection.config.chainId)
    )
      throw new Error("Switch MetaMask to Hardhat Local (31337).");
    if (!(await provider.hasSigner(account)))
      throw new Error("The connected wallet account changed. Reconnect MetaMask and try again.");
    const signer = await provider.getSigner(account);
    const contract = new Contract(
      connection.deployment.address,
      connection.deployment.abi,
      signer,
    );
    onStatus("Waiting for wallet approval…");
    const transaction = await contract.getFunction(method)(...args);
    onStatus(`Submitted · ${transaction.hash} · waiting for confirmation…`);
    const receipt = await transaction.wait();
    if (!receipt || receipt.status !== 1)
      throw new Error("Transaction did not succeed.");
    onStatus(
      `Confirmed · ${receipt.hash} · block ${receipt.blockNumber} · ${receipt.gasUsed} gas`,
    );
    return receipt;
  } finally {
    provider.destroy();
  }
}
export function verificationUrl(id: string) {
  const url = new URL(window.location.origin);
  url.searchParams.set("certificate", id);
  return url.href;
}
export function saveFile(name: string, bytes: BlobPart, type: string) {
  const url = URL.createObjectURL(new Blob([bytes], { type }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = name;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
