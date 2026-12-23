// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {TestFhevm} from "@fhevm/forge/TestFhevm.sol";
import {euint64, externalEuint64} from "@fhevm/solidity/lib/FHE.sol";
import {IPortal} from "src/flap/IPortal.sol";
import {SealedAsset} from "src/SealedAsset.sol";
import {SealedConfig, SealedLauncher} from "src/SealedLauncher.sol";
import {SealedLauncherFactory} from "src/SealedLauncherFactory.sol";

/// @dev Shared helpers for the unit tests (mock Portal, in-memory Zama stack) and the fork tests (deployed Portal and
///      Zama contracts). Amounts are in quote units: 1e9 per BNB, 1e6 per USD.
abstract contract SealedBase is TestFhevm {
    uint256 internal constant GWEI = 1e9;
    uint64 internal constant BNB = 1e9;
    uint64 internal constant USD = 1e6;
    uint64 internal constant SHARES = 500_000_000e6;

    address internal portal;
    address internal usd;
    SealedLauncherFactory internal factory;
    address internal treasury = makeAddr("treasury");
    address internal creator = makeAddr("creator");
    string[5] internal names = ["alice", "bob", "carol", "dave", "erin"];

    function _deploy(address usd_) internal {
        usd = usd_;
        SealedLauncherFactory.Quote[] memory quotes = new SealedLauncherFactory.Quote[](2);
        quotes[0] = SealedLauncherFactory.Quote(address(0), 9, 1e9, "Sealed BNB", "sBNB");
        quotes[1] = SealedLauncherFactory.Quote(usd_, 6, 1e12, "Sealed USD", "sUSD");
        factory = new SealedLauncherFactory(portal, treasury, 100, address(new SealedAsset()), quotes);
        vm.deal(creator, 100 ether);
        for (uint256 i; i < names.length; ++i) {
            vm.deal(makeAddr(names[i]), 100 ether);
        }
    }

    function _salt() internal virtual returns (bytes32);

    function _bnbConfig() internal returns (SealedConfig memory c) {
        c.name = "Sealed Cat";
        c.symbol = "SCAT";
        c.meta = "bafkreitest";
        c.salt = _salt();
        c.envelope = 2 * BNB;
        c.minRaise = 2.6e9;
        c.maxRaise = 8 * BNB;
        c.minWallets = 3;
        c.duration = 10 minutes;
        c.buyTaxBps = 100;
        c.sellTaxBps = 100;
        c.taxDuration = 365 days;
        c.creatorTaxBps = 4_000;
        c.burnBps = 3_000;
        c.liquidityBps = 3_000;
    }

    function _usdConfig() internal returns (SealedConfig memory c) {
        c = _bnbConfig();
        c.quote = usd;
        c.envelope = 1_000 * USD;
        c.minRaise = 1_600 * USD;
        c.maxRaise = 2_000 * USD;
    }

    function _create(SealedConfig memory c) internal returns (SealedLauncher) {
        uint256 value = IPortal(portal).SALT_LOCK_FEE();
        if (c.quote == address(0)) value += c.creatorDeposit * GWEI;
        vm.prank(creator);
        return SealedLauncher(IPortal(portal).newLauncher{value: value}(address(factory), abi.encode(c)));
    }

    function _seal(SealedLauncher l, string memory who, uint64 amount) internal {
        address user = makeAddr(who);
        (externalEuint64 input, bytes memory proof) = encryptUint64(amount, address(l), user);
        bool first = !l.hasEnvelope(user);
        uint256 value;
        uint256 envelope = l.envelopeValue();
        if (first && l.config().quote == address(0)) value = envelope;
        if (first && l.config().quote != address(0)) {
            (bool ok,) = usd.call(abi.encodeWithSignature("mint(address,uint256)", user, envelope));
            require(ok);
            vm.prank(user);
            (ok,) = usd.call(abi.encodeWithSignature("approve(address,uint256)", address(l), envelope));
            require(ok);
        }
        vm.prank(user);
        l.seal{value: value}(input, proof);
    }

    function _sealMany(SealedLauncher l, uint64[] memory amounts) internal {
        for (uint256 i; i < amounts.length; ++i) {
            _seal(l, names[i], amounts[i]);
        }
    }

    function _three(uint64 a, uint64 b, uint64 c) internal pure returns (uint64[] memory r) {
        r = new uint64[](3);
        (r[0], r[1], r[2]) = (a, b, c);
    }

    function _close(SealedLauncher l) internal {
        vm.warp(l.endTime());
        l.close();
    }

    function _finalize(SealedLauncher l) internal returns (uint64 clear) {
        bytes memory proof;
        (clear, proof) = decryptPublicWithSignatures(l.revealHandle());
        l.finalize(clear, proof);
    }

    function _accounts(uint256 n) internal returns (address[] memory r) {
        r = new address[](n);
        for (uint256 i; i < n; ++i) {
            r[i] = makeAddr(names[i]);
        }
    }

    function _one(address a) internal pure returns (address[] memory r) {
        r = new address[](1);
        r[0] = a;
    }

    /// @dev Reads a confidential balance the way its owner does: with the owner's signature.
    function _balance(SealedAsset asset, string memory who) internal returns (uint64) {
        euint64 handle = asset.confidentialBalanceOf(makeAddr(who));
        return euint64.unwrap(handle) == 0 ? 0 : decrypt(handle, address(asset), who);
    }

    function _unwrapAll(SealedAsset asset, string memory who) internal returns (uint64 clear) {
        address user = makeAddr(who);
        vm.prank(user);
        bytes32 id = asset.unwrapAll(user);
        bytes memory proof;
        (clear, proof) = decryptPublicWithSignatures(euint64.wrap(id));
        asset.finalizeUnwrap(id, clear, proof);
    }
}
