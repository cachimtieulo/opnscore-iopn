// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

/**
 * @title InterestRateModel
 * @notice Kinked (two-slope) utilization-based borrow rate, the standard used by
 *         Aave/Compound. Below the kink the rate rises gently; above it the rate
 *         rises steeply to incentivise repayment and protect liquidity.
 *
 *         All rates are per-year APR in basis points (BPS, 1e4 = 100%).
 *         Utilization = borrows / (cash + borrows), scaled by 1e18.
 */
contract InterestRateModel {
    uint256 public constant WAD = 1e18;
    uint256 public constant BPS = 10_000;

    uint256 public immutable baseRateBps; // APR at 0% utilization
    uint256 public immutable slope1Bps; // added APR from 0 -> kink
    uint256 public immutable slope2Bps; // added APR from kink -> 100%
    uint256 public immutable kink; // utilization breakpoint, scaled by 1e18

    constructor(
        uint256 _baseRateBps,
        uint256 _slope1Bps,
        uint256 _slope2Bps,
        uint256 _kink
    ) {
        require(_kink > 0 && _kink <= WAD, "bad kink");
        baseRateBps = _baseRateBps;
        slope1Bps = _slope1Bps;
        slope2Bps = _slope2Bps;
        kink = _kink;
    }

    /// @notice Utilization in WAD given cash and borrows.
    function utilization(uint256 cash, uint256 borrows) public pure returns (uint256) {
        uint256 total = cash + borrows;
        if (total == 0) return 0;
        return (borrows * WAD) / total;
    }

    /// @notice Borrow APR (BPS) for the given liquidity state.
    function borrowRateBps(uint256 cash, uint256 borrows) public view returns (uint256) {
        uint256 u = utilization(cash, borrows);
        if (u <= kink) {
            // base + slope1 * (u / kink)
            return baseRateBps + (slope1Bps * u) / kink;
        }
        // base + slope1 + slope2 * ((u - kink) / (1 - kink))
        uint256 excess = u - kink;
        uint256 denom = WAD - kink;
        return baseRateBps + slope1Bps + (slope2Bps * excess) / denom;
    }
}
