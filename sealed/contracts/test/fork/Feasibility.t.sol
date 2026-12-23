// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {TestFhevm} from "@fhevm/forge/TestFhevm.sol";
import {FHE, euint64, externalEuint64} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaBscConfig} from "@fhevm/solidity/config/ZamaConfig.sol";
import {IPortal, IPortalTypes} from "src/flap/IPortal.sol";
import {Distribution, DistributionTarget} from "src/flap/Distribution.sol";
import {LauncherFactoryBase} from "src/flap/LauncherFactoryBase.sol";
import {LauncherDataSchema} from "src/flap/IVaultSchemas.sol";
import {Clones} from "@openzeppelin/contracts/proxy/Clones.sol";

interface IERC20Like {
    function balanceOf(address) external view returns (uint256);
    function transferFrom(address, address, uint256) external returns (bool);
}

/// @dev The smallest contract that does all three things in one flow: take encrypted amounts through the deployed
///      Zama host contracts, reveal only their sum, and launch on the deployed Flap Pool Launch Portal with it.
contract PocLauncher is ZamaBscConfig {
    IPortal constant PORTAL = IPortal(0x000042108465206185A077Edc3F3fd2b49060000);
    euint64 public total;
    address public token;
    bytes32 salt;

    constructor(bytes32 salt_) payable {
        salt = salt_;
        PORTAL.lockSalt{value: PORTAL.SALT_LOCK_FEE()}(salt_, 0);
    }

    function deposit(externalEuint64 amount, bytes calldata proof) external payable {
        total = FHE.add(total, FHE.fromExternal(amount, proof));
        FHE.allowThis(total);
    }

    function close() external {
        FHE.makePubliclyDecryptable(total);
    }

    function launch(uint64 clearTotal, bytes calldata proof) external returns (address pool) {
        bytes32[] memory h = new bytes32[](1);
        h[0] = FHE.toBytes32(total);
        FHE.checkSignatures(h, abi.encode(clearTotal), proof);

        IPortalTypes.CreateTaxTokenParams memory p;
        p.name = "Sealed PoC";
        p.symbol = "SPOC";
        p.meta = "poc";
        p.totalSupply = 1_000_000_000 ether;
        p.salt = salt;
        p.poolQuote = uint256(clearTotal) * 1 gwei;
        p.poolToken = p.totalSupply / 2;
        p.buyTaxRate = 100;
        p.sellTaxRate = 100;
        p.taxDuration = 30 days;
        p.antiFarmerDuration = 1 days;
        p.feeConfigs = new IPortalTypes.FeeConfig[](1);
        p.feeConfigs[0] = IPortalTypes.FeeConfig(IPortalTypes.FeeSlotType.LP_BPS, 10_000, "");
        IPortalTypes.CreatorBuyParams memory cb;
        (token, pool) = PORTAL.launchTaxTokenV2{value: p.poolQuote}(
            p, Distribution(DistributionTarget.EXPLICIT, address(this), uint128(p.totalSupply / 2), ""), cb
        );
    }

    function initializeDistribution(address t, uint256 amount, bytes calldata, bytes32) external {
        IERC20Like(t).transferFrom(msg.sender, address(this), amount);
    }
}

contract PocFactory is LauncherFactoryBase {
    function _newLauncher(address, bytes calldata data) internal override returns (address) {
        return address(new PocLauncher{value: msg.value}(abi.decode(data, (bytes32))));
    }

    function launcherDataSchema() external pure override returns (LauncherDataSchema memory s) {}
    function upgradeVaultImplementation(address) external pure override {}
}

contract FeasibilityForkTest is TestFhevm {
    address constant PORTAL = 0x000042108465206185A077Edc3F3fd2b49060000;
    address constant TOKEN_IMPL = 0x7777c57ff7dc441c1715b2e36fa581c48B782222;
    address constant WBNB = 0xae13d989daC2f0dEbFf460aC112a837C89BAa7cd;

    /// Step 1 of the brief: encrypted deposits, total-only decryption, real Pool Launch, on BSC testnet state.
    function test_encryptedDeposits_totalOnly_thenPoolLaunch() public {
        fhevm.createSelectFork(getFhevmChain("testnet", "bnb_smart_chain_testnet"));
        PocFactory factory = new PocFactory();
        uint256 fee = IPortal(PORTAL).SALT_LOCK_FEE();
        PocLauncher l =
            PocLauncher(IPortal(PORTAL).newLauncher{value: fee}(address(factory), abi.encode(_mine())));

        uint64[3] memory gweis = [uint64(1.1e9), 0.9e9, 0.6e9];
        for (uint256 i; i < 3; i++) {
            address user = address(uint160(0xC0DE1000 + i));
            vm.deal(user, 2 ether);
            (externalEuint64 amt, bytes memory proof) = encryptUint64(gweis[i], address(l), user);
            vm.prank(user);
            l.deposit{value: 1.2 ether}(amt, proof);
        }
        l.close();
        (uint64 clear, bytes memory kms) = decryptPublicWithSignatures(l.total());
        assertEq(clear, 2.6e9);

        address pool = l.launch(clear, kms);
        assertEq(uint16(uint160(l.token())), 0x7777);
        assertEq(IERC20Like(l.token()).balanceOf(address(l)), 500_000_000 ether);
        assertEq(IERC20Like(WBNB).balanceOf(pool), 2.6 ether);
    }

    function _mine() internal pure returns (bytes32 salt) {
        for (uint256 i;; ++i) {
            assembly ("memory-safe") {
                mstore(0, i)
                salt := keccak256(0, 0x20)
            }
            if (uint16(uint160(Clones.predictDeterministicAddress(TOKEN_IMPL, salt, PORTAL))) == 0x7777) return salt;
        }
    }
}
