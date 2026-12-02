// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {Test} from "forge-std/Test.sol";
import {BlackLedger, IERC20Min} from "../src/BlackLedger.sol";
import {TestUSDT} from "../src/TestUSDT.sol";

/// Parity fixtures: the same numbers are asserted in web/lib/domain/rules.test.ts.
contract BlackLedgerTest is Test {
    BlackLedger ledger;
    TestUSDT usdt;

    uint256 constant EXCHANGE_PK = 0xE1;
    uint256 constant MINE_PK = 0xA1;
    uint256 constant LAB_PK = 0xB1;
    uint256 constant BORDER_PK = 0xC1;
    uint256 constant BUYER_PK = 0xD1;
    uint256 constant STRANGER_PK = 0xF1;

    address exchange = vm.addr(EXCHANGE_PK);
    address mine = vm.addr(MINE_PK);
    address lab = vm.addr(LAB_PK);
    address border = vm.addr(BORDER_PK);
    address buyer = vm.addr(BUYER_PK);
    address treasury = makeAddr("treasury");
    address relayer = makeAddr("relayer");

    bytes32 constant LOT1 = "LOT-001";
    bytes32 constant LOT2 = "LOT-002";
    uint128 constant PRICE = 120_000_000; // 120 USDT/t
    uint64 constant QTY = 6_400_000; // kg

    function setUp() public {
        usdt = new TestUSDT();
        ledger = new BlackLedger(IERC20Min(address(usdt)), treasury);
        ledger.setParty(exchange, BlackLedger.Role.Exchange);
        ledger.setParty(mine, BlackLedger.Role.Mine);
        ledger.setParty(lab, BlackLedger.Role.Lab);
        ledger.setParty(border, BlackLedger.Role.Border);
        ledger.setParty(buyer, BlackLedger.Role.Buyer);
        usdt.mint(relayer, 10_000_000 * 1e6);
        vm.prank(relayer);
        usdt.approve(address(ledger), type(uint256).max);
    }

    // ------------------------------------------------------------ helpers

    function _spec() internal pure returns (BlackLedger.Spec memory) {
        return BlackLedger.Spec({ashMax: 900, sulfurMax: 90, moistureMax: 800, calorificMin: 5833, cokingMin: 75});
    }

    function _quality() internal pure returns (BlackLedger.Quality memory) {
        return BlackLedger.Quality({ash: 860, sulfur: 62, moisture: 690, calorific: 6120, coking: 82});
    }

    function _sign(uint256 pk, bytes32 structHash) internal view returns (bytes memory) {
        bytes32 digest = keccak256(abi.encodePacked("\x19\x01", ledger.DOMAIN_SEPARATOR(), structHash));
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(pk, digest);
        return abi.encodePacked(r, s, v);
    }

    function _trade(bytes32 id) internal view returns (BlackLedger.Trade memory) {
        return BlackLedger.Trade({
            lotId: id,
            seller: mine,
            buyer: buyer,
            quantityKg: QTY,
            priceMicroPerT: PRICE,
            spec: _spec(),
            docHash: keccak256(abi.encode(id, "trade"))
        });
    }

    function _tradeSig(uint256 pk, BlackLedger.Trade memory t) internal view returns (bytes memory) {
        bytes32 specHash = keccak256(
            abi.encode(
                ledger.SPEC_TYPEHASH(),
                t.spec.ashMax,
                t.spec.sulfurMax,
                t.spec.moistureMax,
                t.spec.calorificMin,
                t.spec.cokingMin
            )
        );
        return _sign(
            pk,
            keccak256(
                abi.encode(
                    ledger.TRADE_TYPEHASH(), t.lotId, t.seller, t.buyer, t.quantityKg, t.priceMicroPerT, specHash, t.docHash
                )
            )
        );
    }

    function _open(bytes32 id) internal {
        BlackLedger.Trade memory t = _trade(id);
        bytes memory sig = _tradeSig(EXCHANGE_PK, t);
        vm.prank(relayer);
        ledger.openLot(t, sig);
    }

    function _weight(uint256 pk, bytes32 id, BlackLedger.Step step, uint64 kg) internal {
        bytes32 doc = keccak256(abi.encode(id, step, kg));
        bytes memory sig = _sign(pk, keccak256(abi.encode(ledger.WEIGHT_TYPEHASH(), id, uint8(step), kg, doc)));
        ledger.recordWeight(id, step, kg, doc, sig);
    }

    function _assay(uint256 pk, bytes32 id, BlackLedger.Quality memory q) internal {
        bytes32 doc = keccak256(abi.encode(id, "assay"));
        bytes memory sig = _sign(
            pk,
            keccak256(
                abi.encode(ledger.ASSAY_TYPEHASH(), id, q.ash, q.sulfur, q.moisture, q.calorific, q.coking, doc)
            )
        );
        ledger.recordAssay(id, q, doc, sig);
    }

    // ------------------------------------------------------------ happy path

    function test_lot1_paysSellerRoyaltyAndRefund() public {
        _open(LOT1);
        assertEq(usdt.balanceOf(address(ledger)), 768_000 * 1e6);
        _weight(MINE_PK, LOT1, BlackLedger.Step.Load, 6_400_000);
        _assay(LAB_PK, LOT1, _quality());
        _weight(BORDER_PK, LOT1, BlackLedger.Step.Border, 6_392_000);

        vm.expectEmit(true, false, false, true);
        emit BlackLedger.Settled(LOT1, 766_560 * 1e6, 38_328 * 1e6, 728_232 * 1e6, 1_440 * 1e6);
        _weight(BUYER_PK, LOT1, BlackLedger.Step.Receive, 6_388_000);

        BlackLedger.Lot memory l = ledger.getLot(LOT1);
        assertEq(uint8(l.status), uint8(BlackLedger.Status.Paid));
        assertEq(usdt.balanceOf(mine), 728_232 * 1e6);
        assertEq(usdt.balanceOf(treasury), 38_328 * 1e6);
        assertEq(usdt.balanceOf(buyer), 1_440 * 1e6);
        assertEq(usdt.balanceOf(address(ledger)), 0);
        assertEq(ledger.getRecord(LOT1, BlackLedger.Step.Assay).signer, lab);
    }

    // ------------------------------------------------------------ holds

    function test_lot2_borderMismatchHoldsAndKeepsEscrow() public {
        _open(LOT2);
        _weight(MINE_PK, LOT2, BlackLedger.Step.Load, 6_400_000);
        _assay(LAB_PK, LOT2, _quality());

        vm.expectEmit(true, false, false, true);
        emit BlackLedger.LotHeld(LOT2, BlackLedger.Step.Border, BlackLedger.Hold.WeightBorder);
        _weight(BORDER_PK, LOT2, BlackLedger.Step.Border, 6_208_000);

        BlackLedger.Lot memory l = ledger.getLot(LOT2);
        assertEq(uint8(l.status), uint8(BlackLedger.Status.Held));
        assertEq(usdt.balanceOf(address(ledger)), 768_000 * 1e6);
        assertEq(usdt.balanceOf(mine), 0);

        bytes32 doc = keccak256("x");
        bytes memory sig = _sign(
            BUYER_PK, keccak256(abi.encode(ledger.WEIGHT_TYPEHASH(), LOT2, uint8(BlackLedger.Step.Receive), uint64(6_205_000), doc))
        );
        vm.expectRevert(abi.encodeWithSelector(BlackLedger.LotClosed.selector, BlackLedger.Status.Held));
        ledger.recordWeight(LOT2, BlackLedger.Step.Receive, 6_205_000, doc, sig);
    }

    function test_qualityFailHolds() public {
        _open(LOT1);
        _weight(MINE_PK, LOT1, BlackLedger.Step.Load, 6_400_000);
        BlackLedger.Quality memory q = _quality();
        q.ash = 940;
        _assay(LAB_PK, LOT1, q);
        assertEq(uint8(ledger.getLot(LOT1).hold), uint8(BlackLedger.Hold.Quality));
    }

    function test_buyerMismatchHolds() public {
        _open(LOT1);
        _weight(MINE_PK, LOT1, BlackLedger.Step.Load, 6_400_000);
        _assay(LAB_PK, LOT1, _quality());
        _weight(BORDER_PK, LOT1, BlackLedger.Step.Border, 6_392_000);
        _weight(BUYER_PK, LOT1, BlackLedger.Step.Receive, 6_300_000);
        assertEq(uint8(ledger.getLot(LOT1).hold), uint8(BlackLedger.Hold.WeightBuyer));
        assertEq(usdt.balanceOf(address(ledger)), 768_000 * 1e6);
    }

    // ------------------------------------------------------------ guards

    function test_rejectsWrongSigner() public {
        _open(LOT1);
        bytes32 doc = keccak256("w");
        uint64 kg = 6_400_000;
        // The lab can't sign the mine weight.
        bytes memory sig =
            _sign(LAB_PK, keccak256(abi.encode(ledger.WEIGHT_TYPEHASH(), LOT1, uint8(BlackLedger.Step.Load), kg, doc)));
        vm.expectRevert(abi.encodeWithSelector(BlackLedger.WrongSigner.selector, BlackLedger.Step.Load, lab));
        ledger.recordWeight(LOT1, BlackLedger.Step.Load, kg, doc, sig);
    }

    function test_rejectsTamperedValue() public {
        _open(LOT1);
        bytes32 doc = keccak256("w");
        bytes memory sig = _sign(
            MINE_PK, keccak256(abi.encode(ledger.WEIGHT_TYPEHASH(), LOT1, uint8(BlackLedger.Step.Load), uint64(6_400_000), doc))
        );
        // Relayer submits a different weight with the mine's signature: recovers a random address.
        vm.expectRevert();
        ledger.recordWeight(LOT1, BlackLedger.Step.Load, 6_000_000, doc, sig);
    }

    function test_rejectsOutOfOrderAndReplay() public {
        _open(LOT1);
        bytes32 doc = keccak256("b");
        uint64 kg = 6_400_000;
        bytes memory sig =
            _sign(BORDER_PK, keccak256(abi.encode(ledger.WEIGHT_TYPEHASH(), LOT1, uint8(BlackLedger.Step.Border), kg, doc)));
        vm.expectRevert(
            abi.encodeWithSelector(BlackLedger.OutOfOrder.selector, BlackLedger.Step.Load, BlackLedger.Step.Border)
        );
        ledger.recordWeight(LOT1, BlackLedger.Step.Border, kg, doc, sig);

        // Replaying the mine's own signed weight after it was recorded fails on order.
        bytes32 loadDoc = keccak256("load");
        bytes memory loadSig =
            _sign(MINE_PK, keccak256(abi.encode(ledger.WEIGHT_TYPEHASH(), LOT1, uint8(BlackLedger.Step.Load), kg, loadDoc)));
        ledger.recordWeight(LOT1, BlackLedger.Step.Load, kg, loadDoc, loadSig);
        vm.expectRevert(
            abi.encodeWithSelector(BlackLedger.OutOfOrder.selector, BlackLedger.Step.Assay, BlackLedger.Step.Load)
        );
        ledger.recordWeight(LOT1, BlackLedger.Step.Load, kg, loadDoc, loadSig);
    }

    function test_openLotGuards() public {
        BlackLedger.Trade memory t = _trade(LOT1);
        bytes memory bad = _tradeSig(STRANGER_PK, t);
        vm.expectRevert(abi.encodeWithSelector(BlackLedger.WrongSigner.selector, BlackLedger.Step.Trade, vm.addr(STRANGER_PK)));
        vm.prank(relayer);
        ledger.openLot(t, bad);

        _open(LOT1);
        bytes memory sig = _tradeSig(EXCHANGE_PK, t);
        vm.expectRevert(BlackLedger.LotExists.selector);
        vm.prank(relayer);
        ledger.openLot(t, sig);
    }

    function test_onlyRegistrarSetsParties() public {
        vm.prank(relayer);
        vm.expectRevert(BlackLedger.NotRegistrar.selector);
        ledger.setParty(relayer, BlackLedger.Role.Lab);
    }

    function test_findDocumentFirstUseWins() public {
        _open(LOT1);
        BlackLedger.Trade memory t = _trade(LOT1);
        (BlackLedger.DocRef memory ref, BlackLedger.Record memory rec) = ledger.findDocument(t.docHash);
        assertEq(ref.lotId, LOT1);
        assertEq(uint8(ref.step), uint8(BlackLedger.Step.Trade));
        assertEq(rec.signer, exchange);
        (ref,) = ledger.findDocument(keccak256("unknown"));
        assertEq(ref.lotId, bytes32(0));
    }

    // ------------------------------------------------------------ pure parity

    function test_parity_tolerance() public view {
        assertTrue(ledger.withinTolerance(6_392_000, 6_400_000));
        assertTrue(ledger.withinTolerance(6_388_000, 6_392_000));
        assertFalse(ledger.withinTolerance(6_208_000, 6_400_000));
        assertTrue(ledger.withinTolerance(6_368_000, 6_400_000));
        assertFalse(ledger.withinTolerance(6_367_999, 6_400_000));
        assertTrue(ledger.withinTolerance(6_432_000, 6_400_000));
        assertFalse(ledger.withinTolerance(6_432_001, 6_400_000));
    }

    function test_parity_payout() public view {
        (uint256 v, uint256 r, uint256 s, uint256 f) = ledger.payout(6_400_000, 120_000_000, 6_388_000);
        assertEq(v, 766_560_000_000);
        assertEq(r, 38_328_000_000);
        assertEq(s, 728_232_000_000);
        assertEq(f, 1_440_000_000);
        (v,,, f) = ledger.payout(6_400_000, 120_000_000, 6_420_000);
        assertEq(v, 768_000_000_000);
        assertEq(f, 0);
    }

    function testFuzz_payoutConserves(uint64 qty, uint64 price, uint64 buyerKg) public view {
        qty = uint64(bound(qty, 1, 1e9));
        price = uint64(bound(price, 1, 1e12));
        (uint256 v, uint256 r, uint256 s, uint256 f) = ledger.payout(qty, price, buyerKg);
        assertEq(r + s + f, (uint256(qty) * price) / 1000);
        assertEq(r + s, v);
    }
}
