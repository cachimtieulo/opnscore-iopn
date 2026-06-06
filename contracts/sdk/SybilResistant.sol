// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {IIdentityRegistry} from "../identity/IIdentityRegistry.sol";
import {IReputationEngine} from "../reputation/IReputationEngine.sol";

/**
 * @title SybilResistant
 * @notice Inheritable helper that lets any OPN Chain project gate actions behind
 *         "one verified human" and reputation tiers. This is the reusable
 *         infrastructure piece other builders plug into (fair airdrops,
 *         launchpads, 1-person-1-vote governance, etc.).
 *
 * Usage:
 *   contract MyAirdrop is SybilResistant {
 *       constructor(IIdentityRegistry id, IReputationEngine rep)
 *           SybilResistant(id, rep) {}
 *       function claim() external onlyUniqueHuman { ... }
 *   }
 */
abstract contract SybilResistant {
    IIdentityRegistry public immutable identityRegistry;
    IReputationEngine public immutable reputationEngine;

    // Tracks DID hashes that already performed a gated action (per contract).
    mapping(bytes32 => bool) private _didUsed;

    error NotVerifiedHuman();
    error IdentityAlreadyUsed();
    error TierTooLow(uint8 required, uint8 actual);

    constructor(IIdentityRegistry _identityRegistry, IReputationEngine _reputationEngine) {
        identityRegistry = _identityRegistry;
        reputationEngine = _reputationEngine;
    }

    /// @notice Reverts unless the caller is a verified human.
    modifier onlyHuman() {
        if (!identityRegistry.isVerifiedHuman(msg.sender)) revert NotVerifiedHuman();
        _;
    }

    /// @notice Reverts unless caller is a verified human acting for the first time
    ///         (per underlying DID), preventing multi-wallet sybil farming.
    modifier onlyUniqueHuman() {
        if (!identityRegistry.isVerifiedHuman(msg.sender)) revert NotVerifiedHuman();
        bytes32 did = identityRegistry.didOf(msg.sender);
        if (_didUsed[did]) revert IdentityAlreadyUsed();
        _didUsed[did] = true;
        _;
    }

    /// @notice Reverts unless the caller's reputation tier is >= `minTier`.
    modifier minReputationTier(uint8 minTier) {
        uint8 t = reputationEngine.tierOf(msg.sender);
        if (t < minTier) revert TierTooLow(minTier, t);
        _;
    }

    /// @notice Whether `account`'s underlying DID has already used this contract.
    function hasIdentityActed(address account) public view returns (bool) {
        return _didUsed[identityRegistry.didOf(account)];
    }
}
