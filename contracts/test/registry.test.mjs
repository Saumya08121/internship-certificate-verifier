import assert from "node:assert/strict";
import { test } from "node:test";
import { sha256, toUtf8Bytes, ZeroAddress, ZeroHash } from "ethers";
import { StandardMerkleTree } from "@openzeppelin/merkle-tree";
import { connectLocal, deployRegistry } from "../scripts/local.mjs";

const hash = sha256(toUtf8Bytes("exact PDF bytes in test"));
const otherHash = sha256(toUtf8Bytes("different PDF bytes"));

async function fixture() {
  const { provider } = await connectLocal();
  const { contract } = await deployRegistry(provider);
  const [admin, issuer, student, stranger] = await Promise.all(
    [0, 1, 2, 3].map((i) => provider.getSigner(i)),
  );
  await (await contract.approveIssuer(await issuer.getAddress())).wait();
  return {
    provider,
    contract,
    admin,
    issuer,
    student,
    stranger,
    issued: contract.connect(issuer),
    recipient: await student.getAddress(),
  };
}

async function rejected(call, contract, expectedError) {
  await assert.rejects(call, (error) => {
    const data =
      error.data ?? error.info?.error?.data?.data ?? error.info?.error?.data;
    let name;
    try {
      name = contract.interface.parseError(
        typeof data === "string" ? data : data?.data,
      )?.name;
    } catch {
      /* fall through to ethers' decoded name */
    }
    return (
      name === expectedError ||
      error.revert?.name === expectedError ||
      error.message.includes(expectedError)
    );
  });
}

async function scenario(name, run) {
  test(name, async () => {
    const f = await fixture();
    try {
      await run(f);
    } finally {
      f.provider.destroy();
    }
  });
}

