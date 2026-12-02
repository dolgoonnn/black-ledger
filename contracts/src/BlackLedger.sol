// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

interface IERC20Min {
    function transfer(address to, uint256 value) external returns (bool);
    function transferFrom(address from, address to, uint256 value) external returns (bool);
}

/// @title BlackLedger
/// @notice One record per coal lot. Each party signs only its own claim (EIP-712); a relayer
///         submits it. Weights and quality are checked against the trade terms. If everything
///         matches, escrowed USDT is released to the seller and the royalty (АМНАТ, 5 %) to the
///         treasury. On any mismatch the lot is held and the escrow stays put.
/// @dev    Documents stay off-chain; only their hashes are recorded. Integer encoding:
///         weights in kg, money in micro-USDT, percentages x100. Must match web/lib/domain/rules.ts.
contract BlackLedger {
    enum Role { None, Exchange, Mine, Lab, Border, Buyer }
    enum Step { None, Trade, Load, Assay, Border, Receive }
    enum Status { None, InProgress, Paid, Held }
    enum Hold { None, Quality, WeightBorder, WeightBuyer }

    uint256 public constant TOLERANCE_BPS = 50; // 0.5 %
    uint256 public constant ROYALTY_BPS = 500; // 5 %
    uint256 private constant BPS = 10_000;

    struct Spec {
        uint32 ashMax;
        uint32 sulfurMax;
        uint32 moistureMax;
        uint32 calorificMin;
        uint32 cokingMin;
    }

    struct Quality {
        uint32 ash;
        uint32 sulfur;
        uint32 moisture;
        uint32 calorific;
        uint32 coking;
    }

    struct Trade {
        bytes32 lotId;
        address seller;
        address buyer;
        uint64 quantityKg;
        uint128 priceMicroPerT;
        Spec spec;
        bytes32 docHash;
    }

    struct Lot {
        address seller;
        address buyer;
        uint64 quantityKg;
        uint128 priceMicroPerT;
        uint128 escrow;
        uint64 mineKg;
        uint64 borderKg;
        uint64 buyerKg;
        Step lastStep;
        Status status;
        Hold hold;
        Spec spec;
        Quality quality;
    }

    struct Record {
        address signer;
        uint64 at;
        bytes32 docHash;
    }

    struct DocRef {
        bytes32 lotId;
        Step step;
    }

    bytes32 public constant SPEC_TYPEHASH =
        keccak256("Spec(uint32 ashMax,uint32 sulfurMax,uint32 moistureMax,uint32 calorificMin,uint32 cokingMin)");
    bytes32 public constant TRADE_TYPEHASH = keccak256(
        "Trade(bytes32 lotId,address seller,address buyer,uint64 quantityKg,uint128 priceMicroPerT,Spec spec,bytes32 docHash)"
        "Spec(uint32 ashMax,uint32 sulfurMax,uint32 moistureMax,uint32 calorificMin,uint32 cokingMin)"
    );
    bytes32 public constant WEIGHT_TYPEHASH = keccak256("Weight(bytes32 lotId,uint8 step,uint64 kg,bytes32 docHash)");
    bytes32 public constant ASSAY_TYPEHASH = keccak256(
        "Assay(bytes32 lotId,uint32 ash,uint32 sulfur,uint32 moisture,uint32 calorific,uint32 coking,bytes32 docHash)"
    );

    bytes32 public immutable DOMAIN_SEPARATOR;
    IERC20Min public immutable token;
    address public immutable registrar;
    address public immutable treasury;

    mapping(address => Role) public roleOf;
    mapping(bytes32 => Lot) private lots;
    mapping(bytes32 => mapping(Step => Record)) private records;
    mapping(bytes32 => DocRef) private docs;
    bytes32[] public lotIds;

    event PartySet(address indexed party, Role role);
    event LotOpened(bytes32 indexed lotId, address seller, address buyer, uint64 quantityKg, uint128 priceMicroPerT, uint128 escrow);
    event StepRecorded(bytes32 indexed lotId, Step indexed step, address indexed signer, bytes32 docHash);
    event Settled(bytes32 indexed lotId, uint256 value, uint256 royalty, uint256 toSeller, uint256 refund);
    event LotHeld(bytes32 indexed lotId, Step step, Hold reason);

    error NotRegistrar();
    error BadSignature();
    error WrongSigner(Step step, address signer);
    error LotExists();
    error UnknownLot();
    error OutOfOrder(Step expected, Step got);
    error LotClosed(Status status);
    error InvalidValue();
    error TransferFailed();

    constructor(IERC20Min token_, address treasury_) {
        token = token_;
        treasury = treasury_;
        registrar = msg.sender;
        DOMAIN_SEPARATOR = keccak256(
            abi.encode(
                keccak256("EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)"),
                keccak256("BlackLedger"),
                keccak256("1"),
                block.chainid,
                address(this)
            )
        );
    }

    // ---------------------------------------------------------------- registry

    function setParty(address party, Role role) external {
        if (msg.sender != registrar) revert NotRegistrar();
        roleOf[party] = role;
        emit PartySet(party, role);
    }

    // ---------------------------------------------------------------- steps

    /// @notice Step 1. The exchange signs the trade; the caller funds the escrow.
    function openLot(Trade calldata t, bytes calldata sig) external {
        address signer = _recover(_hashTrade(t), sig);
        if (roleOf[signer] != Role.Exchange) revert WrongSigner(Step.Trade, signer);
        if (lots[t.lotId].status != Status.None) revert LotExists();
        if (roleOf[t.seller] != Role.Mine || roleOf[t.buyer] != Role.Buyer) revert InvalidValue();
        if (t.quantityKg == 0 || t.priceMicroPerT == 0) revert InvalidValue();

        uint256 escrow = (uint256(t.quantityKg) * t.priceMicroPerT) / 1000;
        Lot storage l = lots[t.lotId];
        l.seller = t.seller;
        l.buyer = t.buyer;
        l.quantityKg = t.quantityKg;
        l.priceMicroPerT = t.priceMicroPerT;
        l.escrow = uint128(escrow);
        l.spec = t.spec;
        l.status = Status.InProgress;
        l.lastStep = Step.Trade;
        lotIds.push(t.lotId);

        _record(t.lotId, Step.Trade, signer, t.docHash);
        emit LotOpened(t.lotId, t.seller, t.buyer, t.quantityKg, t.priceMicroPerT, uint128(escrow));
        if (!token.transferFrom(msg.sender, address(this), escrow)) revert TransferFailed();
    }

    /// @notice Steps 2, 4, 5: mine, border and buyer weights.
    function recordWeight(bytes32 lotId, Step step, uint64 kg, bytes32 docHash, bytes calldata sig) external {
        if (step != Step.Load && step != Step.Border && step != Step.Receive) revert InvalidValue();
        if (kg == 0) revert InvalidValue();
        Lot storage l = _open(lotId, step);
        address signer = _recover(
            keccak256(abi.encode(WEIGHT_TYPEHASH, lotId, uint8(step), kg, docHash)), sig
        );
        bool ok = step == Step.Load
            ? signer == l.seller
            : step == Step.Receive ? signer == l.buyer : roleOf[signer] == Role.Border;
        if (!ok) revert WrongSigner(step, signer);

        if (step == Step.Load) l.mineKg = kg;
        else if (step == Step.Border) l.borderKg = kg;
        else l.buyerKg = kg;
        l.lastStep = step;
        _record(lotId, step, signer, docHash);
        _evaluate(lotId, l);
    }

    /// @notice Step 3: accredited lab quality result.
    function recordAssay(bytes32 lotId, Quality calldata q, bytes32 docHash, bytes calldata sig) external {
        Lot storage l = _open(lotId, Step.Assay);
        address signer = _recover(
            keccak256(abi.encode(ASSAY_TYPEHASH, lotId, q.ash, q.sulfur, q.moisture, q.calorific, q.coking, docHash)),
            sig
        );
        if (roleOf[signer] != Role.Lab) revert WrongSigner(Step.Assay, signer);
        l.quality = q;
        l.lastStep = Step.Assay;
        _record(lotId, Step.Assay, signer, docHash);
        _evaluate(lotId, l);
    }

    // ---------------------------------------------------------------- views

    function getLot(bytes32 lotId) external view returns (Lot memory) {
        return lots[lotId];
    }

    function getRecord(bytes32 lotId, Step step) external view returns (Record memory) {
        return records[lotId][step];
    }

    function findDocument(bytes32 docHash) external view returns (DocRef memory ref, Record memory rec) {
        ref = docs[docHash];
        if (ref.lotId != bytes32(0)) rec = records[ref.lotId][ref.step];
    }

    function lotCount() external view returns (uint256) {
        return lotIds.length;
    }

    function withinTolerance(uint256 actualKg, uint256 referenceKg) public pure returns (bool) {
        uint256 diff = actualKg > referenceKg ? actualKg - referenceKg : referenceKg - actualKg;
        return diff * BPS <= TOLERANCE_BPS * referenceKg;
    }

    function qualityPasses(Spec memory s, Quality memory q) public pure returns (bool) {
        return q.ash <= s.ashMax && q.sulfur <= s.sulfurMax && q.moisture <= s.moistureMax
            && q.calorific >= s.calorificMin && q.coking >= s.cokingMin;
    }

    function payout(uint256 quantityKg, uint256 priceMicroPerT, uint256 buyerKg)
        public
        pure
        returns (uint256 value, uint256 royalty, uint256 toSeller, uint256 refund)
    {
        uint256 escrow = (quantityKg * priceMicroPerT) / 1000;
        uint256 delivered = buyerKg < quantityKg ? buyerKg : quantityKg;
        value = (delivered * priceMicroPerT) / 1000;
        royalty = (value * ROYALTY_BPS) / BPS;
        toSeller = value - royalty;
        refund = escrow - value;
    }

    // ---------------------------------------------------------------- internals

    function _open(bytes32 lotId, Step step) private view returns (Lot storage l) {
        l = lots[lotId];
        if (l.status == Status.None) revert UnknownLot();
        if (l.status != Status.InProgress) revert LotClosed(l.status);
        Step expected = Step(uint8(l.lastStep) + 1);
        if (step != expected) revert OutOfOrder(expected, step);
    }

    function _record(bytes32 lotId, Step step, address signer, bytes32 docHash) private {
        records[lotId][step] = Record(signer, uint64(block.timestamp), docHash);
        // First use wins: the same document hash can't be re-attributed to another lot or step.
        if (docHash != bytes32(0) && docs[docHash].lotId == bytes32(0)) docs[docHash] = DocRef(lotId, step);
        emit StepRecorded(lotId, step, signer, docHash);
    }

    function _evaluate(bytes32 lotId, Lot storage l) private {
        Step s = l.lastStep;
        if (s == Step.Assay && !qualityPasses(l.spec, l.quality)) return _hold(lotId, l, Hold.Quality);
        if (s == Step.Border && !withinTolerance(l.borderKg, l.mineKg)) return _hold(lotId, l, Hold.WeightBorder);
        if (s == Step.Receive) {
            if (!withinTolerance(l.buyerKg, l.borderKg)) return _hold(lotId, l, Hold.WeightBuyer);
            _settle(lotId, l);
        }
    }

    function _hold(bytes32 lotId, Lot storage l, Hold reason) private {
        l.status = Status.Held;
        l.hold = reason;
        emit LotHeld(lotId, l.lastStep, reason);
    }

    function _settle(bytes32 lotId, Lot storage l) private {
        (uint256 value, uint256 royalty, uint256 toSeller, uint256 refund) =
            payout(l.quantityKg, l.priceMicroPerT, l.buyerKg);
        l.status = Status.Paid;
        l.escrow = 0;
        emit Settled(lotId, value, royalty, toSeller, refund);
        if (!token.transfer(l.seller, toSeller)) revert TransferFailed();
        if (royalty > 0 && !token.transfer(treasury, royalty)) revert TransferFailed();
        if (refund > 0 && !token.transfer(l.buyer, refund)) revert TransferFailed();
    }

    function _hashTrade(Trade calldata t) private pure returns (bytes32) {
        bytes32 specHash = keccak256(
            abi.encode(
                SPEC_TYPEHASH, t.spec.ashMax, t.spec.sulfurMax, t.spec.moistureMax, t.spec.calorificMin, t.spec.cokingMin
            )
        );
        return keccak256(
            abi.encode(TRADE_TYPEHASH, t.lotId, t.seller, t.buyer, t.quantityKg, t.priceMicroPerT, specHash, t.docHash)
        );
    }

    function _recover(bytes32 structHash, bytes calldata sig) private view returns (address signer) {
        if (sig.length != 65) revert BadSignature();
        bytes32 digest = keccak256(abi.encodePacked("\x19\x01", DOMAIN_SEPARATOR, structHash));
        bytes32 r = bytes32(sig[0:32]);
        bytes32 s = bytes32(sig[32:64]);
        uint8 v = uint8(sig[64]);
        // Reject malleable signatures (EIP-2).
        if (uint256(s) > 0x7FFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF5D576E7357A4501DDFE92F46681B20A0) revert BadSignature();
        if (v != 27 && v != 28) revert BadSignature();
        signer = ecrecover(digest, v, r, s);
        if (signer == address(0)) revert BadSignature();
    }
}
