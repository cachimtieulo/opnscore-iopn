// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {IIdentityRegistry} from "./IIdentityRegistry.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title MockIdentityRegistry
 * @notice Stand-in for IOPn's DID layer, used for the PoC and local/test networks.
 *         In production this is replaced by an adapter that reads IOPn's real DID
 *         registry; the rest of OPNScore stays unchanged thanks to IIdentityRegistry.
 */
contract MockIdentityRegistry is IIdentityRegistry, Ownable {
    struct Identity {
        bytes32 didHash;
        uint256 verifiedSince;
        bool verified;
    }

    mapping(address => Identity) private _identities;
    // Enforces one DID -> one active address (sybil resistance) at the mock level.
    mapping(bytes32 => address) private _didToAccount;

    constructor() Ownable(msg.sender) {}

    /**
     * @notice Verify an account against a DID hash. Only the registry owner
     *         (the simulated IOPn verifier) may call this.
     */
    function verify(address account, bytes32 didHash) external onlyOwner {
        require(account != address(0), "zero account");
        require(didHash != bytes32(0), "zero did");
        require(
            _didToAccount[didHash] == address(0) || _didToAccount[didHash] == account,
            "did already used"
        );

        _identities[account] = Identity({
            didHash: didHash,
            verifiedSince: block.timestamp,
            verified: true
        });
        _didToAccount[didHash] = account;

        emit IdentityVerified(account, didHash);
    }

    /**
     * @notice Self-service verification for the public demo: any caller verifies
     *         their OWN address, deriving a deterministic DID hash from it. This
     *         lets anyone (judges, testers) try the full flow with any wallet.
     *         In production, NeoIDRegistryAdapter reads the real NeoID instead.
     */
    function selfVerify() external {
        bytes32 didHash = keccak256(abi.encodePacked("did:opn:", msg.sender));
        require(
            _didToAccount[didHash] == address(0) || _didToAccount[didHash] == msg.sender,
            "did already used"
        );
        _identities[msg.sender] = Identity({
            didHash: didHash,
            verifiedSince: block.timestamp,
            verified: true
        });
        _didToAccount[didHash] = msg.sender;
        emit IdentityVerified(msg.sender, didHash);
    }

    /// @notice Revoke an account's verified status.
    function revoke(address account) external onlyOwner {
        Identity storage id = _identities[account];
        require(id.verified, "not verified");

        bytes32 didHash = id.didHash;
        id.verified = false;
        delete _didToAccount[didHash];

        emit IdentityRevoked(account, didHash);
    }

    /// @inheritdoc IIdentityRegistry
    function isVerifiedHuman(address account) external view returns (bool) {
        return _identities[account].verified;
    }

    /// @inheritdoc IIdentityRegistry
    function didOf(address account) external view returns (bytes32) {
        Identity storage id = _identities[account];
        return id.verified ? id.didHash : bytes32(0);
    }

    /// @inheritdoc IIdentityRegistry
    function verifiedSince(address account) external view returns (uint256) {
        Identity storage id = _identities[account];
        return id.verified ? id.verifiedSince : 0;
    }
}
