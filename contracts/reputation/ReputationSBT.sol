// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {IReputationEngine} from "./IReputationEngine.sol";
import {IIdentityRegistry} from "../identity/IIdentityRegistry.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title ReputationSBT
 * @notice Soulbound (non-transferable) credit score bound to an IOPn identity.
 *         Implements the ERC-5192 "locked" semantics: tokens can never move,
 *         so reputation cannot be bought, sold, or pooled across humans.
 *
 *         Score components (PoC weighting):
 *           - base humanity bonus (verified DID)
 *           - identity age (verifiedSince)
 *           - repayment history (driven by the lending core)
 *           - defaults (permanent penalty)
 *
 *         The lending core is the only authorized "reporter" of repay/default
 *         events; this keeps score mutation honest and auditable.
 */
contract ReputationSBT is IReputationEngine, Ownable {
    // --- ERC-5192 minimal soulbound surface ---
    event Locked(uint256 tokenId);
    event Transfer(address indexed from, address indexed to, uint256 indexed tokenId);

    // --- Reputation events ---
    event ScoreUpdated(address indexed account, uint256 newScore, string reason);
    event ReporterUpdated(address indexed reporter, bool allowed);

    uint256 public constant MAX_SCORE = 1000;

    // Scoring weights (tunable by governance).
    uint256 public constant HUMANITY_BONUS = 200; // verified human
    uint256 public constant AGE_BONUS_PER_30D = 10; // per 30 days of identity age
    uint256 public constant AGE_BONUS_CAP = 150;
    uint256 public constant REPAY_BONUS = 40; // per successful repayment
    uint256 public constant DEFAULT_PENALTY = 250; // per default

    IIdentityRegistry public immutable identity;

    struct Record {
        uint256 tokenId; // 0 = not minted
        uint256 repayments;
        uint256 defaults;
        bool minted;
    }

    mapping(address => Record) private _records;
    mapping(address => bool) public isReporter;
    uint256 private _nextTokenId = 1;

    modifier onlyReporter() {
        require(isReporter[msg.sender], "not reporter");
        _;
    }

    constructor(IIdentityRegistry _identity) Ownable(msg.sender) {
        identity = _identity;
    }

    /// @notice Authorize/deauthorize a contract (e.g. lending core) to report events.
    function setReporter(address reporter, bool allowed) external onlyOwner {
        isReporter[reporter] = allowed;
        emit ReporterUpdated(reporter, allowed);
    }

    /**
     * @notice Mint a soulbound reputation token for a verified human.
     * @dev Anyone verified can self-mint exactly one token. Idempotent guard.
     */
    function mint(address account) external returns (uint256 tokenId) {
        require(identity.isVerifiedHuman(account), "identity not verified");
        Record storage r = _records[account];
        require(!r.minted, "already minted");

        tokenId = _nextTokenId++;
        r.tokenId = tokenId;
        r.minted = true;

        emit Transfer(address(0), account, tokenId);
        emit Locked(tokenId);
        emit ScoreUpdated(account, scoreOf(account), "mint");
    }

    /// @notice Record a successful loan repayment for `account`.
    function reportRepayment(address account) external onlyReporter {
        Record storage r = _records[account];
        require(r.minted, "no sbt");
        r.repayments += 1;
        emit ScoreUpdated(account, scoreOf(account), "repayment");
    }

    /// @notice Record a loan default for `account` (permanent reputation damage).
    function reportDefault(address account) external onlyReporter {
        Record storage r = _records[account];
        require(r.minted, "no sbt");
        r.defaults += 1;
        emit ScoreUpdated(account, scoreOf(account), "default");
    }

    // --- Views ---

    /// @inheritdoc IReputationEngine
    function scoreOf(address account) public view returns (uint256) {
        Record storage r = _records[account];
        if (!r.minted || !identity.isVerifiedHuman(account)) {
            return 0;
        }

        uint256 score = HUMANITY_BONUS;

        // Identity age component.
        uint256 since = identity.verifiedSince(account);
        if (since != 0 && block.timestamp > since) {
            uint256 ageBonus = ((block.timestamp - since) / 30 days) * AGE_BONUS_PER_30D;
            if (ageBonus > AGE_BONUS_CAP) ageBonus = AGE_BONUS_CAP;
            score += ageBonus;
        }

        // Repayment history.
        score += r.repayments * REPAY_BONUS;

        // Default penalty (saturating subtraction).
        uint256 penalty = r.defaults * DEFAULT_PENALTY;
        score = score > penalty ? score - penalty : 0;

        return score > MAX_SCORE ? MAX_SCORE : score;
    }

    /// @inheritdoc IReputationEngine
    function tierOf(address account) external view returns (uint8) {
        uint256 s = scoreOf(account);
        if (s == 0) return 0;
        if (s < 300) return 1;
        if (s < 550) return 2;
        if (s < 800) return 3;
        return 4;
    }

    /// @inheritdoc IReputationEngine
    function maxScore() external pure returns (uint256) {
        return MAX_SCORE;
    }

    function tokenIdOf(address account) external view returns (uint256) {
        return _records[account].tokenId;
    }

    function statsOf(address account)
        external
        view
        returns (uint256 repayments, uint256 defaults, bool minted)
    {
        Record storage r = _records[account];
        return (r.repayments, r.defaults, r.minted);
    }

    /// @notice ERC-5192: tokens are permanently locked (soulbound).
    function locked(uint256) external pure returns (bool) {
        return true;
    }
}
