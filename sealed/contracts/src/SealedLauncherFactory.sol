// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {LibClone} from "solady/utils/LibClone.sol";
import {SafeTransferLib} from "solady/utils/SafeTransferLib.sol";
import {LauncherFactoryBase} from "src/flap/LauncherFactoryBase.sol";
import {FieldDescriptor, LauncherDataSchema} from "src/flap/IVaultSchemas.sol";
import {SealedAsset} from "src/SealedAsset.sol";
import {SealedConfig, SealedLauncher} from "src/SealedLauncher.sol";

/// @title SealedLauncherFactory
/// @notice Opens sealed launches. Creators call Flap's `Portal.newLauncher(factory, abi.encode(SealedConfig))`.
/// @dev Nothing here can change after deployment: launchers are EIP-1167 clones of one implementation, and the list of
///      quote assets is fixed. Flap's upgrade hook reverts, so not even Flap's Guardian can change a running launch.
contract SealedLauncherFactory is LauncherFactoryBase {
    uint16 public constant MAX_FEE_BPS = 300;

    struct Quote {
        address underlying; // address(0) = BNB
        uint8 decimals; // of the confidential version
        uint256 rate;
        string name;
        string symbol;
    }

    address public immutable hub;
    address public immutable launcherImplementation;
    /// @notice Confidential version of each accepted quote asset.
    mapping(address quote => SealedAsset) public cashOf;
    address[] public launchers;
    mapping(address launcher => bool) public isLauncher;

    event SealedLaunchCreated(address indexed launcher, address indexed creator, address indexed quote, string symbol);
    event QuoteAdded(address indexed quote, address cash);

    error UnsupportedQuote();
    error FeeTooHigh();
    error ZeroAddress();
    error LaunchersAreImmutable();

    constructor(address hub_, address treasury, uint16 feeBps, address assetImplementation, Quote[] memory quotes) {
        if (hub_ == address(0) || treasury == address(0)) revert ZeroAddress();
        if (feeBps > MAX_FEE_BPS) revert FeeTooHigh();
        hub = hub_;
        launcherImplementation = address(new SealedLauncher(address(this), assetImplementation, treasury, feeBps));
        for (uint256 i; i < quotes.length; ++i) {
            Quote memory q = quotes[i];
            SealedAsset cash = SealedAsset(LibClone.clone(assetImplementation));
            cash.initialize(q.underlying, q.decimals, q.rate, q.name, q.symbol);
            cashOf[q.underlying] = cash;
            emit QuoteAdded(q.underlying, address(cash));
        }
    }

    function _newLauncher(address creator, bytes calldata data) internal override returns (address launcher) {
        SealedConfig memory c = abi.decode(data, (SealedConfig));
        SealedAsset cash = cashOf[c.quote];
        if (address(cash) == address(0)) revert UnsupportedQuote();

        launcher = LibClone.clone(launcherImplementation);
        // `creator` is the wallet that called the Portal, so this only ever moves the caller's own approved money.
        if (c.quote != address(0) && c.creatorDeposit > 0) {
            SafeTransferLib.safeTransferFrom(c.quote, creator, launcher, uint256(c.creatorDeposit) * cash.rate());
        }
        SealedLauncher(launcher).initialize{value: msg.value}(_getHub(), creator, cash, c);
        launchers.push(launcher);
        isLauncher[launcher] = true;
        emit SealedLaunchCreated(launcher, creator, c.quote, c.symbol);
    }

    function _getHub() internal view override returns (address) {
        return hub;
    }

    function launcherCount() external view returns (uint256) {
        return launchers.length;
    }

    function upgradeVaultImplementation(address) external pure override {
        revert LaunchersAreImmutable();
    }

    function launcherDataSchema() external pure override returns (LauncherDataSchema memory s) {
        s.description =
            "Sealed fair launch: every wallet puts in the same envelope with an encrypted amount, and only the total is opened after the window.";
        s.fields = new FieldDescriptor[](22);
        uint256 i;
        s.fields[i++] = FieldDescriptor("name", "string", "Token name", 0);
        s.fields[i++] = FieldDescriptor("symbol", "string", "Token symbol", 0);
        s.fields[i++] = FieldDescriptor("meta", "metadata", "Token details", 0);
        s.fields[i++] = FieldDescriptor("salt", "bytes32", "Salt that gives a token address ending in 7777", 0);
        s.fields[i++] = FieldDescriptor("quote", "address", "Asset raised (zero address for BNB)", 0);
        s.fields[i++] = FieldDescriptor("envelope", "uint64", "Envelope per wallet, in quote units", 0);
        s.fields[i++] = FieldDescriptor("minRaise", "uint64", "Minimum total, in quote units", 0);
        s.fields[i++] = FieldDescriptor("maxRaise", "uint64", "Maximum total, in quote units", 0);
        s.fields[i++] = FieldDescriptor("minWallets", "uint32", "Fewest wallets for a launch (3 or more)", 0);
        s.fields[i++] = FieldDescriptor("startDelay", "uint32", "Seconds until the window opens", 0);
        s.fields[i++] = FieldDescriptor("duration", "uint32", "Window length in seconds", 0);
        s.fields[i++] = FieldDescriptor("buyTaxBps", "uint16", "Buy tax in basis points", 0);
        s.fields[i++] = FieldDescriptor("sellTaxBps", "uint16", "Sell tax in basis points", 0);
        s.fields[i++] = FieldDescriptor("taxDuration", "uint32", "Seconds the tax lasts", 0);
        s.fields[i++] = FieldDescriptor("creatorTaxBps", "uint16", "Share of the tax to the creator", 0);
        s.fields[i++] = FieldDescriptor("burnBps", "uint16", "Share of the tax that buys and burns", 0);
        s.fields[i++] = FieldDescriptor("liquidityBps", "uint16", "Share of the tax added to liquidity", 0);
        s.fields[i++] = FieldDescriptor("beneficiary", "address", "Receives the creator's tax share", 0);
        s.fields[i++] = FieldDescriptor("gateToken", "address", "Optional: token to hold to take part", 0);
        s.fields[i++] = FieldDescriptor("gateMinBalance", "uint256", "Balance needed of that token", 0);
        s.fields[i++] = FieldDescriptor("creatorDeposit", "uint64", "Creator's public deposit, in quote units", 0);
        s.fields[i++] = FieldDescriptor("creatorLock", "uint32", "Seconds the creator's tokens stay locked", 0);
    }
}
