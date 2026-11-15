import assert from "node:assert/strict";
import { test } from "node:test";
import {
  makeProofPackage,
  validateProofPackage,
} from "../../shared/merkle.mjs";
import { sha256, toUtf8Bytes } from "ethers";
const contract = "0x1111111111111111111111111111111111111111";
const recipient = "0x2222222222222222222222222222222222222222";
const hash = sha256(toUtf8Bytes("test file bytes"));
test("proof import is bound to trusted chain and contract and rejects malformed data", () => {
  const pkg = makeProofPackage(
    [["ONE", hash, recipient]],
    31337,
    contract,
    "BATCH",
  );
  assert.equal(validateProofPackage(pkg, 31337, contract), pkg);
  assert.throws(
    () => validateProofPackage({ ...pkg, chainId: 1 }, 31337, contract),
    /trusted deployment/,
  );
  assert.throws(
    () =>
      validateProofPackage(
        { ...pkg, contractAddress: recipient },
        31337,
        contract,
      ),
    /trusted deployment/,
  );
  assert.throws(
    () =>
      validateProofPackage(
        { ...pkg, entries: [{ ...pkg.entries[0], proof: ["bad"] }] },
        31337,
        contract,
      ),
    /Invalid proof entry/,
  );
  assert.throws(
    () =>
      makeProofPackage(
        [
          ["DUP", hash, recipient],
          ["DUP", hash, recipient],
        ],
        31337,
        contract,
        "BATCH",
      ),
    /unique/,
  );
});
