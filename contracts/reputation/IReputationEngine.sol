// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

/**
 * @title IReputationEngine
 * @notice On-chain credit/reputation source consumed by the lending core and
 *         the sybil-resistant SDK.
 */
interface IReputationEngine {
    /// @notice Credit score for `account`, in range [0, MAX_SCORE].
    function scoreOf(address account) external view returns (uint256);

    /// @notice Coarse tier derived from the score (0 = none .. 4 = prime).
    function tierOf(address account) external view returns (uint8);

    /// @notice Maximum attainable score.
    function maxScore() external view returns (uint256);
}
