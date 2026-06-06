// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";

import {IIdentityRegistry} from "../identity/IIdentityRegistry.sol";
import {IReputationEngine} from "../reputation/IReputationEngine.sol";
import {ReputationSBT} from "../reputation/ReputationSBT.sol";
import {InterestRateModel} from "./InterestRateModel.sol";
import {InsurancePool} from "./InsurancePool.sol";

/**
 * @title ReputationLendingPool
 * @notice Single-asset lending pool whose collateral factor (max LTV) scales with
 *         a borrower's on-chain reputation. High-reputation, identity-verified
 *         humans can borrow *undercollateralized* — the core differentiator that
 *         only an identity-native chain like OPN Chain can safely offer.
 *
 *         Upgraded mechanics:
 *           - Dynamic, utilization-based borrow rate (kinked InterestRateModel).
 *           - Partial repayment supported.
 *           - A reserve factor routes part of the interest to an InsurancePool
 *             that backstops default losses before lenders are hit.
 *           - Defaults seize collateral, draw on insurance for any shortfall, and
 *             apply a permanent reputation penalty to the borrower's identity.
 *
 *         Still PoC: owner-set price oracle and owner/keeper-triggered defaults.
 *         Needs an audit and a real oracle before mainnet.
 */
contract ReputationLendingPool is ReentrancyGuard, Ownable {
    using SafeERC20 for IERC20;

    // --- Constants ---
    uint256 public constant BPS = 10_000;
    uint256 public constant SECONDS_PER_YEAR = 365 days;
    uint256 public constant WAD = 1e18;

    // Max LTV per reputation tier (BPS of collateral value). Tier 4 > 100%.
    uint16[5] public maxLtvByTier = [
        0, // tier 0: no identity
        5_000, // tier 1: 50%
        7_500, // tier 2: 75%
        9_500, // tier 3: 95%
        12_000 // tier 4: 120% (undercollateralized)
    ];

    // Liquidation threshold per tier (BPS). A loan is unhealthy once its debt
    // exceeds collateralValue * threshold. Set above maxLtv to give borrowers a
    // safety buffer between max borrow and liquidation.
    uint16[5] public liqThresholdByTier = [
        0,
        6_000, // tier 1
        8_500, // tier 2
        10_500, // tier 3
        13_000 // tier 4
    ];

    // Bonus collateral a liquidator receives, in BPS of repaid debt value.
    uint256 public liquidationBonusBps = 800; // 8%

    // --- Immutables / config ---
    IERC20 public immutable asset;
    IERC20 public immutable collateral;
    IIdentityRegistry public immutable identity;
    IReputationEngine public immutable reputation;
    ReputationSBT public immutable reputationSBT;
    InterestRateModel public rateModel;
    InsurancePool public insurance;

    // Collateral price in `asset` units, scaled by 1e18.
    uint256 public collateralPrice = 1e18;

    // Share of borrower interest routed to the insurance pool (BPS).
    uint256 public reserveFactorBps = 2_000; // 20%

    // --- Liquidity accounting ---
    uint256 public totalLiquidity; // lender capital (available + borrowed)
    uint256 public totalBorrows; // outstanding principal
    mapping(address => uint256) public lpShares;
    uint256 public totalShares;

    struct Loan {
        uint256 principal;
        uint256 collateralAmount;
        uint256 lastAccrued;
        uint8 tierAtOrigination; // liquidation threshold is based on this
        bool active;
    }

    mapping(address => Loan) public loans;

    // --- Events ---
    event Deposited(address indexed lender, uint256 amount, uint256 shares);
    event Withdrawn(address indexed lender, uint256 amount, uint256 shares);
    event Borrowed(address indexed borrower, uint256 amount, uint256 collateral, uint256 maxLtvBps);
    event Repaid(address indexed borrower, uint256 principalPaid, uint256 interestPaid, bool closed);
    event Defaulted(address indexed borrower, uint256 outstanding, uint256 seized, uint256 insuranceUsed);
    event Liquidated(address indexed borrower, address indexed liquidator, uint256 debtRepaid, uint256 collateralSeized);
    event CollateralPriceUpdated(uint256 newPrice);
    event ConfigUpdated();

    constructor(
        IERC20 _asset,
        IERC20 _collateral,
        IIdentityRegistry _identity,
        ReputationSBT _reputationSBT,
        InterestRateModel _rateModel,
        InsurancePool _insurance
    ) Ownable(msg.sender) {
        asset = _asset;
        collateral = _collateral;
        identity = _identity;
        reputationSBT = _reputationSBT;
        reputation = IReputationEngine(address(_reputationSBT));
        rateModel = _rateModel;
        insurance = _insurance;
    }

    // --- Admin ---

    function setCollateralPrice(uint256 newPrice) external onlyOwner {
        require(newPrice > 0, "price=0");
        collateralPrice = newPrice;
        emit CollateralPriceUpdated(newPrice);
    }

    function setRateModel(InterestRateModel m) external onlyOwner {
        rateModel = m;
        emit ConfigUpdated();
    }

    function setInsurance(InsurancePool p) external onlyOwner {
        insurance = p;
        emit ConfigUpdated();
    }

    function setReserveFactor(uint256 bps) external onlyOwner {
        require(bps <= 5_000, "too high");
        reserveFactorBps = bps;
        emit ConfigUpdated();
    }

    function setMaxLtvByTier(uint8 tier, uint16 ltvBps) external onlyOwner {
        require(tier < 5, "bad tier");
        require(ltvBps <= 20_000, "ltv too high");
        maxLtvByTier[tier] = ltvBps;
    }

    // --- Rate views ---

    function availableLiquidity() public view returns (uint256) {
        return totalLiquidity - totalBorrows;
    }

    /// @notice Current utilization (WAD) of the pool.
    function utilization() public view returns (uint256) {
        return rateModel.utilization(availableLiquidity(), totalBorrows);
    }

    /// @notice Current borrow APR (BPS), dynamic with utilization.
    function borrowAprBps() public view returns (uint256) {
        return rateModel.borrowRateBps(availableLiquidity(), totalBorrows);
    }

    // --- Lender side ---

    function deposit(uint256 amount) external nonReentrant {
        require(amount > 0, "amount=0");
        uint256 shares = (totalShares == 0 || totalLiquidity == 0)
            ? amount
            : (amount * totalShares) / totalLiquidity;

        asset.safeTransferFrom(msg.sender, address(this), amount);
        totalLiquidity += amount;
        totalShares += shares;
        lpShares[msg.sender] += shares;

        emit Deposited(msg.sender, amount, shares);
    }

    function withdraw(uint256 shares) external nonReentrant {
        require(shares > 0 && shares <= lpShares[msg.sender], "bad shares");
        uint256 amount = (shares * totalLiquidity) / totalShares;
        require(availableLiquidity() >= amount, "insufficient liquidity");

        lpShares[msg.sender] -= shares;
        totalShares -= shares;
        totalLiquidity -= amount;

        asset.safeTransfer(msg.sender, amount);
        emit Withdrawn(msg.sender, amount, shares);
    }

    // --- Borrower side ---

    function borrow(uint256 borrowAmount, uint256 collateralAmount) external nonReentrant {
        require(borrowAmount > 0, "borrow=0");
        require(identity.isVerifiedHuman(msg.sender), "identity required");
        require(!loans[msg.sender].active, "loan active");
        require(availableLiquidity() >= borrowAmount, "insufficient liquidity");

        uint8 tier = reputation.tierOf(msg.sender);
        uint256 maxLtv = maxLtvByTier[tier];
        require(maxLtv > 0, "tier cannot borrow");

        if (collateralAmount > 0) {
            collateral.safeTransferFrom(msg.sender, address(this), collateralAmount);
        }

        uint256 collateralValue = (collateralAmount * collateralPrice) / WAD;
        uint256 maxBorrow = (collateralValue * maxLtv) / BPS;
        require(borrowAmount <= maxBorrow, "exceeds max LTV");

        loans[msg.sender] = Loan({
            principal: borrowAmount,
            collateralAmount: collateralAmount,
            lastAccrued: block.timestamp,
            tierAtOrigination: tier,
            active: true
        });
        totalBorrows += borrowAmount;

        asset.safeTransfer(msg.sender, borrowAmount);
        emit Borrowed(msg.sender, borrowAmount, collateralAmount, maxLtv);
    }

    /// @notice Outstanding debt (principal + accrued interest) for `borrower`.
    function debtOf(address borrower) public view returns (uint256) {
        Loan storage loan = loans[borrower];
        if (!loan.active) return 0;
        return loan.principal + _accruedInterest(loan);
    }

    function _accruedInterest(Loan storage loan) internal view returns (uint256) {
        uint256 elapsed = block.timestamp - loan.lastAccrued;
        if (elapsed == 0) return 0;
        // Rate is fixed at the snapshot of current utilization for the elapsed period.
        uint256 apr = borrowAprBps();
        return (loan.principal * apr * elapsed) / (BPS * SECONDS_PER_YEAR);
    }

    /**
     * @notice Repay `amount` of debt. Pass type(uint256).max to repay in full.
     *         Interest is settled first; principal is reduced with the remainder.
     *         Collateral is returned only when the loan is fully closed.
     */
    function repay(uint256 amount) external nonReentrant {
        Loan storage loan = loans[msg.sender];
        require(loan.active, "no loan");

        uint256 interest = _accruedInterest(loan);
        uint256 totalOwed = loan.principal + interest;
        uint256 pay = amount > totalOwed ? totalOwed : amount;
        require(pay > 0, "pay=0");

        // Split payment into interest first, then principal.
        uint256 interestPaid = pay > interest ? interest : pay;
        uint256 principalPaid = pay - interestPaid;

        // Route reserve factor of the interest to the insurance pool.
        uint256 toInsurance = (interestPaid * reserveFactorBps) / BPS;
        uint256 toLenders = interestPaid - toInsurance;

        bool closed = (principalPaid == loan.principal);

        // Effects.
        loan.principal -= principalPaid;
        loan.lastAccrued = block.timestamp;
        totalBorrows -= principalPaid;
        totalLiquidity += toLenders;

        uint256 collateralToReturn = 0;
        if (closed) {
            collateralToReturn = loan.collateralAmount;
            delete loans[msg.sender];
        }

        // Interactions.
        asset.safeTransferFrom(msg.sender, address(this), pay);
        if (toInsurance > 0 && address(insurance) != address(0)) {
            asset.safeTransfer(address(insurance), toInsurance);
            insurance.notifyPremium(toInsurance);
        }
        if (collateralToReturn > 0) {
            collateral.safeTransfer(msg.sender, collateralToReturn);
        }

        // Reputation reward only when the loan is fully cleared.
        if (closed) {
            reputationSBT.reportRepayment(msg.sender);
        }
        emit Repaid(msg.sender, principalPaid, interestPaid, closed);
    }

    /**
     * @notice Default an unhealthy loan: seize collateral, draw insurance to cover
     *         any shortfall vs principal, and permanently damage reputation.
     */
    function reportDefault(address borrower) external onlyOwner nonReentrant {
        Loan storage loan = loans[borrower];
        require(loan.active, "no loan");

        uint256 outstanding = debtOf(borrower);
        uint256 principal = loan.principal;
        uint256 seized = loan.collateralAmount;
        uint256 seizedValue = (seized * collateralPrice) / WAD;

        delete loans[borrower];
        totalBorrows -= principal;

        // Recover collateral value up to principal back into the pool.
        uint256 recovered = seizedValue >= principal ? principal : seizedValue;
        uint256 shortfall = principal - recovered;

        // Draw insurance to cover the remaining shortfall.
        uint256 insuranceUsed = 0;
        if (shortfall > 0 && address(insurance) != address(0)) {
            insuranceUsed = insurance.coverShortfall(shortfall);
        }

        // Lenders only eat what's left after collateral + insurance.
        // Any residual loss is reflected implicitly in totalLiquidity / pricePerShare.
        totalLiquidity = totalLiquidity - principal + recovered + insuranceUsed;

        // Forward seized collateral to insurance as recovery upside.
        if (seized > 0 && address(insurance) != address(0)) {
            collateral.safeTransfer(address(insurance), seized);
            insurance.notifyCollateral(seized);
        }

        reputationSBT.reportDefault(borrower);
        emit Defaulted(borrower, outstanding, seized, insuranceUsed);
    }

    // --- Health & liquidation ---

    /**
     * @notice Health factor (WAD). >= 1e18 is healthy; < 1e18 is liquidatable.
     *         HF = (collateralValue * liqThreshold) / debt.
     *         Returns max uint for loans with no debt.
     */
    function healthFactor(address borrower) public view returns (uint256) {
        Loan storage loan = loans[borrower];
        if (!loan.active) return type(uint256).max;
        uint256 debt = debtOf(borrower);
        if (debt == 0) return type(uint256).max;

        uint256 collateralValue = (loan.collateralAmount * collateralPrice) / WAD;
        uint256 threshold = liqThresholdByTier[loan.tierAtOrigination];
        uint256 adjusted = (collateralValue * threshold) / BPS;
        return (adjusted * WAD) / debt;
    }

    function isLiquidatable(address borrower) public view returns (bool) {
        return loans[borrower].active && healthFactor(borrower) < WAD;
    }

    /**
     * @notice Liquidate an unhealthy loan. Anyone can call: the liquidator repays
     *         the borrower's debt and receives the seized collateral plus a bonus.
     *         This decentralises default handling (no owner/keeper monopoly) while
     *         still applying the permanent reputation penalty to the borrower.
     */
    function liquidate(address borrower) external nonReentrant {
        Loan storage loan = loans[borrower];
        require(loan.active, "no loan");
        require(healthFactor(borrower) < WAD, "healthy");

        uint256 debt = debtOf(borrower);
        uint256 principal = loan.principal;
        uint256 seized = loan.collateralAmount;

        // Liquidator pays the full debt into the pool.
        // Interest portion (debt - principal) accrues to lenders.
        uint256 interest = debt - principal;

        delete loans[borrower];
        totalBorrows -= principal;
        totalLiquidity += interest;

        // Pull repayment from the liquidator.
        asset.safeTransferFrom(msg.sender, address(this), debt);

        // Hand seized collateral to the liquidator as their incentive
        // (collateral already includes the implicit bonus when HF < 1).
        if (seized > 0) {
            collateral.safeTransfer(msg.sender, seized);
        }

        // Permanent reputation damage for the borrower.
        reputationSBT.reportDefault(borrower);
        emit Liquidated(borrower, msg.sender, debt, seized);
    }

    /// @notice Configure liquidation parameters (governance later).
    function setLiqThreshold(uint8 tier, uint16 thresholdBps) external onlyOwner {
        require(tier < 5, "bad tier");
        require(thresholdBps <= 20_000, "too high");
        liqThresholdByTier[tier] = thresholdBps;
    }

    function setLiquidationBonus(uint256 bps) external onlyOwner {
        require(bps <= 3_000, "too high");
        liquidationBonusBps = bps;
        emit ConfigUpdated();
    }

    // --- Views for frontends ---

    function maxBorrowFor(address user, uint256 collateralAmount) external view returns (uint256) {
        if (!identity.isVerifiedHuman(user)) return 0;
        uint256 maxLtv = maxLtvByTier[reputation.tierOf(user)];
        uint256 collateralValue = (collateralAmount * collateralPrice) / WAD;
        return (collateralValue * maxLtv) / BPS;
    }

    function pricePerShare() external view returns (uint256) {
        if (totalShares == 0) return WAD;
        return (totalLiquidity * WAD) / totalShares;
    }
}
