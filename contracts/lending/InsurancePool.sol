// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title InsurancePool
 * @notice Backstop for the lending pool. Stakers deposit the lend asset to earn a
 *         share of protocol interest (premiums) and, in return, absorb default
 *         losses before lenders do. This turns reputation defaults into a
 *         financially-backed system instead of an owner promise.
 *
 *         Share value = assetBalance / totalShares. Premiums increase the balance
 *         (stakers earn); covering a shortfall decreases it (stakers take the hit).
 *         Seized collateral from defaults is forwarded here as recovery upside.
 */
contract InsurancePool is ReentrancyGuard, Ownable {
    using SafeERC20 for IERC20;

    IERC20 public immutable asset;
    IERC20 public immutable collateral;

    address public lendingPool;

    mapping(address => uint256) public shares;
    uint256 public totalShares;

    event Staked(address indexed user, uint256 amount, uint256 shares);
    event Unstaked(address indexed user, uint256 amount, uint256 shares);
    event PremiumReceived(uint256 amount);
    event ShortfallCovered(uint256 requested, uint256 covered);
    event CollateralRecovered(uint256 amount);
    event LendingPoolSet(address indexed pool);

    modifier onlyLendingPool() {
        require(msg.sender == lendingPool, "only lending pool");
        _;
    }

    constructor(IERC20 _asset, IERC20 _collateral) Ownable(msg.sender) {
        asset = _asset;
        collateral = _collateral;
    }

    function setLendingPool(address pool) external onlyOwner {
        lendingPool = pool;
        emit LendingPoolSet(pool);
    }

    /// @notice Total asset backing the pool (premiums included).
    function totalAssets() public view returns (uint256) {
        return asset.balanceOf(address(this));
    }

    /// @notice Value of one share, scaled by 1e18.
    function pricePerShare() external view returns (uint256) {
        if (totalShares == 0) return 1e18;
        return (totalAssets() * 1e18) / totalShares;
    }

    /// @notice Stake `amount` of asset to backstop the protocol and earn premiums.
    function stake(uint256 amount) external nonReentrant {
        require(amount > 0, "amount=0");
        uint256 supply = totalAssets();
        uint256 newShares = (totalShares == 0 || supply == 0)
            ? amount
            : (amount * totalShares) / supply;

        asset.safeTransferFrom(msg.sender, address(this), amount);
        shares[msg.sender] += newShares;
        totalShares += newShares;

        emit Staked(msg.sender, amount, newShares);
    }

    /// @notice Redeem `shareAmount` for the underlying asset at the current price.
    function unstake(uint256 shareAmount) external nonReentrant {
        require(shareAmount > 0 && shareAmount <= shares[msg.sender], "bad shares");
        uint256 amount = (shareAmount * totalAssets()) / totalShares;

        shares[msg.sender] -= shareAmount;
        totalShares -= shareAmount;
        asset.safeTransfer(msg.sender, amount);

        emit Unstaked(msg.sender, amount, shareAmount);
    }

    /// @notice Account a premium that has already been transferred in by the pool.
    function notifyPremium(uint256 amount) external onlyLendingPool {
        // Asset is transferred separately; this just emits accounting info.
        emit PremiumReceived(amount);
    }

    /**
     * @notice Cover up to `amount` of a lending shortfall, sending asset to the
     *         lending pool. Returns the amount actually covered (capped by balance).
     */
    function coverShortfall(uint256 amount) external onlyLendingPool nonReentrant returns (uint256) {
        uint256 bal = totalAssets();
        uint256 covered = amount > bal ? bal : amount;
        if (covered > 0) {
            asset.safeTransfer(lendingPool, covered);
        }
        emit ShortfallCovered(amount, covered);
        return covered;
    }

    /// @notice Receive seized collateral from the pool as recovery upside.
    function notifyCollateral(uint256 amount) external onlyLendingPool {
        emit CollateralRecovered(amount);
    }
}
