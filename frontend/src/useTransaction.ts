import { useState } from "react";
import type { Connection } from "./blockchain";
import { readableError, writeContract } from "./registry";

export function useTransaction(
  connection: Connection,
  account: string | undefined,
  onConfirmed?: () => void,
) {
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  async function send(method: string, args: unknown[]) {
    if (busy) return false;
    setBusy(true);
    setStatus("");
    setError("");
    try {
      await writeContract(connection, account, method, args, setStatus);
      onConfirmed?.();
      return true;
    } catch (cause) {
      setStatus("");
      setError(readableError(cause));
      return false;
    } finally {
      setBusy(false);
    }
  }
  return { busy, status, error, send };
}
