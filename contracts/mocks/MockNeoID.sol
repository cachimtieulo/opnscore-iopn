// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {INeoID} from "../identity/INeoID.sol";

/**
 * @notice Minimal NeoID stand-in implementing INeoID, used to test the
 *         NeoIDRegistryAdapter until the real NeoID address is available.
 */
contract MockNeoID is INeoID {
    struct Id {
        uint256 tokenId;
        uint256 reputation;
        uint256 issuedAt;
    }

    mapping(address => Id) private _ids;
    uint256 private _next = 1;

    function issue(address to, uint256 reputation) external {
        require(_ids[to].tokenId == 0, "has id");
        _ids[to] = Id({tokenId: _next++, reputation: reputation, issuedAt: block.timestamp});
    }

    function balanceOf(address owner) external view returns (uint256) {
        return _ids[owner].tokenId == 0 ? 0 : 1;
    }

    function tokenIdOf(address owner) external view returns (uint256) {
        return _ids[owner].tokenId;
    }

    function reputationOf(address owner) external view returns (uint256) {
        return _ids[owner].reputation;
    }

    function issuedAt(address owner) external view returns (uint256) {
        return _ids[owner].issuedAt;
    }
}
