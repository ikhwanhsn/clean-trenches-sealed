// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {FHE, euint64, externalEuint64} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaConfig} from "@fhevm/solidity/config/ZamaConfig.sol";
import {ERC7984} from "@openzeppelin/confidential-contracts/token/ERC7984/ERC7984.sol";
import {ReentrancyGuardTransient} from "@openzeppelin/contracts/utils/ReentrancyGuardTransient.sol";
import {EnumerableSet} from "@openzeppelin/contracts/utils/structs/EnumerableSet.sol";
import {SafeTransferLib} from "solady/utils/SafeTransferLib.sol";

/// @title SealedAsset
/// @notice An ERC-7984 confidential token backed one to one by a public asset: native BNB, or one ERC-20.
///         Balances and transfers are encrypted. Wrapping and unwrapping are public, amount included.
///         Clean Trenches uses it for two things: the change a depositor gets back after a sealed launch, and the
///         launched token itself, so that a claim shows no amount.
/// @dev No owner, pause, denylist, observer or upgrade path. Deployed as an EIP-1167 clone.
contract SealedAsset is ERC7984, ReentrancyGuardTransient {
    using EnumerableSet for EnumerableSet.Bytes32Set;

    /// @notice After this long without a decryption proof, the holder can take an unwrap back.
    uint256 public constant UNWRAP_TIMEOUT = 1 days;

    struct Unwrap {
        address owner;
        address to;
        uint64 requestedAt;
    }

    /// @notice The public asset behind this token. address(0) is native BNB.
    address public underlying;
    /// @notice Smallest units of the underlying asset per confidential unit.
    uint256 public rate;
    bool private _initialized;
    uint8 private _decimals;
    string private _assetName;
    string private _assetSymbol;

    mapping(bytes32 id => Unwrap) public unwraps;
    mapping(address owner => EnumerableSet.Bytes32Set) private _openUnwraps;

    event Wrapped(address indexed to, uint64 amount);
    event UnwrapRequested(bytes32 indexed id, address indexed owner, address indexed to);
    event UnwrapFinalized(bytes32 indexed id, address indexed to, uint64 amount);
    event UnwrapCancelled(bytes32 indexed id, address indexed owner);

    error AlreadyInitialized();
    error WrongValue();
    error UnknownUnwrap();
    error UnwrapExists();
    error TooEarly();
    error NotOwner();

    constructor() ERC7984("", "", "") {
        _initialized = true;
    }

    function initialize(address underlying_, uint8 decimals_, uint256 rate_, string calldata name_, string calldata symbol_)
        external
    {
        if (_initialized) revert AlreadyInitialized();
        _initialized = true;
        underlying = underlying_;
        rate = rate_;
        _decimals = decimals_;
        _assetName = name_;
        _assetSymbol = symbol_;
        FHE.setCoprocessor(ZamaConfig.getBscCoprocessorConfig());
    }

    function name() public view override returns (string memory) {
        return _assetName;
    }

    function symbol() public view override returns (string memory) {
        return _assetSymbol;
    }

    function decimals() public view override returns (uint8) {
        return _decimals;
    }

    /// @notice Lock `amount` units of the public asset and mint the same confidential amount to `to`.
    function wrap(address to, uint64 amount) external payable nonReentrant {
        if (underlying == address(0)) {
            if (msg.value != amount * rate) revert WrongValue();
        } else {
            if (msg.value != 0) revert WrongValue();
            SafeTransferLib.safeTransferFrom(underlying, msg.sender, address(this), amount * rate);
        }
        // Past this supply the encrypted mint would add zero without reverting, and the money would be lost.
        uint256 held =
            underlying == address(0) ? address(this).balance : SafeTransferLib.balanceOf(underlying, address(this));
        if (held / rate > type(uint64).max) revert WrongValue();
        _mint(to, FHE.asEuint64(amount));
        emit Wrapped(to, amount);
    }

    /// @notice Start turning an encrypted amount back into the public asset. The amount becomes public.
    function unwrap(address to, externalEuint64 input, bytes calldata proof) external returns (bytes32 id) {
        return _requestUnwrap(to, FHE.fromExternal(input, proof));
    }

    /// @notice Same, for the caller's whole balance.
    function unwrapAll(address to) external returns (bytes32 id) {
        return _requestUnwrap(to, confidentialBalanceOf(msg.sender));
    }

    function _requestUnwrap(address to, euint64 amount) internal returns (bytes32 id) {
        if (to == address(0)) revert ERC7984InvalidReceiver(to);
        // An amount above the balance burns an encrypted zero, so the request then pays out zero.
        euint64 burned = _burn(msg.sender, amount);
        FHE.makePubliclyDecryptable(burned);
        id = euint64.unwrap(burned);
        if (!_openUnwraps[msg.sender].add(id) || unwraps[id].owner != address(0)) revert UnwrapExists();
        unwraps[id] = Unwrap(msg.sender, to, uint64(block.timestamp));
        emit UnwrapRequested(id, msg.sender, to);
    }

    /// @notice Unwraps of this owner that were neither paid out nor taken back.
    function openUnwraps(address owner) external view returns (bytes32[] memory) {
        return _openUnwraps[owner].values();
    }

    /// @notice Pay out an unwrap with Zama's decryption proof. Anyone can call; the money only goes to the recipient.
    function finalizeUnwrap(bytes32 id, uint64 amount, bytes calldata proof) external nonReentrant {
        Unwrap memory u = unwraps[id];
        address to = u.to;
        if (to == address(0)) revert UnknownUnwrap();
        delete unwraps[id];
        _openUnwraps[u.owner].remove(id);

        bytes32[] memory handles = new bytes32[](1);
        handles[0] = id;
        FHE.checkSignatures(handles, abi.encode(amount), proof);

        emit UnwrapFinalized(id, to, amount);
        if (underlying == address(0)) SafeTransferLib.safeTransferETH(to, amount * rate);
        else SafeTransferLib.safeTransfer(underlying, to, amount * rate);
    }

    /// @notice Put the amount back into the holder's encrypted balance when no proof arrived in time, or when the
    ///         recipient cannot receive the asset.
    function cancelUnwrap(bytes32 id) external {
        Unwrap memory u = unwraps[id];
        if (u.owner == address(0)) revert UnknownUnwrap();
        if (u.owner != msg.sender) revert NotOwner();
        if (block.timestamp < u.requestedAt + UNWRAP_TIMEOUT) revert TooEarly();
        delete unwraps[id];
        _openUnwraps[u.owner].remove(id);
        _mint(u.owner, euint64.wrap(id));
        emit UnwrapCancelled(id, u.owner);
    }
}
