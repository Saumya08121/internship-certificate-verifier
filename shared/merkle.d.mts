export type BatchEntry = {
  id: string;
  documentHash: string;
  recipient: string;
  proof: string[];
};
export type ProofPackage = {
  schemaVersion: number;
  chainId: number;
  contractAddress: string;
  batchId: string;
  root: string;
  entries: BatchEntry[];
};
export const LEAF_TYPES: string[];
export function makeProofPackage(
  rows: string[][],
  chainId: number,
  contractAddress: string,
  batchId: string,
): ProofPackage;
export function validateProofPackage(
  value: unknown,
  trustedChainId: number,
  trustedContractAddress: string,
): ProofPackage;
