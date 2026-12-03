// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {Test} from "forge-std/Test.sol";
import {LotNotary} from "../src/LotNotary.sol";

contract LotNotaryTest is Test {
    LotNotary notary;
    address op = address(0xA11CE);

    event RecordSealed(bytes32 indexed recordHash, string lotId, LotNotary.Decision decision, uint256 documentCount);
    event DocumentSealed(bytes32 indexed documentHash, bytes32 indexed recordHash);

    function setUp() public {
        notary = new LotNotary(op);
    }

    function _docs() internal pure returns (bytes32[] memory d) {
        d = new bytes32[](2);
        d[0] = keccak256("terminal.pdf");
        d[1] = keccak256("customs.pdf");
    }

    function test_sealStoresAndEmits() public {
        bytes32 rec = keccak256("record");
        bytes32[] memory d = _docs();
        vm.warp(1_700_000_000);
        vm.expectEmit(true, false, false, true);
        emit RecordSealed(rec, "MSE-2026-1187", LotNotary.Decision.Hold, 2);
        vm.expectEmit(true, true, false, false);
        emit DocumentSealed(d[0], rec);
        vm.expectEmit(true, true, false, false);
        emit DocumentSealed(d[1], rec);
        vm.prank(op);
        notary.seal(rec, "MSE-2026-1187", LotNotary.Decision.Hold, d);

        (uint64 at, LotNotary.Decision dec, string memory lot) = notary.sealOf(rec);
        assertEq(at, 1_700_000_000);
        assertEq(uint8(dec), uint8(LotNotary.Decision.Hold));
        assertEq(lot, "MSE-2026-1187");
    }

    function test_onlyOperator() public {
        vm.expectRevert(LotNotary.NotOperator.selector);
        notary.seal(keccak256("r"), "L", LotNotary.Decision.Release, _docs());
    }

    function test_cannotResealOrBackdate() public {
        bytes32 rec = keccak256("r");
        vm.startPrank(op);
        notary.seal(rec, "L", LotNotary.Decision.Release, _docs());
        vm.expectRevert(abi.encodeWithSelector(LotNotary.AlreadySealed.selector, rec));
        notary.seal(rec, "L", LotNotary.Decision.Hold, _docs());
        vm.stopPrank();
    }

    function test_rejectsEmptyRecord() public {
        vm.startPrank(op);
        vm.expectRevert(LotNotary.InvalidRecord.selector);
        notary.seal(bytes32(0), "L", LotNotary.Decision.Release, _docs());
        vm.expectRevert(LotNotary.InvalidRecord.selector);
        notary.seal(keccak256("r"), "", LotNotary.Decision.Release, _docs());
        vm.expectRevert(LotNotary.InvalidRecord.selector);
        notary.seal(keccak256("r"), "L", LotNotary.Decision.None, _docs());
        vm.stopPrank();
    }

    function testFuzz_unknownRecordIsEmpty(bytes32 rec) public view {
        (uint64 at,,) = notary.sealOf(rec);
        assertEq(at, 0);
    }
}