await scenario(
  "admin alone approves/deactivates issuers; issuer history is emitted",
  async ({ contract, stranger, issuer }) => {
    await rejected(
      contract.connect(stranger).approveIssuer(await stranger.getAddress()),
      contract,
      "AccessControlUnauthorizedAccount",
    );
    await rejected(
      contract.connect(stranger).deactivateIssuer(await issuer.getAddress()),
      contract,
      "AccessControlUnauthorizedAccount",
    );
    const receipt = await (
      await contract.deactivateIssuer(await issuer.getAddress())
    ).wait();
    assert.ok(
      receipt.logs.some((log) => {
        try {
          return contract.interface.parseLog(log)?.name === "IssuerDeactivated";
        } catch {
          return false;
        }
      }),
    );
    assert.equal(
      await contract.isApprovedIssuer(await issuer.getAddress()),
      false,
    );
    await rejected(
      contract.approveIssuer(ZeroAddress),
      contract,
      "InvalidRecipient",
    );
  },
);
await scenario(
  "approved issuer registers hash, recipient, timestamp and issue event",
  async ({ issued, contract, recipient, issuer }) => {
    const receipt = await (
      await issued.issueCertificate("CERT-1", hash, recipient)
    ).wait();
    const record = await contract.getCertificate("CERT-1");
    assert.equal(record.documentHash, hash);
    assert.equal(record.recipient, recipient);
    assert.equal(record.issuer, await issuer.getAddress());
    assert.equal(record.status, 1n);
    assert.ok(record.registeredAt > 0n);
    assert.ok(
      receipt.logs.some(
        (log) => contract.interface.parseLog(log)?.name === "CertificateIssued",
      ),
    );
    assert.equal((await contract.getCertificate("missing")).status, 0n);
  },
);
await scenario(
  "unauthorised issuance is rejected",
  async ({ contract, stranger, recipient }) => {
    await rejected(
      contract.connect(stranger).issueCertificate("BAD", hash, recipient),
      contract,
      "AccessControlUnauthorizedAccount",
    );
  },
);
await scenario(
  "empty and overlong IDs, zero hash and zero recipient are rejected",
  async ({ issued, contract, recipient }) => {
    await rejected(
      issued.issueCertificate("", hash, recipient),
      contract,
      "InvalidId",
    );
    await rejected(
      issued.issueCertificate("a".repeat(129), hash, recipient),
      contract,
      "InvalidId",
    );
    await rejected(
      issued.issueCertificate("ZERO-HASH", ZeroHash, recipient),
      contract,
      "InvalidHash",
    );
    await rejected(
      issued.issueCertificate("ZERO-RECIPIENT", hash, ZeroAddress),
      contract,
      "InvalidRecipient",
    );
  },
);
await scenario(
  "duplicate IDs cannot overwrite the original record",
  async ({ issued, contract, recipient }) => {
    await (await issued.issueCertificate("DUP", hash, recipient)).wait();
    await rejected(
      issued.issueCertificate("DUP", otherHash, recipient),
      contract,
      "DuplicateId",
    );
    assert.equal((await contract.getCertificate("DUP")).documentHash, hash);
  },
);
await scenario(
  "only original issuer may revoke or replace",
  async ({ issued, contract, recipient, stranger }) => {
    await (await issued.issueCertificate("OWN", hash, recipient)).wait();
    await rejected(
      contract.connect(stranger).revokeCertificate("OWN"),
      contract,
      "NotOriginalIssuer",
    );
    await rejected(
      contract
        .connect(stranger)
        .replaceCertificate("OWN", "NEW", otherHash, recipient),
      contract,
      "NotOriginalIssuer",
    );
    await rejected(
      issued.revokeCertificate("missing"),
      contract,
      "NotOriginalIssuer",
    );
  },
);
await scenario(
  "revocation is permanent and preserves the PDF fingerprint",
  async ({ issued, contract, recipient }) => {
    await (await issued.issueCertificate("REV", hash, recipient)).wait();
    await (await issued.revokeCertificate("REV")).wait();
    assert.equal((await contract.getCertificate("REV")).status, 2n);
    assert.equal((await contract.getCertificate("REV")).documentHash, hash);
    await rejected(
      issued.revokeCertificate("REV"),
      contract,
      "CertificateNotActive",
    );
    await rejected(
      issued.replaceCertificate("REV", "REV-2", otherHash, recipient),
      contract,
      "CertificateNotActive",
    );
    await rejected(
      issued.issueCertificate("REV", otherHash, recipient),
      contract,
      "DuplicateId",
    );
  },
);
await scenario(
  "replacement is atomic and links old and new in both directions",
  async ({ issued, contract, recipient }) => {
    await (await issued.issueCertificate("OLD", hash, recipient)).wait();
    await rejected(
      issued.replaceCertificate("OLD", "INVALID", ZeroHash, recipient),
      contract,
      "InvalidHash",
    );
    assert.equal((await contract.getCertificate("OLD")).status, 1n);
    assert.equal((await contract.getCertificate("INVALID")).status, 0n);
    await rejected(
      issued.replaceCertificate("OLD", "OLD", otherHash, recipient),
      contract,
      "DuplicateId",
    );
    await (
      await issued.replaceCertificate("OLD", "NEW", otherHash, recipient)
    ).wait();
    const old = await contract.getCertificate("OLD"),
      next = await contract.getCertificate("NEW");
    assert.equal(old.status, 3n);
    assert.equal(old.replacementId, "NEW");
    assert.equal(next.status, 1n);
    assert.equal(next.previousId, "OLD");
    await rejected(
      issued.revokeCertificate("OLD"),
      contract,
      "CertificateNotActive",
    );
    await rejected(
      issued.replaceCertificate("OLD", "NEWER", otherHash, recipient),
      contract,
      "CertificateNotActive",
    );
  },
);
await scenario(
  "inactive issuer cannot issue but CAN revoke and correct existing records",
  async ({ issued, contract, recipient, issuer }) => {
    for (const id of ["INACTIVE-A", "INACTIVE-B"])
      await (await issued.issueCertificate(id, hash, recipient)).wait();
    await (await contract.deactivateIssuer(await issuer.getAddress())).wait();
    assert.equal((await contract.getCertificate("INACTIVE-A")).status, 1n);
    await rejected(
      issued.issueCertificate("BLOCKED", hash, recipient),
      contract,
      "AccessControlUnauthorizedAccount",
    );
    await (await issued.revokeCertificate("INACTIVE-A")).wait();
    await (
      await issued.replaceCertificate(
        "INACTIVE-B",
        "CORRECTED",
        otherHash,
        recipient,
      )
    ).wait();
    assert.equal((await contract.getCertificate("INACTIVE-A")).status, 2n);
    assert.equal((await contract.getCertificate("CORRECTED")).status, 1n);
  },
);
await scenario(
  "bulk registers equivalent full records and emits one event per certificate",
  async ({ issued, contract, recipient }) => {
    const inputs = ["BULK-A", "BULK-B"].map((id) => ({
      id,
      documentHash: hash,
      recipient,
    }));
    const receipt = await (await issued.issueCertificatesBulk(inputs)).wait();
    assert.equal(
      receipt.logs.filter(
        (log) => contract.interface.parseLog(log)?.name === "CertificateIssued",
      ).length,
      2,
    );
    for (const input of inputs)
      assert.equal(
        (await contract.getCertificate(input.id)).documentHash,
        hash,
      );
  },
);
await scenario(
  "invalid or duplicate bulk item rolls back ALL writes and events",
  async ({ issued, contract, recipient }) => {
    const before = await contract.queryFilter(
      contract.filters.CertificateIssued(),
    );
    for (const inputs of [
      [
        { id: "ROLLBACK", documentHash: hash, recipient },
        { id: "BAD", documentHash: ZeroHash, recipient },
      ],
      [
        { id: "ROLLBACK", documentHash: hash, recipient },
        { id: "ROLLBACK", documentHash: hash, recipient },
      ],
    ]) {
      // Explicit gas bypasses estimation so this also checks an actually mined revert.
      await assert.rejects(async () => {
        const tx = await issued.issueCertificatesBulk(inputs, {
          gasLimit: 2_000_000,
        });
        await tx.wait();
      });
      assert.equal((await contract.getCertificate("ROLLBACK")).status, 0n);
    }
    assert.equal(
      (await contract.queryFilter(contract.filters.CertificateIssued())).length,
      before.length,
    );
    await rejected(issued.issueCertificatesBulk([]), contract, "EmptyBatch");
  },
);
await scenario(
  "Merkle proof accepts real membership and rejects data/proof/root tampering",
  async ({ issued, contract, recipient }) => {
    const rows = [
      ["LEAF-1", hash, recipient],
      ["LEAF-2", otherHash, recipient],
    ];
    const tree = StandardMerkleTree.of(rows, ["string", "bytes32", "address"]);
    await (await issued.registerBatch("BATCH", tree.root, rows.length)).wait();
    assert.equal(
      await contract.verifyBatchCertificate(
        "BATCH",
        ...rows[0],
        tree.getProof(0),
      ),
      true,
    );
    assert.equal(
      await contract.verifyBatchCertificate(
        "BATCH",
        "CHANGED",
        hash,
        recipient,
        tree.getProof(0),
      ),
      false,
    );
    assert.equal(
      await contract.verifyBatchCertificate(
        "BATCH",
        rows[0][0],
        otherHash,
        recipient,
        tree.getProof(0),
      ),
      false,
    );
    assert.equal(
      await contract.verifyBatchCertificate("BATCH", ...rows[0], [ZeroHash]),
      false,
    );
    await (
      await issued.registerBatch("OTHER", sha256(toUtf8Bytes("wrong root")), 2)
    ).wait();
    assert.equal(
      await contract.verifyBatchCertificate(
        "OTHER",
        ...rows[0],
        tree.getProof(0),
      ),
      false,
    );
    assert.equal(
      await contract.verifyBatchCertificate(
        "MISSING",
        ...rows[0],
        tree.getProof(0),
      ),
      false,
    );
    assert.equal((await contract.getCertificate("LEAF-1")).status, 0n);
    await rejected(
      issued.registerBatch("BATCH", tree.root, 2),
      contract,
      "DuplicateBatch",
    );
    await rejected(
      issued.registerBatch("", tree.root, 2),
      contract,
      "InvalidId",
    );
    await rejected(
      issued.registerBatch("ZERO", ZeroHash, 2),
      contract,
      "InvalidRoot",
    );
    await rejected(
      issued.registerBatch("EMPTY", tree.root, 0),
      contract,
      "EmptyBatch",
    );
  },
);
