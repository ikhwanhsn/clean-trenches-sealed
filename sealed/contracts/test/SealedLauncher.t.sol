// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {euint64, externalEuint64} from "@fhevm/solidity/lib/FHE.sol";
import {SealedAsset} from "src/SealedAsset.sol";
import {SealedConfig, SealedLauncher} from "src/SealedLauncher.sol";
import {SealedLauncherFactory} from "src/SealedLauncherFactory.sol";
import {SealedBase} from "test/SealedBase.sol";
import {AwkwardWallet, MockPortal, MockToken, MockUSD} from "test/mocks/Mocks.sol";

contract SealedLauncherTest is SealedBase {
    uint256 internal saltCounter;

    function setUp() public override {
        super.setUp();
        MockUSD usd_ = new MockUSD();
        portal = address(new MockPortal(address(usd_)));
        _deploy(address(usd_));
    }

    function _salt() internal override returns (bytes32) {
        return bytes32(++saltCounter);
    }

    // ───────────────────────────── the launch ────────────────────────────

    function test_launch_onePriceForEveryone() public {
        SealedLauncher l = _create(_bnbConfig());
        _sealMany(l, _three(1.5e9, 0.9e9, 0.3e9));
        assertEq(address(l).balance, 6 ether, "three identical envelopes");

        _close(l);
        assertEq(_finalize(l), 2.7e9);
        assertEq(uint8(l.phase()), uint8(SealedLauncher.Phase.Launched));
        assertEq(l.pool().balance, 2.673 ether, "total minus the 1% fee opens the pool");
        assertEq(treasury.balance, 0.027 ether);

        l.claim(_accounts(3));
        assertEq(_balance(l.shares(), "alice"), uint256(SHARES) * 15 / 27);
        assertEq(_balance(l.shares(), "bob"), uint256(SHARES) * 9 / 27);
        assertEq(_balance(l.shares(), "carol"), uint256(SHARES) * 3 / 27);
        assertEq(_balance(l.cash(), "alice"), 0.5e9);
        assertEq(_balance(l.cash(), "bob"), 1.1e9);
        assertEq(_balance(l.cash(), "carol"), 1.7e9);
        assertEq(address(l).balance, 0, "nothing stays behind");

        assertEq(_unwrapAll(l.cash(), "alice"), 0.5e9);
        assertEq(makeAddr("alice").balance, 98.5 ether);
        _unwrapAll(l.shares(), "alice");
        assertEq(MockToken(l.token()).balanceOf(makeAddr("alice")), uint256(SHARES) * 15 / 27 * 1e12);
    }

    function test_launch_overTheMaximum_everyoneKeepsTheSameFraction() public {
        SealedLauncher l = _create(_usdConfig());
        _sealMany(l, _three(1_000 * USD, 1_000 * USD, 500 * USD));
        _close(l);
        assertEq(_finalize(l), 2_500 * USD);
        assertEq(l.poolUsed(), 2_000 * USD, "the pool takes the maximum only");
        assertEq(MockUSD(usd).balanceOf(l.pool()), 1_980 ether);
        l.claim(_accounts(3));
        assertEq(_balance(l.shares(), "alice"), uint256(SHARES) * 2 / 5);
        assertEq(_balance(l.cash(), "alice"), 200 * USD - 1);
        assertEq(_balance(l.cash(), "carol"), 600 * USD - 1);
        assertEq(MockUSD(usd).balanceOf(address(l)), 0);
    }

    /// Tokens and change handed out never exceed what exists, whatever people seal and whatever the maximum is.
    function testFuzz_payoutsAreFullyBacked(uint64[4] memory amounts, uint64 max_, uint64 creatorDep) public {
        SealedConfig memory c = _usdConfig();
        c.maxRaise = uint64(bound(max_, c.minRaise, 5_000 * USD));
        c.creatorDeposit = uint64(bound(creatorDep, 0, c.envelope));
        c.creatorLock = 1 days;
        MockUSD(usd).mint(creator, 1_000 ether);
        vm.prank(creator);
        MockUSD(usd).approve(address(factory), type(uint256).max);
        SealedLauncher l = _create(c);
        uint256 sum = c.creatorDeposit;
        for (uint256 i; i < 4; ++i) {
            amounts[i] = uint64(bound(amounts[i], c.envelope / 100, c.envelope));
            sum += amounts[i];
            _seal(l, names[i], amounts[i]);
        }
        _close(l);
        uint64 clear = _finalize(l);
        assertEq(clear, sum >= c.minRaise ? sum : 0);
        if (clear == 0) {
            l.refund(_accounts(4));
            l.refund(_one(creator));
            assertEq(MockUSD(usd).balanceOf(address(l)), 0);
            return;
        }

        // Zama's compute limit fits three payouts in one transaction when the raise is over its maximum, not four.
        l.claim(_accounts(3));
        l.claim(_one(makeAddr(names[3])));
        uint256 shares;
        uint256 change;
        for (uint256 i; i < 4; ++i) {
            shares += _balance(l.shares(), names[i]);
            change += _balance(l.cash(), names[i]);
            assertEq(_balance(l.shares(), names[i]), uint256(amounts[i]) * SHARES / clear);
        }
        assertLe(shares * 1e12, MockToken(l.token()).balanceOf(address(l.shares())));
        assertLe(change * 1e12, MockUSD(usd).balanceOf(address(l.cash())));
        assertApproxEqAbs(change * 1e12, MockUSD(usd).balanceOf(address(l.cash())), 8 * 1e12, "dust only");
        if (c.creatorDeposit > 0) {
            vm.warp(l.creatorUnlockTime());
            l.claimCreator();
        }
        assertEq(MockUSD(usd).balanceOf(address(l)), 0);
        assertEq(MockToken(l.token()).balanceOf(address(l)), 0);
    }

    /// Launches with the same quote share one cash token. Whatever each of them does, everyone can take all of it out.
    function testFuzz_twoLaunchesShareTheCashToken(uint64[6] memory amounts, uint64 again, uint64 max_) public {
        SealedConfig memory c = _usdConfig();
        c.maxRaise = uint64(bound(max_, c.minRaise, 3_000 * USD));
        SealedLauncher one = _create(c);
        c.salt = _salt();
        SealedLauncher two = _create(c);
        for (uint256 i; i < 3; ++i) {
            _seal(one, names[i], amounts[i]);
            _seal(two, names[i], uint64(bound(amounts[i + 3], 0, c.envelope)));
        }
        _seal(two, names[0], uint64(bound(again, 0, c.envelope)));
        vm.warp(one.endTime());
        SealedLauncher[2] memory both = [one, two];
        for (uint256 i; i < 2; ++i) {
            both[i].close();
            if (_finalize(both[i]) == 0) both[i].refund(_accounts(3));
            else both[i].claim(_accounts(3));
            assertEq(MockUSD(usd).balanceOf(address(both[i])), 0);
        }
        SealedAsset cash = one.cash();
        for (uint256 i; i < 3; ++i) {
            if (_balance(cash, names[i]) > 0) _unwrapAll(cash, names[i]);
        }
        assertLe(MockUSD(usd).balanceOf(address(cash)), 12 * 1e12, "dust only");
    }

    // ───────────────────────────── what stays hidden ─────────────────────

    function test_privacy_everyDepositLooksTheSame() public {
        SealedLauncher l = _create(_bnbConfig());
        vm.recordLogs();
        _seal(l, "alice", 2 * BNB);
        uint256 afterAlice = address(l).balance;
        _seal(l, "bob", 0.02e9);
        assertEq(address(l).balance - afterAlice, afterAlice, "same public amount for the most and the least");
    }

    function test_privacy_onlyTheOwnerDecrypts() public {
        SealedLauncher l = _create(_bnbConfig());
        _sealMany(l, _three(1.5e9, 0.9e9, 0.3e9));
        assertEq(this.decryptAs(l.sealedAmountOf(makeAddr("alice")), address(l), "alice"), 1.5e9);
        euint64 handle = l.sealedAmountOf(makeAddr("alice"));
        vm.expectRevert();
        this.decryptAs(handle, address(l), "bob");
        vm.expectRevert();
        this.decryptAs(handle, address(l), "creator");
        vm.expectRevert();
        this.decryptOpen(handle);
    }

    function test_privacy_missedMinimum_neverOpensTheTotal() public {
        SealedLauncher l = _create(_bnbConfig());
        _sealMany(l, _three(1e9, 0.9e9, 0.3e9));
        _close(l);
        assertEq(_finalize(l), 0, "the public value is a zero, not 2.2 BNB");
        assertEq(l.total(), 0);
        assertTrue(l.minimumMissed());
        _assertRefunds(l, 3);
    }

    function test_privacy_tooFewWallets_opensNothing() public {
        SealedLauncher l = _create(_bnbConfig());
        _seal(l, "alice", 2 * BNB);
        _seal(l, "bob", 2 * BNB);
        _close(l);
        assertEq(euint64.unwrap(l.revealHandle()), 0);
        assertFalse(l.minimumMissed());
        assertEq(uint8(l.phase()), uint8(SealedLauncher.Phase.Refunding));
        _assertRefunds(l, 2);
    }

    function test_privacy_copiedCiphertextIsRejected() public {
        SealedLauncher l = _create(_bnbConfig());
        (externalEuint64 input, bytes memory proof) = encryptUint64(1e9, address(l), makeAddr("alice"));
        vm.prank(makeAddr("bob"));
        vm.expectRevert();
        l.seal{value: 2 ether}(input, proof);
    }

    // ───────────────────────────── sealing rules ─────────────────────────

    function test_seal_amountIsKeptInsideTheEnvelope() public {
        SealedLauncher l = _create(_bnbConfig());
        _seal(l, "alice", 50 * BNB);
        _seal(l, "bob", 0);
        assertEq(this.decryptAs(l.sealedAmountOf(makeAddr("alice")), address(l), "alice"), 2 * BNB);
        assertEq(this.decryptAs(l.sealedAmountOf(makeAddr("bob")), address(l), "bob"), 0.02e9);
    }

    function test_seal_amountCanBeChangedForFree() public {
        SealedLauncher l = _create(_bnbConfig());
        _sealMany(l, _three(2e9, 2e9, 2e9));
        _seal(l, "alice", 0.5e9);
        _seal(l, "alice", 0.6e9);
        assertEq(l.walletCount(), 3);
        assertEq(address(l).balance, 6 ether);
        _close(l);
        assertEq(_finalize(l), 4.6e9);
    }

    function test_seal_onlyInsideTheWindow_andWithTheExactEnvelope() public {
        SealedConfig memory c = _bnbConfig();
        c.startDelay = 1 hours;
        SealedLauncher l = _create(c);
        address alice = makeAddr("alice");
        (externalEuint64 input, bytes memory proof) = encryptUint64(1e9, address(l), alice);
        vm.startPrank(alice);
        vm.expectRevert(SealedLauncher.NotOpen.selector);
        l.seal{value: 2 ether}(input, proof);
        vm.warp(l.startTime());
        vm.expectRevert(SealedLauncher.WrongValue.selector);
        l.seal{value: 1 ether}(input, proof);
        l.seal{value: 2 ether}(input, proof);
        vm.expectRevert(SealedLauncher.WrongValue.selector);
        l.seal{value: 2 ether}(input, proof);
        vm.warp(l.endTime());
        vm.expectRevert(SealedLauncher.NotOpen.selector);
        l.seal(input, proof);
    }

    function test_seal_withPermit_evenWhenSomeoneUsesTheSignatureFirst() public {
        SealedLauncher l = _create(_usdConfig());
        (address alice, uint256 key) = makeAddrAndKey("alice");
        MockUSD(usd).mint(alice, 1_000 ether);
        (externalEuint64 input, bytes memory proof) = encryptUint64(700 * USD, address(l), alice);
        bytes32 digest = keccak256(
            abi.encodePacked(
                "\x19\x01",
                MockUSD(usd).DOMAIN_SEPARATOR(),
                keccak256(
                    abi.encode(
                        keccak256(
                            "Permit(address owner,address spender,uint256 value,uint256 nonce,uint256 deadline)"
                        ),
                        alice,
                        address(l),
                        1_000 ether,
                        0,
                        block.timestamp
                    )
                )
            )
        );
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(key, digest);
        MockUSD(usd).permit(alice, address(l), 1_000 ether, block.timestamp, v, r, s);
        vm.prank(alice);
        l.sealWithPermit(input, proof, block.timestamp, v, r, s);
        assertEq(MockUSD(usd).balanceOf(address(l)), 1_000 ether);
        assertEq(this.decryptAs(l.sealedAmountOf(alice), address(l), "alice"), 700 * USD);
    }

    function test_seal_holdingGate() public {
        MockToken gate = new MockToken("Gate", "GATE", 100);
        SealedConfig memory c = _bnbConfig();
        c.gateToken = address(gate);
        c.gateMinBalance = 10;
        SealedLauncher l = _create(c);
        address alice = makeAddr("alice");
        (externalEuint64 input, bytes memory proof) = encryptUint64(1e9, address(l), alice);
        vm.prank(alice);
        vm.expectRevert(SealedLauncher.GateNotMet.selector);
        l.seal{value: 2 ether}(input, proof);
        gate.transfer(alice, 10);
        vm.prank(alice);
        l.seal{value: 2 ether}(input, proof);
    }

    // ───────────────────────────── money always comes back ───────────────

    function test_refund_nobodyEverCloses() public {
        SealedLauncher l = _create(_bnbConfig());
        _sealMany(l, _three(2e9, 2e9, 2e9));
        vm.warp(l.launchDeadline() - 1);
        vm.expectRevert(SealedLauncher.WrongStep.selector);
        l.refund(_accounts(3));
        vm.warp(l.launchDeadline());
        vm.expectRevert(SealedLauncher.TooLate.selector);
        l.close();
        _assertRefunds(l, 3);
    }

    function test_refund_decryptionNeverArrives() public {
        SealedLauncher l = _create(_bnbConfig());
        _sealMany(l, _three(2e9, 2e9, 2e9));
        _close(l);
        (uint64 clear, bytes memory proof) = decryptPublicWithSignatures(l.revealHandle());
        vm.warp(l.launchDeadline());
        vm.expectRevert(SealedLauncher.TooLate.selector);
        l.finalize(clear, proof);
        _assertRefunds(l, 3);
    }

    function test_refund_flapRefuses_thenTheDeadlinePasses() public {
        SealedLauncher l = _create(_bnbConfig());
        _sealMany(l, _three(2e9, 2e9, 2e9));
        _close(l);
        MockPortal(portal).setRefuse(true);
        (uint64 clear, bytes memory proof) = decryptPublicWithSignatures(l.revealHandle());
        vm.expectRevert("paused");
        l.finalize(clear, proof);
        vm.warp(l.launchDeadline());
        _assertRefunds(l, 3);
    }

    function test_launch_canBeRetriedAfterFlapRefused() public {
        SealedLauncher l = _create(_bnbConfig());
        _sealMany(l, _three(2e9, 2e9, 2e9));
        _close(l);
        MockPortal(portal).setBnbPrice(1 ether);
        (uint64 clear, bytes memory proof) = decryptPublicWithSignatures(l.revealHandle());
        vm.expectRevert("LaunchLiquidityTooLow");
        l.finalize(clear, proof);
        MockPortal(portal).setBnbPrice(600 ether);
        l.finalize(clear, proof);
        assertTrue(l.token() != address(0));
    }

    function test_refund_aWalletThatRejectsMoneyHoldsUpNobody() public {
        SealedLauncher l = _create(_bnbConfig());
        AwkwardWallet w = new AwkwardWallet();
        vm.deal(address(w), 2 ether);
        (externalEuint64 input, bytes memory proof) = encryptUint64(1e9, address(l), address(w));
        w.run(address(l), 2 ether, abi.encodeCall(l.seal, (input, proof)));
        _seal(l, "alice", 1e9);
        _close(l);

        address[] memory both = new address[](2);
        (both[0], both[1]) = (address(w), makeAddr("alice"));
        l.refund(both);
        assertEq(makeAddr("alice").balance, 100 ether);
        assertFalse(l.settled(address(w)));

        w.set(true, address(l), abi.encodeCall(l.refund, (_one(address(w)))));
        l.refund(_one(address(w)));
        assertFalse(w.reentered());
        assertEq(address(w).balance, 2 ether);
        assertEq(address(l).balance, 0);
    }

    function test_refund_isPaidOnce_andNotWhileTheLaunchCanHappen() public {
        SealedLauncher l = _create(_bnbConfig());
        _sealMany(l, _three(0.1e9, 0.1e9, 0.1e9));
        vm.expectRevert(SealedLauncher.WrongStep.selector);
        l.refund(_accounts(3));
        _close(l);
        vm.expectRevert(SealedLauncher.WrongStep.selector);
        l.refund(_accounts(3));
        _finalize(l);
        l.refund(_accounts(1));
        l.refund(_accounts(3));
        l.refund(_accounts(3));
        l.refund(_one(makeAddr("stranger")));
        assertEq(address(l).balance, 0);
        for (uint256 i; i < 3; ++i) {
            assertEq(makeAddr(names[i]).balance, 100 ether);
        }
        vm.expectRevert(SealedLauncher.WrongStep.selector);
        l.claim(_accounts(3));
    }

    // ───────────────────────────── nobody can cheat the settlement ───────

    function test_finalize_onlyWithZamasProofForThisValue() public {
        SealedLauncher l = _create(_bnbConfig());
        SealedLauncher other = _create(_bnbConfig());
        _sealMany(l, _three(2e9, 2e9, 2e9));
        _sealMany(other, _three(1e9, 1e9, 1e9));
        vm.expectRevert(SealedLauncher.TooEarly.selector);
        l.close();
        _close(l);
        other.close();
        vm.expectRevert(SealedLauncher.WrongStep.selector);
        l.close();
        (uint64 clear, bytes memory proof) = decryptPublicWithSignatures(l.revealHandle());
        (uint64 otherClear, bytes memory otherProof) = decryptPublicWithSignatures(other.revealHandle());
        vm.expectRevert();
        l.finalize(clear - 1, proof);
        vm.expectRevert();
        l.finalize(0, proof);
        vm.expectRevert();
        l.finalize(otherClear, otherProof);
        l.finalize(clear, proof);
        vm.expectRevert(SealedLauncher.WrongStep.selector);
        l.finalize(clear, proof);
    }

    function test_claim_isPaidOnce_andOnlyToTheAccount() public {
        SealedLauncher l = _create(_bnbConfig());
        _sealMany(l, _three(2e9, 2e9, 2e9));
        _close(l);
        _finalize(l);
        address[] memory list = new address[](3);
        (list[0], list[1], list[2]) = (makeAddr("alice"), makeAddr("alice"), makeAddr("stranger"));
        vm.prank(makeAddr("stranger"));
        l.claim(list);
        l.claim(list);
        assertEq(_balance(l.shares(), "alice"), SHARES / 3);
        assertEq(euint64.unwrap(l.shares().confidentialBalanceOf(makeAddr("stranger"))), 0);
        // Bob never comes back. Carol is still paid.
        l.claim(_one(makeAddr("carol")));
        assertEq(_balance(l.shares(), "carol"), SHARES / 3);
        vm.expectRevert(SealedLauncher.WrongStep.selector);
        l.refund(_accounts(3));
    }

    function test_distributionCallbackIsClosedToOthers() public {
        SealedLauncher l = _create(_bnbConfig());
        vm.expectRevert();
        l.initializeDistribution(address(1), 500_000_000 ether, "", 0);
        vm.prank(portal);
        vm.expectRevert(SealedLauncher.UnexpectedDistribution.selector);
        l.initializeDistribution(address(1), 500_000_000 ether, "", 0);
    }

    function test_treasuryThatRejectsMoneyDoesNotStopTheLaunch() public {
        AwkwardWallet w = new AwkwardWallet();
        treasury = address(w);
        _deploy(usd);
        SealedLauncher l = _create(_bnbConfig());
        _sealMany(l, _three(2e9, 2e9, 2e9));
        _close(l);
        _finalize(l);
        assertEq(l.feeOwed(), 0.06e9);
        l.claim(_accounts(3));
        w.set(true, address(0), "");
        l.sendOwedFee();
        assertEq(address(w).balance, 0.06 ether);
        assertEq(address(l).balance, 0);
        vm.expectRevert(SealedLauncher.NothingToClaim.selector);
        l.sendOwedFee();
    }

    // ───────────────────────────── the creator ───────────────────────────

    function test_creator_depositIsPublic_samePrice_andLocked() public {
        SealedConfig memory c = _bnbConfig();
        c.creatorDeposit = 1e9;
        c.creatorLock = 30 days;
        SealedLauncher l = _create(c);
        assertEq(address(l).balance, 1 ether);
        (externalEuint64 input, bytes memory proof) = encryptUint64(1e9, address(l), creator);
        vm.prank(creator);
        vm.expectRevert(SealedLauncher.CreatorCannotSeal.selector);
        l.seal{value: 2 ether}(input, proof);

        _sealMany(l, _three(1e9, 1e9, 1e9));
        _close(l);
        assertEq(_finalize(l), 4e9);
        l.claim(_one(creator));
        vm.expectRevert(SealedLauncher.CreatorLocked.selector);
        l.claimCreator();
        vm.warp(l.creatorUnlockTime());
        l.claimCreator();
        assertEq(MockToken(l.token()).balanceOf(creator), 125_000_000 ether);
        vm.expectRevert(SealedLauncher.NothingToClaim.selector);
        l.claimCreator();
        l.claim(_accounts(3));
        assertEq(_balance(l.shares(), "alice"), SHARES / 4);
        assertEq(address(l).balance, 0);
    }

    function test_creator_getsTheDepositBackWhenTheLaunchFails() public {
        SealedConfig memory c = _bnbConfig();
        c.creatorDeposit = 1e9;
        c.creatorLock = 1 days;
        SealedLauncher l = _create(c);
        uint256 before = creator.balance;
        _seal(l, "alice", 1e9);
        _close(l);
        l.refund(_one(creator));
        l.refund(_one(creator));
        assertEq(creator.balance, before + 1 ether);
        _assertRefunds(l, 1);
    }

    // ───────────────────────────── terms and immutability ────────────────

    function test_create_badTermsAreRefused() public {
        SealedConfig[] memory bad = new SealedConfig[](16);
        for (uint256 i; i < bad.length; ++i) {
            bad[i] = _bnbConfig();
        }
        bad[0].name = "";
        bad[1].symbol = "SEVENTEENLETTERSX";
        bad[2].meta = "";
        bad[3].duration = 4 minutes;
        bad[4].startDelay = 8 days;
        bad[5].minWallets = 2;
        bad[6].envelope = 9 * BNB;
        bad[7].minRaise = 9 * BNB;
        bad[8].sellTaxBps = 1_001;
        bad[9].taxDuration = 1 hours;
        bad[10].burnBps = 2_999;
        bad[11].gateMinBalance = 1;
        (bad[12].creatorDeposit, bad[12].creatorLock) = (3 * BNB, 1 days);
        (bad[13].creatorDeposit, bad[13].creatorLock) = (1 * BNB, 1 hours);
        bad[14].minRaise = 2.52e9; // under Flap's floor once the fee is off
        bad[15].envelope = 99;
        for (uint256 i; i < bad.length; ++i) {
            uint8 code = i < 14 ? uint8(i + 1) : i == 14 ? 16 : 7;
            uint256 value = 0.005 ether + bad[i].creatorDeposit * GWEI;
            vm.prank(creator);
            vm.expectRevert(abi.encodeWithSelector(SealedLauncher.BadConfig.selector, code));
            MockPortal(portal).newLauncher{value: value}(address(factory), abi.encode(bad[i]));
        }
        SealedConfig memory c = _bnbConfig();
        c.quote = address(0xdead);
        vm.expectRevert(SealedLauncherFactory.UnsupportedQuote.selector);
        MockPortal(portal).newLauncher{value: 0.005 ether}(address(factory), abi.encode(c));
        c.quote = address(0);
        vm.deal(address(this), 1 ether);
        vm.expectRevert(SealedLauncher.WrongValue.selector);
        MockPortal(portal).newLauncher{value: 0.006 ether}(address(factory), abi.encode(c));
    }

    function test_nothingCanBeUpgradedOrInitializedAgain() public {
        SealedConfig memory c = _bnbConfig();
        SealedLauncher l = _create(c);
        SealedAsset cash = factory.cashOf(address(0));
        vm.expectRevert(SealedLauncherFactory.LaunchersAreImmutable.selector);
        factory.upgradeVaultImplementation(address(1));
        vm.expectRevert(SealedLauncher.OnlyFactory.selector);
        l.initialize(portal, creator, cash, c);
        vm.startPrank(address(factory));
        vm.expectRevert(SealedLauncher.AlreadyInitialized.selector);
        l.initialize(portal, creator, cash, c);
        SealedLauncher impl = SealedLauncher(factory.launcherImplementation());
        vm.expectRevert(SealedLauncher.AlreadyInitialized.selector);
        impl.initialize(portal, creator, cash, c);
        vm.expectRevert(SealedAsset.AlreadyInitialized.selector);
        cash.initialize(address(0), 9, 1, "", "");
        vm.stopPrank();
        vm.expectRevert(abi.encodeWithSignature("NotHub(address)", address(this)));
        factory.newLauncher(creator, abi.encode(c));
    }

    function test_views() public {
        SealedConfig memory c = _bnbConfig();
        SealedLauncher l = _create(c);
        assertEq(l.config().beneficiary, creator, "tax share defaults to the creator");
        assertEq(factory.launcherCount(), 1);
        assertTrue(factory.isLauncher(address(l)));
        assertTrue(vm.contains(l.description(), '"titleEn":"Sealed fair launch"'));
        _seal(l, "alice", 1e9);
        _seal(l, "bob", 1e9);
        assertEq(l.wallets(0, 50).length, 2);
        assertEq(l.wallets(1, 1)[0], makeAddr("bob"));
        assertEq(l.wallets(2, 1).length, 0);
        assertEq(factory.launcherDataSchema().fields.length, 22);
        vm.expectRevert(SealedLauncher.WrongStep.selector);
        l.claimCreator();
    }

    // ───────────────────────────── helpers ───────────────────────────────

    /// @dev Everyone gets the full envelope, no decryption is used, and nothing is left.
    function _assertRefunds(SealedLauncher l, uint256 n) internal {
        l.refund(_accounts(n));
        for (uint256 i; i < n; ++i) {
            assertEq(makeAddr(names[i]).balance, 100 ether);
        }
        assertEq(address(l).balance, 0);
    }

    function decryptAs(euint64 handle, address target, string memory who) external returns (uint64) {
        return decrypt(handle, target, who);
    }

    function decryptOpen(euint64 handle) external returns (uint64) {
        return decryptPublic(handle);
    }
}
