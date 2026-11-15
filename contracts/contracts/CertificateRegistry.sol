// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {AccessControl} from "@openzeppelin/contracts/access/AccessControl.sol";
import {MerkleProof} from "@openzeppelin/contracts/utils/cryptography/MerkleProof.sol";

/// @notice Records issuer attestations and exact PDF fingerprints, not internship attendance.
contract CertificateRegistry is AccessControl {
    bytes32 public constant ISSUER_ROLE = keccak256("ISSUER_ROLE");
    string public constant projectName = "Internship Certificate Verifier";
    address public immutable deployedBy;

    enum Status { None, Active, Revoked, Superseded }
    struct Certificate {
        string id;
        bytes32 documentHash;
        address issuer;
        address recipient;
        uint64 registeredAt;
        Status status;
        string previousId;
        string replacementId;
    }
    struct CertificateInput { string id; bytes32 documentHash; address recipient; }
    struct Batch { bytes32 root; address issuer; uint64 registeredAt; uint256 count; }
    mapping(string => Certificate) private certificates;
    mapping(string => Batch) private batches;

    error InvalidId();
    error InvalidHash();
    error InvalidRecipient();
    error DuplicateId(string id);
    error NotOriginalIssuer();
    error CertificateNotActive();
    error EmptyBatch();
    error InvalidRoot();
    error DuplicateBatch();

    event IssuerApproved(address indexed issuer);
    event IssuerDeactivated(address indexed issuer);
    event CertificateIssued(string indexed certificateId, address indexed issuer, address indexed recipient, string id, bytes32 documentHash);
    event CertificateRevoked(string indexed certificateId, address indexed issuer, string id);
    event CertificateReplaced(string indexed certificateId, string indexed replacementCertificateId, address indexed issuer, string oldId, string newId);
    event BatchRegistered(string indexed batchId, address indexed issuer, string id, bytes32 root, uint256 count);

    constructor() {
        deployedBy = msg.sender;
        _grantRole(DEFAULT_ADMIN_ROLE, msg.sender);
    }

    function approveIssuer(address issuer) external onlyRole(DEFAULT_ADMIN_ROLE) {
        if (issuer == address(0)) revert InvalidRecipient();
        _grantRole(ISSUER_ROLE, issuer);
    }

    function deactivateIssuer(address issuer) external onlyRole(DEFAULT_ADMIN_ROLE) {
        _revokeRole(ISSUER_ROLE, issuer);
    }

    // Hook the underlying role changes so even inherited grant/revoke/renounce
    // operations produce the same issuer history as the convenience functions.
    function _grantRole(bytes32 role, address account) internal override returns (bool) {
        if (role == ISSUER_ROLE && account == address(0)) revert InvalidRecipient();
        bool changed = super._grantRole(role, account);
        if (changed && role == ISSUER_ROLE) emit IssuerApproved(account);
        return changed;
    }

    function _revokeRole(bytes32 role, address account) internal override returns (bool) {
        bool changed = super._revokeRole(role, account);
        if (changed && role == ISSUER_ROLE) emit IssuerDeactivated(account);
        return changed;
    }

    function isApprovedIssuer(address issuer) external view returns (bool) {
        return hasRole(ISSUER_ROLE, issuer);
    }

    function issueCertificate(string calldata id, bytes32 documentHash, address recipient) external onlyRole(ISSUER_ROLE) {
        _create(id, documentHash, recipient, "");
    }

    function issueCertificatesBulk(CertificateInput[] calldata inputs) external onlyRole(ISSUER_ROLE) {
        if (inputs.length == 0) revert EmptyBatch();
        // A revert in any iteration rolls back ALL records and events.
        for (uint256 i = 0; i < inputs.length; i++) {
            _create(inputs[i].id, inputs[i].documentHash, inputs[i].recipient, "");
        }
    }

    function _create(string memory id, bytes32 documentHash, address recipient, string memory previousId) private {
        _validateId(id);
        if (documentHash == bytes32(0)) revert InvalidHash();
        if (recipient == address(0)) revert InvalidRecipient();
        if (certificates[id].status != Status.None) revert DuplicateId(id);
        certificates[id] = Certificate(id, documentHash, msg.sender, recipient, uint64(block.timestamp), Status.Active, previousId, "");
        emit CertificateIssued(id, msg.sender, recipient, id, documentHash);
    }

    function getCertificate(string calldata id) external view returns (Certificate memory) {
        return certificates[id];
    }

    function revokeCertificate(string calldata id) external {
        Certificate storage certificate = _ownedActive(id);
        certificate.status = Status.Revoked;
        emit CertificateRevoked(id, msg.sender, id);
    }

    function replaceCertificate(string calldata oldId, string calldata newId, bytes32 newHash, address recipient) external {
        Certificate storage original = _ownedActive(oldId);
        // No approved-issuer modifier: inactive ORIGINAL issuers retain correction rights.
        // All validation and creation happen in the same atomic transaction.
        _create(newId, newHash, recipient, oldId);
        original.status = Status.Superseded;
        original.replacementId = newId;
        emit CertificateReplaced(oldId, newId, msg.sender, oldId, newId);
    }

    function _ownedActive(string memory id) private view returns (Certificate storage certificate) {
        certificate = certificates[id];
        if (certificate.issuer != msg.sender) revert NotOriginalIssuer();
        if (certificate.status != Status.Active) revert CertificateNotActive();
    }

    function registerBatch(string calldata id, bytes32 root, uint256 count) external onlyRole(ISSUER_ROLE) {
        _validateId(id);
        if (root == bytes32(0)) revert InvalidRoot();
        if (count == 0) revert EmptyBatch();
        if (batches[id].issuer != address(0)) revert DuplicateBatch();
        batches[id] = Batch(root, msg.sender, uint64(block.timestamp), count);
        emit BatchRegistered(id, msg.sender, id, root, count);
    }

    function getBatch(string calldata id) external view returns (Batch memory) { return batches[id]; }

    function verifyBatchCertificate(string calldata batchId, string calldata certificateId, bytes32 documentHash, address recipient, bytes32[] calldata proof) external view returns (bool) {
        Batch storage batch = batches[batchId];
        if (batch.issuer == address(0)) return false;
        // StandardMerkleTree double-hashes the ABI-encoded tuple using Keccak-256.
        // documentHash is still the SHA-256 fingerprint of the actual PDF bytes.
        bytes32 leaf = keccak256(bytes.concat(keccak256(abi.encode(certificateId, documentHash, recipient))));
        return MerkleProof.verifyCalldata(proof, batch.root, leaf);
    }

    function _validateId(string memory id) private pure {
        if (bytes(id).length == 0 || bytes(id).length > 128) revert InvalidId();
    }
}
