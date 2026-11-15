// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

/// @notice A real, minimal contract for checking the Phase 1 connection.
/// @dev Certificate rules belong in Phase 2; this contract does not issue records.
contract ProjectIdentity {
    string public constant projectName = "Internship Certificate Verifier";
    address public immutable deployedBy;

    constructor() {
        // msg.sender is the account that submitted this deployment transaction.
        deployedBy = msg.sender;
    }
}
