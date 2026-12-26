// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {euint64, externalEuint64} from "@fhevm/solidity/lib/FHE.sol";
import {SealedAsset} from "src/SealedAsset.sol";
import {SealedBase} from "test/SealedBase.sol";
import {MockPortal, MockUSD} from "test/mocks/Mocks.sol";

contract SealedAssetTest is SealedBase {
    SealedAsset internal cash;
    address internal alice = makeAddr("alice");

    function setUp() public override {
        super.setUp();
        MockUSD usd_ = new MockUSD();
        portal = address(new MockPortal(address(usd_)));
        _deploy(address(usd_));
        cash = factory.cashOf(address(0));
        vm.prank(alice);
        cash.wrap{value: 5 ether}(alice, 5e9);
    }

    function _salt() internal pure override returns (bytes32) {
        return 0;
    }

    function _request(uint64 amount) internal returns (bytes32 id) {
        (externalEuint64 input, bytes memory proof) = encryptUint64(amount, address(cash), alice);
        vm.prank(alice);
        return cash.unwrap(alice, input, proof);
    }

    function test_metadata() public view {
        assertEq(cash.symbol(), "sBNB");
        assertEq(cash.name(), "Sealed BNB");
        assertEq(cash.decimals(), 9);
    }

    function test_wrap_needsTheExactValue() public {
        vm.expectRevert(SealedAsset.WrongValue.selector);
        cash.wrap{value: 1 ether}(alice, 2e9);
        SealedAsset usdCash = factory.cashOf(usd);
        MockUSD(usd).mint(address(this), 10 ether);
        MockUSD(usd).approve(address(usdCash), 10 ether);
        vm.expectRevert(SealedAsset.WrongValue.selector);
        usdCash.wrap{value: 1}(alice, 10e6);
        usdCash.wrap(alice, 10e6);
        assertEq(_balance(usdCash, "alice"), 10e6);
    }

    function test_unwrap_partial() public {
        bytes32 id = _request(2e9);
        assertEq(_balance(cash, "alice"), 3e9);
        (uint64 clear, bytes memory proof) = decryptPublicWithSignatures(euint64.wrap(id));
        cash.finalizeUnwrap(id, clear, proof);
        assertEq(alice.balance, 97 ether);
        vm.expectRevert(SealedAsset.UnknownUnwrap.selector);
        cash.finalizeUnwrap(id, clear, proof);
    }

    function test_unwrap_moreThanTheBalancePaysZero() public {
        bytes32 id = _request(6e9);
        (uint64 clear, bytes memory proof) = decryptPublicWithSignatures(euint64.wrap(id));
        assertEq(clear, 0);
        cash.finalizeUnwrap(id, clear, proof);
        assertEq(_balance(cash, "alice"), 5e9);
    }

    function test_unwrap_forgedAmountIsRejected() public {
        bytes32 id = _request(2e9);
        (, bytes memory proof) = decryptPublicWithSignatures(euint64.wrap(id));
        vm.expectRevert();
        cash.finalizeUnwrap(id, 5e9, proof);
    }

    function test_unwrap_canBeTakenBackWhenNoProofComes() public {
        bytes32 id = _request(2e9);
        assertEq(cash.openUnwraps(alice).length, 1);
        assertEq(cash.openUnwraps(alice)[0], id);
        (uint64 clear, bytes memory proof) = decryptPublicWithSignatures(euint64.wrap(id));
        vm.prank(alice);
        vm.expectRevert(SealedAsset.TooEarly.selector);
        cash.cancelUnwrap(id);
        vm.warp(block.timestamp + 1 days);
        vm.expectRevert(SealedAsset.NotOwner.selector);
        cash.cancelUnwrap(id);
        vm.prank(alice);
        cash.cancelUnwrap(id);
        assertEq(cash.openUnwraps(alice).length, 0);
        assertEq(_balance(cash, "alice"), 5e9);
        vm.expectRevert(SealedAsset.UnknownUnwrap.selector);
        cash.finalizeUnwrap(id, clear, proof);
        vm.prank(alice);
        vm.expectRevert(SealedAsset.UnknownUnwrap.selector);
        cash.cancelUnwrap(id);
    }

    function test_transfer_isEncrypted() public {
        (externalEuint64 input, bytes memory proof) = encryptUint64(1e9, address(cash), alice);
        vm.prank(alice);
        cash.confidentialTransfer(makeAddr("bob"), input, proof);
        assertEq(_balance(cash, "bob"), 1e9);
        assertEq(_balance(cash, "alice"), 4e9);
    }

    /// Anyone can mint the test dollar. Filling the encrypted supply must not make later wraps vanish.
    function test_wrap_refusesInsteadOfMintingNothingWhenTheSupplyIsFull() public {
        SealedAsset usdCash = factory.cashOf(usd);
        address whale = makeAddr("whale");
        uint256 all = uint256(type(uint64).max) * 1e12;
        MockUSD(usd).mint(whale, all);
        vm.startPrank(whale);
        MockUSD(usd).approve(address(usdCash), all);
        usdCash.wrap(whale, type(uint64).max);
        vm.stopPrank();

        MockUSD(usd).mint(alice, 10 ether);
        vm.startPrank(alice);
        MockUSD(usd).approve(address(usdCash), 10 ether);
        vm.expectRevert(SealedAsset.WrongValue.selector);
        usdCash.wrap(alice, 10e6);
        vm.stopPrank();
        assertEq(MockUSD(usd).balanceOf(alice), 10 ether, "the money stays with its owner");
    }
}
