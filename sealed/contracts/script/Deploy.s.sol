// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {Script, console} from "forge-std/Script.sol";
import {SealedAsset} from "src/SealedAsset.sol";
import {SealedLauncherFactory} from "src/SealedLauncherFactory.sol";

/// @notice Deploys the sealed launch factory for BSC testnet (or a local fork of it). Refuses BNB mainnet: the
///         contracts are unaudited.
///         Env: TREASURY (default: the deployer), FEE_BPS (default: 100), ASSET (reuse a deployed SealedAsset).
contract Deploy is Script {
    address internal constant PORTAL = 0x000042108465206185A077Edc3F3fd2b49060000;
    /// @dev Flap's test dollar on BSC testnet. Anyone can mint it.
    address internal constant TEST_USD = 0x190C989D5665a0e404B444b53CAE9AbCfb600157;

    function run() external returns (SealedLauncherFactory factory) {
        require(block.chainid == 97, "testnet only");
        SealedLauncherFactory.Quote[] memory quotes = new SealedLauncherFactory.Quote[](2);
        quotes[0] = SealedLauncherFactory.Quote(address(0), 9, 1e9, "Sealed BNB", "sBNB");
        quotes[1] = SealedLauncherFactory.Quote(TEST_USD, 6, 1e12, "Sealed test USD", "sUSD");
        vm.startBroadcast();
        address treasury = vm.envOr("TREASURY", msg.sender);
        address asset = vm.envOr("ASSET", address(0));
        if (asset == address(0)) asset = address(new SealedAsset());
        factory = new SealedLauncherFactory(
            PORTAL, treasury, uint16(vm.envOr("FEE_BPS", uint256(100))), asset, quotes
        );
        vm.stopBroadcast();
        console.log("SealedLauncherFactory", address(factory));
        console.log("SealedLauncher", factory.launcherImplementation());
        console.log("SealedAsset", asset);
        console.log("treasury", treasury);
        console.log("block", block.number);
    }
}
