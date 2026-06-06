// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {IIdentityRegistry} from "./IIdentityRegistry.sol";
import {INeoID} from "./INeoID.sol";

/**
 * @title NeoIDRegistryAdapter
 * @notice Production adapter that maps IOPn's NeoID into the IIdentityRegistry
 *         interface OPNScore depends on. Swapping MockIdentityRegistry for this
 *         contract is the only change needed to run on real IOPn identities —
 *         the reputation engine, lending pool, and SDK stay untouched.
 *
 *         A user is treated as a "verified human" iff they hold a (soulbound)
 *         NeoID. The DID hash is derived deterministically from the NeoID token
 *         id, and account age comes from the NeoID issuance timestamp.
 *
 *         NOTE: The NeoID contract address must be supplied at deploy time once
 *         confirmed with the IOPn team. Until then, this adapter is wired in
 *         tests against a mock implementing INeoID.
 */
contract NeoIDRegistryAdapter is IIdentityRegistry {
    INeoID public immutable neoID;

    constructor(INeoID _neoID) {
        neoID = _neoID;
    }

    /// @inheritdoc IIdentityRegistry
    function isVerifiedHuman(address account) external view returns (bool) {
        return neoID.balanceOf(account) > 0;
    }

    /// @inheritdoc IIdentityRegistry
    function didOf(address account) external view returns (bytes32) {
        if (neoID.balanceOf(account) == 0) return bytes32(0);
        uint256 tokenId = neoID.tokenIdOf(account);
        // Deterministic DID hash bound to the NeoID token id.
        return keccak256(abi.encodePacked("did:opn:neoid:", tokenId));
    }

    /// @inheritdoc IIdentityRegistry
    function verifiedSince(address account) external view returns (uint256) {
        if (neoID.balanceOf(account) == 0) return 0;
        return neoID.issuedAt(account);
    }

    /// @notice Pass-through to NeoID's native reputation, for engines that want it.
    function neoReputationOf(address account) external view returns (uint256) {
        return neoID.reputationOf(account);
    }
}
