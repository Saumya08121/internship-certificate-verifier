import { useCallback, useEffect, useState } from "react";
import type { Eip1193Provider } from "ethers";
import { loadNetwork } from "./blockchain";

type WalletProvider = Eip1193Provider & {
  isMetaMask?: boolean;
  on?: (event: string, listener: (...args: unknown[]) => void) => void;
  removeListener?: (
    event: string,
    listener: (...args: unknown[]) => void,
  ) => void;
};
declare global {
  interface Window {
    ethereum?: WalletProvider;
  }
}

export function useWallet() {
  const [account, setAccount] = useState<string>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const wallet = window.ethereum;
    const clearAccount = () => setAccount(undefined);
    // A network/account change invalidates the displayed connection until rechecked.
    wallet?.on?.("accountsChanged", clearAccount);
    wallet?.on?.("chainChanged", clearAccount);
    wallet?.on?.("disconnect", clearAccount);
    return () => {
      wallet?.removeListener?.("accountsChanged", clearAccount);
      wallet?.removeListener?.("chainChanged", clearAccount);
      wallet?.removeListener?.("disconnect", clearAccount);
    };
  }, []);

  const connect = useCallback(async () => {
    setError("");
    setBusy(true);
    setAccount(undefined);
    try {
      const wallet = window.ethereum;
      if (!wallet?.isMetaMask)
        throw new Error(
          "Install or enable MetaMask in this browser, then reload. Blockchain reads work without it.",
        );
      const config = await loadNetwork();
      const chainId = `0x${config.chainId.toString(16)}`;
      const accounts = (await wallet.request({
        method: "eth_requestAccounts",
      })) as string[];
      try {
        await wallet.request({
          method: "wallet_switchEthereumChain",
          params: [{ chainId }],
        });
      } catch (switchError) {
        if ((switchError as { code?: number }).code !== 4902) throw switchError;
        await wallet.request({
          method: "wallet_addEthereumChain",
          params: [
            {
              chainId,
              chainName: config.chainName,
              rpcUrls: [config.rpcUrl],
              nativeCurrency: config.nativeCurrency,
            },
          ],
        });
      }
      const actualChain = await wallet.request({ method: "eth_chainId" });
      if (BigInt(String(actualChain)) !== BigInt(config.chainId))
        throw new Error("Select Hardhat Local in MetaMask and reconnect.");
      // Fetch again after a network switch, since the selected account may have changed.
      const currentAccounts = (await wallet.request({
        method: "eth_accounts",
      })) as string[];
      if (!accounts.length || !currentAccounts.length)
        throw new Error("No wallet account selected.");
      setAccount(currentAccounts[0]);
    } catch (cause) {
      setError(
        (cause as { code?: number }).code === 4001
          ? "Connection cancelled. You can still read the blockchain without a wallet."
          : cause instanceof Error
            ? cause.message
            : "Wallet connection failed.",
      );
    } finally {
      setBusy(false);
    }
  }, []);
  return { account, error, busy, connect };
}
