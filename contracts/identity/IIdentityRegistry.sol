// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

/**
 * @title IIdentityRegistry
 * @notice Adapter interface over IOPn's sovereign Decentralized Identity (DID) layer.
 *         OPNScore depends only on this interface, so when IOPn's DID API changes
 *         we only swap the implementation, not the protocol contracts.
 */
interface IIdentityRegistry {
    /// @notice Emitted when an address is bound to a verified human identity.
    event IdentityVerified(address indexed account, bytes32 indexed didHash);
    /// @notice Emitted when a previously verified identity is revoked.
    event IdentityRevoked(address indexed account, bytes32 indexed didHash);

    /**
     * @notice Whether `account` is linked to a verified, unique human identity.
     * @dev Core sybil-resistance primitive: "one person = one identity".
     */
    function isVerifiedHuman(address account) external view returns (bool);

    /**
     * @notice The DID hash bound to `account`, or bytes32(0) if none.
     * @dev Two addresses sharing the same DID hash belong to the same human.
     */
    function didOf(address account) external view returns (bytes32);

    /**
     * @notice Account-creation timestamp of the underlying DID (proxy for "age"/trust).
     * @return Unix timestamp; 0 if the account is not verified.
     */
    function verifiedSince(address account) external view returns (uint256);
}
