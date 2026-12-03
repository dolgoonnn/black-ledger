// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

/// @title LotNotary
/// @notice Public notary for exchange coal lots. The exchange officer's decision on a lot is
///         sealed here: one record hash plus the hash of every document it was based on.
///         Nothing else lives on chain: no money, no document contents, no personal data.
/// @dev    Anyone can verify a document by looking up `DocumentSealed` logs by its hash.
///         A record can be sealed once. Only the operator (the exchange's relayer) may seal.
contract LotNotary {
    enum Decision { None, Release, Hold, Retest }

    struct Seal {
        uint64 sealedAt;
        Decision decision;
        string lotId;
    }

    address public immutable operator;
    mapping(bytes32 => Seal) private seals;

    event RecordSealed(bytes32 indexed recordHash, string lotId, Decision decision, uint256 documentCount);
    event DocumentSealed(bytes32 indexed documentHash, bytes32 indexed recordHash);

    error NotOperator();
    error AlreadySealed(bytes32 recordHash);
    error InvalidRecord();

    constructor(address operator_) {
        operator = operator_;
    }

    function seal(bytes32 recordHash, string calldata lotId, Decision decision, bytes32[] calldata documentHashes)
        external
    {
        if (msg.sender != operator) revert NotOperator();
        if (recordHash == bytes32(0) || decision == Decision.None || bytes(lotId).length == 0) {
            revert InvalidRecord();
        }
        if (seals[recordHash].sealedAt != 0) revert AlreadySealed(recordHash);

        seals[recordHash] = Seal(uint64(block.timestamp), decision, lotId);
        emit RecordSealed(recordHash, lotId, decision, documentHashes.length);
        for (uint256 i = 0; i < documentHashes.length; i++) {
            emit DocumentSealed(documentHashes[i], recordHash);
        }
    }

    function sealOf(bytes32 recordHash) external view returns (uint64 sealedAt, Decision decision, string memory lotId) {
        Seal storage s = seals[recordHash];
        return (s.sealedAt, s.decision, s.lotId);
    }
}
