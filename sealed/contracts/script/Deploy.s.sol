// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {Script, console} from "forge-std/Script.sol";
import {SealedAsset} from "src/SealedAsset.sol";
import {SealedLauncherFactory} from "src/SealedLauncherFactory.sol";

/// @notice Deploys the sealed launch factory for BSC testnet (or a local fork of it). Refuses BNB mainnet: the
///         contracts are unaudited.
///         Env: TREASURY (default on testnet: the deployer), FEE_BPS (default: 100), ASSET (reuse a deployed SealedAsset).
contract Deploy is Script {
    address internal constant PORTAL = 0x000042108465206185A077Edc3F3fd2b49060000;
    /// @dev Flap's test dollar on BSC testnet. Anyone can mint it.
    address internal constant TEST_USD = 0x190C989D5665a0e404B444b53CAE9AbCfb600157;

    function run() external returns (SealedLauncherFactory factory) {
        address treasury = vm.envOr("TREASURY", address(0));
        // The treasury can never be changed, so a mainnet deploy must name one that is not the deploy key.
        if (block.chainid == 56) {
            require(treasury != address(0) && treasury != msg.sender, "mainnet: set TREASURY, not the deployer");
        }
        require(block.chainid == 97, "testnet only");
        if (treasury == address(0)) treasury = msg.sender;
        uint256 feeBps = vm.envOr("FEE_BPS", uint256(100));
        require(feeBps <= 300, "FEE_BPS above 300");
        SealedLauncherFactory.Quote[] memory quotes = new SealedLauncherFactory.Quote[](2);
        quotes[0] = SealedLauncherFactory.Quote(address(0), 9, 1e9, "Sealed BNB", "sBNB");
        quotes[1] = SealedLauncherFactory.Quote(TEST_USD, 6, 1e12, "Sealed test USD", "sUSD");
        vm.startBroadcast();
        address asset = vm.envOr("ASSET", address(0));
        if (asset == address(0)) asset = address(new SealedAsset());
        factory = new SealedLauncherFactory(
            PORTAL, treasury, uint16(feeBps), asset, quotes
        );
        vm.stopBroadcast();
        console.log("SealedLauncherFactory", address(factory));
        console.log("SealedLauncher", factory.launcherImplementation());
        console.log("SealedAsset", asset);
        console.log("treasury", treasury);
        console.log("block", block.number);
    }
}
