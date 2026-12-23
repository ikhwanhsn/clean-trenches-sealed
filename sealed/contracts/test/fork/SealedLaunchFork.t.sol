// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {euint64} from "@fhevm/solidity/lib/FHE.sol";
import {Clones} from "@openzeppelin/contracts/proxy/Clones.sol";
import {SealedAsset} from "src/SealedAsset.sol";
import {SealedConfig, SealedLauncher} from "src/SealedLauncher.sol";
import {SealedBase} from "test/SealedBase.sol";

interface IERC20Full {
    function balanceOf(address) external view returns (uint256);
    function approve(address, uint256) external returns (bool);
    function transfer(address, uint256) external returns (bool);
    function mint(address, uint256) external;
    function deposit() external payable;
}

interface IRouter {
    function factory() external view returns (address);
    function swapExactTokensForTokensSupportingFeeOnTransferTokens(
        uint256,
        uint256,
        address[] calldata,
        address,
        uint256
    ) external;
}

interface IPairFactory {
    function createPair(address, address) external returns (address);
    function getPair(address, address) external view returns (address);
}

/// @notice The same flows against what is really deployed on BSC testnet: Flap's Pool Launch Portal, PancakeSwap V2
///         and Zama's host contracts. Only Zama's off-chain signers are replaced, by the fhevm forge library.
contract SealedLaunchForkTest is SealedBase {
    address internal constant TOKEN_IMPL = 0x7777c57ff7dc441c1715b2e36fa581c48B782222;
    address internal constant WBNB = 0xae13d989daC2f0dEbFf460aC112a837C89BAa7cd;
    address internal constant ROUTER = 0xD99D1c33F9fC3444f8101754aBC46c52416550D1;
    address internal constant FLAP_USD = 0x190C989D5665a0e404B444b53CAE9AbCfb600157;
    uint256 internal saltCounter;

    function setUp() public override {
        super.setUp();
        fhevm.createSelectFork(getFhevmChain("testnet", "bnb_smart_chain_testnet"));
        portal = 0x000042108465206185A077Edc3F3fd2b49060000;
        _deploy(FLAP_USD);
    }

    function _salt() internal override returns (bytes32 salt) {
        uint256 start = uint256(keccak256(abi.encode(address(this), ++saltCounter)));
        for (uint256 i = start;; ++i) {
            assembly ("memory-safe") {
                mstore(0, i)
                salt := keccak256(0, 0x20)
            }
            if (uint16(uint160(_tokenOf(salt))) == 0x7777) return salt;
        }
    }

    function _tokenOf(bytes32 salt) internal view returns (address) {
        return Clones.predictDeterministicAddress(TOKEN_IMPL, salt, portal);
    }

    function test_fork_bnb_fromEnvelopeToTrade() public {
        SealedConfig memory c = _bnbConfig();
        c.creatorDeposit = 0.2e9;
        c.creatorLock = 7 days;
        SealedLauncher l = _create(c);
        _sealMany(l, _three(1.5e9, 0.9e9, 0.3e9));
        _close(l);
        assertEq(_finalize(l), 2.9e9);

        address token = l.token();
        assertEq(token, _tokenOf(c.salt));
        assertEq(uint16(uint160(token)), 0x7777);
        assertEq(IERC20Full(WBNB).balanceOf(l.pool()), 2.871 ether);
        assertEq(IERC20Full(token).balanceOf(l.pool()), 500_000_000 ether);
        assertGt(IERC20Full(l.pool()).balanceOf(0x000000000000000000000000000000000000dEaD), 0, "liquidity burned");

        l.claim(_accounts(3));
        uint64 aliceShares = _balance(l.shares(), "alice");
        assertEq(aliceShares, uint256(1.5e9) * SHARES / 2.9e9);
        assertEq(_balance(l.cash(), "alice"), 0.5e9);

        // Alice makes half of it public and sells it.
        address alice = makeAddr("alice");
        _unwrapAll(l.shares(), "alice");
        uint256 plain = IERC20Full(token).balanceOf(alice);
        assertEq(plain, uint256(aliceShares) * 1e12, "moving in and out of the sealed token is not taxed");
        uint256 got = _sell(token, WBNB, alice, plain / 2);
        assertGt(got, 0.4 ether);

        vm.warp(l.creatorUnlockTime());
        l.claimCreator();
        assertEq(IERC20Full(token).balanceOf(creator), uint256(0.2e9) * SHARES / 2.9e9 * 1e12);
        assertEq(address(l).balance, 0);
    }

    function test_fork_testUsd_overTheMaximum() public {
        SealedLauncher l = _create(_usdConfig());
        _sealMany(l, _three(1_000 * USD, 1_000 * USD, 500 * USD));
        _close(l);
        _finalize(l);
        assertEq(IERC20Full(usd).balanceOf(l.pool()), 1_980 ether);
        // Three wallets in one transaction stay inside Zama's compute limits even on the most expensive path.
        l.claim(_accounts(3));
        assertEq(_balance(l.shares(), "carol"), SHARES / 5);
        assertEq(_unwrapAll(l.cash(), "carol"), 600 * USD - 1);
    }

    function test_fork_poolOpensAtTheDepositorsPrice() public {
        SealedLauncher l = _create(_usdConfig());
        _sealMany(l, _three(600 * USD, 600 * USD, 600 * USD));
        _close(l);
        _finalize(l);
        uint256 paidPerToken = uint256(l.poolUsed()) * 1e12 * 1e18 / (uint256(SHARES) * 1e12);
        uint256 poolPrice =
            IERC20Full(usd).balanceOf(l.pool()) * 1e18 / IERC20Full(l.token()).balanceOf(l.pool());
        assertEq(poolPrice, paidPerToken * 99 / 100, "the pool opens at the price paid, less the 1% fee");
    }

    /// Flap's creation floor is $1,500 for a pool that holds half the supply. The contract refuses anything lower.
    function test_fork_lowestMinimumStillLaunches() public {
        SealedConfig memory c = _usdConfig();
        c.minRaise = 1_515_151_516;
        SealedLauncher l = _create(c);
        _sealMany(l, _three(505_151_516, 505 * USD, 505 * USD));
        _close(l);
        assertEq(_finalize(l), c.minRaise);
        c.salt = _salt();
        c.minRaise = 1_515_151_514;
        uint256 value = 0.005 ether;
        vm.prank(creator);
        vm.expectRevert(abi.encodeWithSelector(SealedLauncher.BadConfig.selector, 16));
        (bool ok,) = portal.call{value: value}(
            abi.encodeWithSignature("newLauncher(address,bytes)", address(factory), abi.encode(c))
        );
        ok;
    }

    function test_fork_everyTaxSettingTheContractAcceptsLaunches() public {
        for (uint256 i; i < 4; ++i) {
            SealedConfig memory c = _usdConfig();
            if (i == 0) (c.buyTaxBps, c.sellTaxBps, c.taxDuration) = (1_000, 1_000, 3650 days);
            if (i == 1) (c.taxDuration, c.creatorTaxBps, c.burnBps, c.liquidityBps) = (1 days, 10_000, 0, 0);
            if (i == 2) (c.creatorTaxBps, c.burnBps, c.liquidityBps) = (0, 10_000, 0);
            if (i == 3) (c.creatorTaxBps, c.burnBps, c.liquidityBps) = (0, 0, 10_000);
            SealedLauncher l = _create(c);
            _sealMany(l, _three(600 * USD, 600 * USD, 600 * USD));
            _close(l);
            _finalize(l);
            assertTrue(l.token() != address(0));
        }
    }

    /// Someone who knows the token's future address opens the pair first and sends money to it. Flap skims it away.
    function test_fork_openingThePairFirstDoesNotStopTheLaunch() public {
        (SealedLauncher l, address pair) = _attackPair(false);
        assertEq(l.pool(), pair);
        assertEq(IERC20Full(WBNB).balanceOf(pair), 5.94 ether, "the pool holds exactly the depositors' money");
    }

    /// Same, but the attacker also writes the money into the pair's reserves, so it can no longer be skimmed.
    function test_fork_openingThePairFirstAndSyncingDoesNotStopTheLaunch() public {
        (SealedLauncher l, address pair) = _attackPair(true);
        assertEq(l.pool(), pair);
        assertGe(IERC20Full(WBNB).balanceOf(pair), 5.94 ether, "the attacker can only make the pool deeper");
    }

    function _attackPair(bool sync) internal returns (SealedLauncher l, address pair) {
        SealedConfig memory c = _bnbConfig();
        l = _create(c);
        _sealMany(l, _three(2e9, 2e9, 2e9));
        address attacker = makeAddr("attacker");
        vm.deal(attacker, 10 ether);
        vm.startPrank(attacker);
        pair = IPairFactory(IRouter(_router()).factory()).createPair(WBNB, _tokenOf(c.salt));
        IERC20Full(WBNB).deposit{value: 1 ether}();
        IERC20Full(WBNB).transfer(pair, 1 ether);
        if (sync) {
            (bool ok,) = pair.call(abi.encodeWithSignature("sync()"));
            // Pancake cannot read a balance from a token that has no code yet, so the attack stops here.
            ok;
        }
        vm.stopPrank();
        _close(l);
        _finalize(l);
    }

    function test_fork_refundNeedsNeitherZamaNorFlap() public {
        SealedLauncher l = _create(_bnbConfig());
        _sealMany(l, _three(2e9, 2e9, 2e9));
        vm.warp(l.launchDeadline());
        vm.etch(portal, "");
        vm.etch(0x24f6bBCd97E2FE90E43cb9C32B89A9828d8Ece08, "");
        vm.etch(0x9Adac873Ae2f737AF011f0778305Cff0B220ac36, "");
        vm.etch(0x1F7CAD0c05fDED5F988683AdfDB4F242b310cdcB, "");
        l.refund(_accounts(3));
        assertEq(makeAddr("alice").balance, 100 ether);
        assertEq(address(l).balance, 0);
    }

    function _router() internal view virtual returns (address) {
        return ROUTER;
    }

    function _sell(address token, address quote, address who, uint256 amount) internal returns (uint256) {
        address[] memory path = new address[](2);
        (path[0], path[1]) = (token, quote);
        uint256 before = IERC20Full(quote).balanceOf(who);
        vm.startPrank(who);
        IERC20Full(token).approve(_router(), amount);
        IRouter(_router()).swapExactTokensForTokensSupportingFeeOnTransferTokens(amount, 0, path, who, block.timestamp);
        vm.stopPrank();
        return IERC20Full(quote).balanceOf(who) - before;
    }
}
