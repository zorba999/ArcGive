// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {Ownable}         from "@openzeppelin/contracts/access/Ownable.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {Pausable}        from "@openzeppelin/contracts/utils/Pausable.sol";

/// @title  ArcGive
/// @notice Onchain donation marketplace on ARC. Anyone can launch a campaign
///         for any cause and accept native USDC with full on-chain transparency.
///         The protocol takes a flat fee (default 2%, hard-capped at 5%) taken
///         once at withdrawal time — donations move at 100% of face value into
///         the vault. Refunds are automatic and trustless for AllOrNothing
///         campaigns that miss their goal.
/// @dev    Single, non-upgradeable contract. No accounts, no moderation queue.
///         Designed for ARC testnet where msg.value is denominated in native
///         USDC (18 decimals at the native-balance interface).
contract ArcGive is Ownable, ReentrancyGuard, Pausable {
    // ------------------------------------------------------------------
    // Types
    // ------------------------------------------------------------------

    enum CampaignMode {
        KeepWhatYouRaise, // 0 — beneficiary may withdraw at any time
        AllOrNothing      // 1 — Kickstarter-style; refund on miss
    }

    struct Campaign {
        uint256        id;
        address payable beneficiary;
        string         title;
        string         description;
        string         imageURI;
        string         category;
        uint256        goal;
        uint256        deadline;
        uint256        raised;
        uint256        withdrawn;
        uint256        createdAt;
        CampaignMode   mode;
        bool           cancelled;
    }

    // ------------------------------------------------------------------
    // Constants
    // ------------------------------------------------------------------

    uint256 public constant MAX_FEE_BPS  = 500;     // hard cap 5%
    uint256 public constant BPS_DENOM    = 10_000;
    uint256 public constant MAX_GOAL     = 1e36;
    uint256 public constant MIN_DURATION = 1 hours;
    uint256 public constant MAX_DURATION = 365 days;

    // ------------------------------------------------------------------
    // Storage
    // ------------------------------------------------------------------

    Campaign[] private _campaigns;

    /// campaignId => donor => total gross contribution (for refunds + UI)
    mapping(uint256 => mapping(address => uint256)) public contributions;

    /// campaignId => donor => has refunded? (single-shot)
    mapping(uint256 => mapping(address => bool)) public refunded;

    /// platform fee, in basis points; bounded by MAX_FEE_BPS.
    uint256 public feeBps;

    /// fees accrued at withdrawal time, sweepable by the owner.
    uint256 public accruedFees;

    // ------------------------------------------------------------------
    // Events
    // ------------------------------------------------------------------

    event CampaignCreated(
        uint256 indexed id,
        address indexed beneficiary,
        string  title,
        string  category,
        uint256 goal,
        uint256 deadline,
        CampaignMode mode
    );

    event DonationReceived(
        uint256 indexed id,
        address indexed donor,
        uint256 amount,
        string  message,
        uint256 timestamp
    );

    event Withdrawn(
        uint256 indexed id,
        address indexed beneficiary,
        uint256 grossAmount,
        uint256 fee
    );

    event Refunded(
        uint256 indexed id,
        address indexed donor,
        uint256 amount
    );

    event Cancelled(uint256 indexed id, address indexed actor);
    event MetadataUpdated(uint256 indexed id);
    event FeeUpdated(uint256 newFeeBps);
    event FeesSwept(address indexed to, uint256 amount);

    // ------------------------------------------------------------------
    // Errors
    // ------------------------------------------------------------------

    error InvalidBeneficiary();
    error EmptyTitle();
    error GoalZero();
    error GoalTooLarge();
    error DeadlineTooSoon();
    error DeadlineTooFar();
    error FeeTooHigh();
    error CampaignNotFound();
    error CampaignAlreadyCancelled();
    error CampaignClosed();
    error CampaignStillActive();
    error GoalNotMet();
    error ZeroAmount();
    error NotBeneficiary();
    error NotBeneficiaryOrOwner();
    error NothingToWithdraw();
    error NothingToRefund();
    error AlreadyRefunded();
    error RefundNotAvailable();
    error WrongMode();
    error TransferFailed();

    // ------------------------------------------------------------------
    // Constructor
    // ------------------------------------------------------------------

    constructor(address initialOwner, uint256 initialFeeBps)
        Ownable(initialOwner)
    {
        if (initialFeeBps > MAX_FEE_BPS) revert FeeTooHigh();
        feeBps = initialFeeBps;
    }

    // ------------------------------------------------------------------
    // Admin
    // ------------------------------------------------------------------

    function setFeeBps(uint256 newFeeBps) external onlyOwner {
        if (newFeeBps > MAX_FEE_BPS) revert FeeTooHigh();
        feeBps = newFeeBps;
        emit FeeUpdated(newFeeBps);
    }

    function pause()   external onlyOwner { _pause(); }
    function unpause() external onlyOwner { _unpause(); }

    function sweepFees(address payable to) external onlyOwner nonReentrant {
        uint256 amount = accruedFees;
        if (amount == 0) revert NothingToWithdraw();
        accruedFees = 0;
        (bool ok, ) = to.call{value: amount}("");
        if (!ok) revert TransferFailed();
        emit FeesSwept(to, amount);
    }

    // ------------------------------------------------------------------
    // Create
    // ------------------------------------------------------------------

    function createCampaign(
        address payable beneficiary,
        string calldata title,
        string calldata description,
        string calldata imageURI,
        string calldata category,
        uint256 goal,
        uint256 deadline,
        CampaignMode mode
    ) external whenNotPaused returns (uint256 id) {
        if (beneficiary == address(0))                   revert InvalidBeneficiary();
        if (bytes(title).length == 0)                    revert EmptyTitle();
        if (goal == 0)                                   revert GoalZero();
        if (goal > MAX_GOAL)                             revert GoalTooLarge();
        if (deadline < block.timestamp + MIN_DURATION)   revert DeadlineTooSoon();
        if (deadline > block.timestamp + MAX_DURATION)   revert DeadlineTooFar();

        id = _campaigns.length;
        _campaigns.push(Campaign({
            id:          id,
            beneficiary: beneficiary,
            title:       title,
            description: description,
            imageURI:    imageURI,
            category:    category,
            goal:        goal,
            deadline:    deadline,
            raised:      0,
            withdrawn:   0,
            createdAt:   block.timestamp,
            mode:        mode,
            cancelled:   false
        }));

        emit CampaignCreated(id, beneficiary, title, category, goal, deadline, mode);
    }

    // ------------------------------------------------------------------
    // Donate
    // ------------------------------------------------------------------

    function donate(uint256 campaignId, string calldata message)
        external
        payable
        whenNotPaused
        nonReentrant
    {
        if (msg.value == 0) revert ZeroAmount();
        Campaign storage c = _get(campaignId);
        if (c.cancelled)               revert CampaignClosed();
        if (block.timestamp >= c.deadline) revert CampaignClosed();

        c.raised                                    += msg.value;
        contributions[campaignId][msg.sender]       += msg.value;

        emit DonationReceived(campaignId, msg.sender, msg.value, message, block.timestamp);
    }

    // ------------------------------------------------------------------
    // Withdraw — beneficiary only
    // ------------------------------------------------------------------

    function withdraw(uint256 campaignId) external nonReentrant {
        Campaign storage c = _get(campaignId);
        if (msg.sender != c.beneficiary) revert NotBeneficiary();

        if (c.mode == CampaignMode.AllOrNothing) {
            if (c.cancelled)                    revert CampaignClosed();
            if (block.timestamp < c.deadline)   revert CampaignStillActive();
            if (c.raised < c.goal)              revert GoalNotMet();
        }
        // KeepWhatYouRaise: withdraw anytime, even after cancel.

        uint256 available = c.raised - c.withdrawn;
        if (available == 0) revert NothingToWithdraw();

        uint256 fee = (available * feeBps) / BPS_DENOM;
        uint256 net = available - fee;

        c.withdrawn  = c.raised;
        accruedFees += fee;

        (bool ok, ) = c.beneficiary.call{value: net}("");
        if (!ok) revert TransferFailed();

        emit Withdrawn(campaignId, c.beneficiary, available, fee);
    }

    // ------------------------------------------------------------------
    // Refund — AllOrNothing donors only
    // ------------------------------------------------------------------

    function refund(uint256 campaignId) external nonReentrant {
        Campaign storage c = _get(campaignId);
        if (c.mode != CampaignMode.AllOrNothing) revert WrongMode();

        bool refundOpen = c.cancelled
            || (block.timestamp >= c.deadline && c.raised < c.goal);
        if (!refundOpen) revert RefundNotAvailable();

        uint256 amount = contributions[campaignId][msg.sender];
        if (amount == 0)                           revert NothingToRefund();
        if (refunded[campaignId][msg.sender])      revert AlreadyRefunded();

        refunded[campaignId][msg.sender] = true;

        (bool ok, ) = payable(msg.sender).call{value: amount}("");
        if (!ok) revert TransferFailed();

        emit Refunded(campaignId, msg.sender, amount);
    }

    // ------------------------------------------------------------------
    // Cancel — beneficiary or owner
    // ------------------------------------------------------------------

    function cancelCampaign(uint256 campaignId) external {
        Campaign storage c = _get(campaignId);
        if (msg.sender != c.beneficiary && msg.sender != owner()) {
            revert NotBeneficiaryOrOwner();
        }
        if (c.cancelled) revert CampaignAlreadyCancelled();
        c.cancelled = true;
        emit Cancelled(campaignId, msg.sender);
    }

    // ------------------------------------------------------------------
    // Edit narrative metadata — terms (mode/goal/deadline) stay immutable
    // ------------------------------------------------------------------

    function updateMetadata(
        uint256 campaignId,
        string calldata title,
        string calldata description,
        string calldata imageURI
    ) external {
        Campaign storage c = _get(campaignId);
        if (msg.sender != c.beneficiary) revert NotBeneficiary();
        if (bytes(title).length == 0)    revert EmptyTitle();
        c.title       = title;
        c.description = description;
        c.imageURI    = imageURI;
        emit MetadataUpdated(campaignId);
    }

    // ------------------------------------------------------------------
    // Views
    // ------------------------------------------------------------------

    function totalCampaigns() external view returns (uint256) {
        return _campaigns.length;
    }

    function getCampaign(uint256 id) external view returns (Campaign memory) {
        return _get(id);
    }

    function listCampaigns(uint256 offset, uint256 limit)
        external
        view
        returns (Campaign[] memory page)
    {
        uint256 n = _campaigns.length;
        if (offset >= n) return new Campaign[](0);
        uint256 end = offset + limit;
        if (end > n) end = n;
        uint256 len = end - offset;
        page = new Campaign[](len);
        for (uint256 i = 0; i < len; ++i) {
            page[i] = _campaigns[offset + i];
        }
    }

    function isRefundable(uint256 campaignId) external view returns (bool) {
        Campaign storage c = _get(campaignId);
        if (c.mode != CampaignMode.AllOrNothing) return false;
        return c.cancelled
            || (block.timestamp >= c.deadline && c.raised < c.goal);
    }

    function version() external pure returns (string memory) {
        return "ArcGive/1.0.0";
    }

    // ------------------------------------------------------------------
    // Internal
    // ------------------------------------------------------------------

    function _get(uint256 id) internal view returns (Campaign storage) {
        if (id >= _campaigns.length) revert CampaignNotFound();
        return _campaigns[id];
    }

    /// @dev Bare USDC sent to the contract is treated as a tip to the protocol.
    receive() external payable {
        accruedFees += msg.value;
    }
}
