import { StandardMerkleTree } from "@openzeppelin/merkle-tree";
import { isAddress, isHexString } from "ethers";

export const LEAF_TYPES = ["string", "bytes32", "address"];
export function makeProofPackage(rows, chainId, contractAddress, batchId) {
  if (!rows.length) throw new Error("Add at least one batch entry.");
  if (new Set(rows.map((row) => row[0])).size !== rows.length)
    throw new Error("Certificate IDs must be unique within this batch.");
  for (const [id, hash, recipient] of rows) {
    if (
      !id ||
      new TextEncoder().encode(id).length > 128 ||
      !isHexString(hash, 32) ||
      /^0x0{64}$/.test(hash) ||
      !isAddress(recipient) ||
      /^0x0{40}$/.test(recipient)
    )
      throw new Error(
        "Each entry needs an ID, nonzero SHA-256 hash and recipient address.",
      );
  }
  const tree = StandardMerkleTree.of(rows, LEAF_TYPES);
  return {
    schemaVersion: 1,
    chainId,
    contractAddress,
    batchId,
    root: tree.root,
    entries: rows.map((row, index) => ({
      id: row[0],
      documentHash: row[1],
      recipient: row[2],
      proof: tree.getProof(index),
    })),
  };
}

export function validateProofPackage(
  value,
  trustedChainId,
  trustedContractAddress,
) {
  if (
    !value ||
    value.schemaVersion !== 1 ||
    value.chainId !== trustedChainId ||
    typeof value.contractAddress !== "string" ||
    value.contractAddress.toLowerCase() !== trustedContractAddress.toLowerCase()
  )
    throw new Error(
      "Proof package network or contract does not match this application's trusted deployment.",
    );
  if (
    typeof value.batchId !== "string" ||
    !value.batchId ||
    !isHexString(value.root, 32) ||
    !Array.isArray(value.entries) ||
    !value.entries.length ||
    value.entries.length > 1000
  )
    throw new Error("Invalid batch package format (1–1000 entries required).");
  for (const entry of value.entries) {
    if (
      !entry ||
      typeof entry.id !== "string" ||
      !entry.id ||
      !isHexString(entry.documentHash, 32) ||
      !isAddress(entry.recipient) ||
      !Array.isArray(entry.proof) ||
      entry.proof.length > 32 ||
      !entry.proof.every((item) => isHexString(item, 32))
    )
      throw new Error("Invalid proof entry.");
  }
  if (
    new Set(value.entries.map((entry) => entry.id)).size !==
    value.entries.length
  )
    throw new Error("Duplicate IDs in proof package.");
  // Return data only. Imported RPC URLs, ABIs and addresses never change trusted config.
  return value;
}
