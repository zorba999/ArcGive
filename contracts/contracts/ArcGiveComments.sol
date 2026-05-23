// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

/// @title  ArcGiveComments
/// @notice A standalone comments contract for ArcGive. Anyone can post a
///         text comment on any campaign id. Comments live entirely in event
///         logs — no storage — keeping gas low and the contract immutable.
/// @dev    Spam is mitigated downstream (UI rate-limits and per-author hides),
///         not at the protocol layer. This contract intentionally has no
///         owner, no pause, and no editing — comments are permanent.
contract ArcGiveComments {
    event Posted(
        uint256 indexed campaignId,
        address indexed author,
        string  body,
        uint256 timestamp
    );

    error EmptyBody();
    error BodyTooLong();

    uint256 public constant MAX_BODY = 1024;

    function post(uint256 campaignId, string calldata body) external {
        uint256 len = bytes(body).length;
        if (len == 0)       revert EmptyBody();
        if (len > MAX_BODY) revert BodyTooLong();
        emit Posted(campaignId, msg.sender, body, block.timestamp);
    }

    function version() external pure returns (string memory) {
        return "ArcGiveComments/1.0.0";
    }
}
