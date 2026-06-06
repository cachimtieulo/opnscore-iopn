// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

/**
 * @title INeoID
 * @notice Minimal interface for IOPn's NeoID — a soulbound, smart-contract-based
 *         digital identity (ERC-721 soulbound NFT + ERC-6551 token-bound account,
 *         carrying an on-chain reputation score "REP" and badges).
 *
 *         This is the surface OPNScore consumes from the real identity layer.
 *         Only the methods OPNScore needs are declared; the concrete NeoID
 *         contract may expose more. Addresses/ABIs to be confirmed with the IOPn
 *         team — see NeoID docs: https://iopn.gitbook.io/iopn/staking
 */
interface INeoID {
    /// @notice Soulbound NFT balance; > 0 means the address holds a NeoID.
    function balanceOf(address owner) external view returns (uint256);

    /// @notice The NeoID token id bound to `owner` (0 if none).
    function tokenIdOf(address owner) external view returns (uint256);

    /// @notice On-chain reputation ("REP") associated with the identity.
    function reputationOf(address owner) external view returns (uint256);

    /// @notice Issuance timestamp of the identity (proxy for account age).
    function issuedAt(address owner) external view returns (uint256);
}
