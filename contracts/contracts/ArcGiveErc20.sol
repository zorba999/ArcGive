// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {IERC20}          from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20}       from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {Ownable}         from "@openzeppelin/contracts/access/Ownable.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {Pausable}        from "@openzeppelin/contracts/utils/Pausable.sol";

/// @title  ArcGiveErc20
/// @notice A USDC-flow-compatible donation marketplace for any ERC-20 token
///         on ARC. Deployed as a companion to the native-USDC ArcGive so
///         beneficiaries can run campaigns denominated in EURC, USYC, etc.
/// @dev    Same logic as ArcGive, but `donate` takes an explicit `amount`
///         and pulls via transferFrom; withdraw/refund use IERC20.transfer.
///         Beneficiaries must approve this contract for donations.
contract ArcGiveErc20 is Ownable, ReentrancyGuard, Pausable {
    using SafeERC20 for IERC20;

    enum CampaignMode { KeepWhatYouRaise, AllOrNothing }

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
    // Constants & immutable
    // ------------------------------------------------------------------

    uint256 public constant MAX_FEE_BPS  = 500;
    uint256 public constant BPS_DENOM    = 10_000;
    uint256 public constant MAX_GOAL     = 1e36;
    uint256 public constant MIN_DURATION = 1 hours;
    uint256 public constant MAX_DURATION = 365 days;

    IERC20  public immutable token;
    uint8   public immutable tokenDecimals;
    string  public           tokenSymbol;

    // ------------------------------------------------------------------
    // Storage
    // ------------------------------------------------------------------

    Campaign[] private _campaigns;
    mapping(uint256 => mapping(address => uint256)) public contributions;
    mapping(uint256 => mapping(address => bool))    public refunded;
    uint256 public feeBps;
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
    event Withdrawn(uint256 indexed id, address indexed beneficiary, uint256 grossAmount, uint256 fee);
    event Refunded(uint256 indexed id, address indexed donor, uint256 amount);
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

    // ------------------------------------------------------------------
    // Constructor
    // ------------------------------------------------------------------

    /// @param tokenAddress      ERC-20 token used for donations (e.g. EURC)
    /// @param tokenSymbol_      Human symbol cached for cheap on-chain reads
    /// @param tokenDecimals_    Token decimals cached for cheap on-chain reads
    /// @param initialOwner      Owner / fee recipient
    /// @param initialFeeBps     <= MAX_FEE_BPS
    constructor(
        IERC20  tokenAddress,
        string memory tokenSymbol_,
        uint8   tokenDecimals_,
        address initialOwner,
        uint256 initialFeeBps
    ) Ownable(initialOwner) {
        if (initialFeeBps > MAX_FEE_BPS) revert FeeTooHigh();
        token         = tokenAddress;
        tokenSymbol   = tokenSymbol_;
        tokenDecimals = tokenDecimals_;
        feeBps        = initialFeeBps;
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

    function sweepFees(address to) external onlyOwner nonReentrant {
        uint256 amount = accruedFees;
        if (amount == 0) revert NothingToWithdraw();
        accruedFees = 0;
        token.safeTransfer(to, amount);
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
    // Donate — donor must first approve(this, amount)
    // ------------------------------------------------------------------

    function donate(uint256 campaignId, uint256 amount, string calldata message)
        external
        whenNotPaused
        nonReentrant
    {
        if (amount == 0) revert ZeroAmount();
        Campaign storage c = _get(campaignId);
        if (c.cancelled)                   revert CampaignClosed();
        if (block.timestamp >= c.deadline) revert CampaignClosed();

        token.safeTransferFrom(msg.sender, address(this), amount);

        c.raised                                += amount;
        contributions[campaignId][msg.sender]   += amount;

        emit DonationReceived(campaignId, msg.sender, amount, message, block.timestamp);
    }

    // ------------------------------------------------------------------
    // Withdraw
    // ------------------------------------------------------------------

    function withdraw(uint256 campaignId) external nonReentrant {
        Campaign storage c = _get(campaignId);
        if (msg.sender != c.beneficiary) revert NotBeneficiary();

        if (c.mode == CampaignMode.AllOrNothing) {
            if (c.cancelled)                    revert CampaignClosed();
            if (block.timestamp < c.deadline)   revert CampaignStillActive();
            if (c.raised < c.goal)              revert GoalNotMet();
        }

        uint256 available = c.raised - c.withdrawn;
        if (available == 0) revert NothingToWithdraw();

        uint256 fee = (available * feeBps) / BPS_DENOM;
        uint256 net = available - fee;

        c.withdrawn  = c.raised;
        accruedFees += fee;

        token.safeTransfer(c.beneficiary, net);

        emit Withdrawn(campaignId, c.beneficiary, available, fee);
    }

    // ------------------------------------------------------------------
    // Refund
    // ------------------------------------------------------------------

    function refund(uint256 campaignId) external nonReentrant {
        Campaign storage c = _get(campaignId);
        if (c.mode != CampaignMode.AllOrNothing) revert WrongMode();

        bool refundOpen = c.cancelled
            || (block.timestamp >= c.deadline && c.raised < c.goal);
        if (!refundOpen) revert RefundNotAvailable();

        uint256 amount = contributions[campaignId][msg.sender];
        if (amount == 0)                      revert NothingToRefund();
        if (refunded[campaignId][msg.sender]) revert AlreadyRefunded();

        refunded[campaignId][msg.sender] = true;
        token.safeTransfer(msg.sender, amount);

        emit Refunded(campaignId, msg.sender, amount);
    }

    // ------------------------------------------------------------------
    // Cancel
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
    // Metadata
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
        return "ArcGiveErc20/1.0.0";
    }

    // ------------------------------------------------------------------
    // Internal
    // ------------------------------------------------------------------

    function _get(uint256 id) internal view returns (Campaign storage) {
        if (id >= _campaigns.length) revert CampaignNotFound();
        return _campaigns[id];
    }
}
