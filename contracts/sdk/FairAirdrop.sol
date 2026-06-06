// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";

import {SybilResistant} from "./SybilResistant.sol";
import {IIdentityRegistry} from "../identity/IIdentityRegistry.sol";
import {IReputationEngine} from "../reputation/IReputationEngine.sol";

/**
 * @title FairAirdrop
 * @notice Example consumer of the SDK: a sybil-resistant airdrop where each unique
 *         human claims exactly once, and higher reputation tiers receive a larger
 *         allocation. Demonstrates how OPNScore turns identity into a fairness
 *         primitive other builders reuse.
 */
contract FairAirdrop is SybilResistant, Ownable {
    using SafeERC20 for IERC20;

    IERC20 public immutable token;
    uint256 public immutable baseAmount; // amount for the lowest eligible tier

    mapping(address => bool) public claimed;

    event Claimed(address indexed account, uint8 tier, uint256 amount);

    constructor(
        IERC20 _token,
        uint256 _baseAmount,
        IIdentityRegistry _identity,
        IReputationEngine _reputation
    ) SybilResistant(_identity, _reputation) Ownable(msg.sender) {
        token = _token;
        baseAmount = _baseAmount;
    }

    /**
     * @notice Claim the airdrop. One claim per unique human (DID), with the
     *         allocation scaled by reputation tier (tier 1 = 1x .. tier 4 = 4x).
     */
    function claim() external onlyUniqueHuman {
        require(!claimed[msg.sender], "already claimed");
        uint8 tier = reputationEngine.tierOf(msg.sender);
        require(tier >= 1, "tier too low");

        claimed[msg.sender] = true;
        uint256 amount = baseAmount * tier;

        token.safeTransfer(msg.sender, amount);
        emit Claimed(msg.sender, tier, amount);
    }

    /// @notice Recover unclaimed tokens after the campaign.
    function sweep(address to, uint256 amount) external onlyOwner {
        token.safeTransfer(to, amount);
    }
}
