// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {FHE, ebool, euint64, externalEuint64} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaConfig} from "@fhevm/solidity/config/ZamaConfig.sol";
import {ReentrancyGuardTransient} from "@openzeppelin/contracts/utils/ReentrancyGuardTransient.sol";
import {IERC20, SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {LibClone} from "solady/utils/LibClone.sol";
import {SafeTransferLib} from "solady/utils/SafeTransferLib.sol";

import {LauncherBase} from "src/flap/LauncherBase.sol";
import {LauncherDescription} from "src/flap/LauncherHelper.sol";
import {LaunchExtensionHelper} from "src/flap/LaunchExtensionHelper.sol";
import {Distribution, DistributionTarget} from "src/flap/Distribution.sol";
import {IPortal, IPortalTypes} from "src/flap/IPortal.sol";
import {IStrategy} from "src/flap/IStrategy.sol";
import {SealedAsset} from "src/SealedAsset.sol";

interface IQuoteConfig {
    function launchQuoteConfig(uint8 kind, address quote) external view returns (bool enabled, uint256 priceUsd);
}

interface IERC20Like {
    function balanceOf(address account) external view returns (uint256);
    function permit(address owner, address spender, uint256 value, uint256 deadline, uint8 v, bytes32 r, bytes32 s)
        external;
}

/// @notice What a creator fixes when opening a sealed launch. Money amounts are in quote units (see SealedAsset.rate).
struct SealedConfig {
    string name;
    string symbol;
    string meta; // IPFS CID of the token metadata
    bytes32 salt; // mined so that the token address ends in 7777
    address quote; // address(0) = BNB
    uint64 envelope; // what every wallet puts in, and the most it can commit
    uint64 minRaise;
    uint64 maxRaise;
    uint32 minWallets;
    uint32 startDelay;
    uint32 duration;
    uint16 buyTaxBps;
    uint16 sellTaxBps;
    uint32 taxDuration;
    uint16 creatorTaxBps; // split of the trading tax; the three add up to 10000
    uint16 burnBps;
    uint16 liquidityBps;
    address beneficiary; // receives creatorTaxBps of the tax; address(0) = creator
    address gateToken; // optional: hold this ERC-20 to take part
    uint256 gateMinBalance;
    uint64 creatorDeposit; // public, at the same price, locked
    uint32 creatorLock;
}

/// @title SealedLauncher
/// @notice One sealed fair launch on Flap Pool Launch.
///
///         Every wallet puts in the same public envelope and an encrypted number: how much of the envelope it commits.
///         The contract adds the numbers up without reading them. After the window, Zama's key holders decrypt one
///         value: the total if the minimum was reached, or a zero if it was not. One transaction then checks that
///         proof, launches the token on Flap with the pool and fixes one price for everyone. Tokens and unused money
///         are paid out as encrypted amounts.
///
///         If the launch does not happen, for any reason, each wallet takes back its whole envelope. A refund does not
///         need Zama, Flap, the creator or us, and shows the same amount for everyone.
///
/// @dev No owner, admin, pause or upgrade. Deployed as an EIP-1167 clone by SealedLauncherFactory.
contract SealedLauncher is LauncherBase, IStrategy, ReentrancyGuardTransient {
    // ───────────────────────────── constants ─────────────────────────────
    uint256 public constant TOTAL_SUPPLY = 1_000_000_000 ether;
    /// @notice Half the supply opens the pool, half goes to depositors, so the pool opens at the price they paid.
    uint256 public constant POOL_TOKEN = TOTAL_SUPPLY / 2;
    /// @dev Confidential units of the launched token: 6 decimals.
    uint256 internal constant TOKEN_RATE = 1e12;
    uint64 internal constant SHARE_UNITS = uint64((TOTAL_SUPPLY - POOL_TOKEN) / TOKEN_RATE);

    uint32 public constant MIN_DURATION = 5 minutes;
    uint32 public constant MAX_DURATION = 7 days;
    uint32 public constant MAX_START_DELAY = 7 days;
    /// @notice How long after the window the launch can still happen. After that, only refunds.
    uint32 public constant LAUNCH_GRACE = 1 days;
    uint32 public constant MIN_WALLETS = 3;
    /// @notice The least a wallet can commit is envelope / MIN_SEAL_DIVISOR, so that every envelope counts.
    uint64 public constant MIN_SEAL_DIVISOR = 100;
    uint32 public constant MIN_CREATOR_LOCK = 1 days;
    uint32 public constant MAX_CREATOR_LOCK = 365 days;
    /// @dev Flap refuses a pool worth less than $750 / (pool share of supply). Ours is half the supply.
    uint256 internal constant FLAP_FLOOR_USD = 1_500 ether;

    enum Phase {
        Upcoming, // the window has not opened
        Open, // deposits are open
        Ended, // the window is over, close() has not run
        Decrypting, // waiting for finalize() with Zama's proof
        Launched,
        Refunding
    }

    enum Step {
        Open,
        Closed,
        Launched,
        Failed
    }

    // ───────────────────────────── immutables (shared by all clones) ─────
    address public immutable factory;
    address public immutable assetImplementation;
    address public immutable treasury;
    uint16 public immutable feeBps;

    // ───────────────────────────── storage ───────────────────────────────
    SealedConfig internal _config;
    address public hub;
    address public creator;
    /// @notice Confidential version of the quote asset. Change is paid in it.
    SealedAsset public cash;
    uint256 public quoteRate;
    uint64 public startTime;
    uint64 public endTime;

    Step internal _step;
    bool internal _launching;
    bool public creatorSettled;
    /// @notice True once a zero was opened: the total was under the minimum and stays sealed.
    bool public minimumMissed;
    uint32 public walletCount;
    euint64 internal _total;
    /// @notice The only handle that is ever opened to the public. It holds the total, or zero if the minimum was missed.
    euint64 public revealHandle;

    /// @notice Zero until a successful launch.
    uint64 public total;
    uint64 public poolUsed; // part of the total that went into the launch, fee included
    uint64 public fee;
    uint64 public feeOwed;
    address public token;
    address public pool;
    /// @notice Confidential version of the launched token. Claims are paid in it.
    SealedAsset public shares;

    mapping(address account => euint64) internal _sealedAmount;
    mapping(address account => bool) public hasEnvelope;
    /// @notice True once the account was refunded or paid out.
    mapping(address account => bool) public settled;
    address[] internal _wallets;

    // ───────────────────────────── events ────────────────────────────────
    event EnvelopeSealed(address indexed account, uint256 wallets);
    event EnvelopeResealed(address indexed account);
    event Closed(bytes32 revealHandle);
    event Failed(bool enoughWallets);
    event Launched(address indexed token, address indexed pool, uint64 total, uint64 poolUsed, address shares);
    event Claimed(address indexed account);
    event CreatorClaimed(uint256 tokens);
    event Refunded(address indexed account);

    // ───────────────────────────── errors ────────────────────────────────
    error BadConfig(uint8 code);
    error AlreadyInitialized();
    error OnlyFactory();
    error NotOpen();
    error CreatorCannotSeal();
    error GateNotMet();
    error WrongValue();
    error TooEarly();
    error TooLate();
    error WrongStep();
    error NothingToClaim();
    error CreatorLocked();
    error UnexpectedDistribution();

    constructor(address factory_, address assetImplementation_, address treasury_, uint16 feeBps_) {
        factory = factory_;
        assetImplementation = assetImplementation_;
        treasury = treasury_;
        feeBps = feeBps_;
        endTime = 1;
    }

    // ───────────────────────────── creation ──────────────────────────────

    /// @dev Called once by the factory, in the transaction that deploys the clone. The factory has already moved an
    ///      ERC-20 creator deposit here; a BNB one arrives with the salt fee in msg.value.
    function initialize(address hub_, address creator_, SealedAsset cash_, SealedConfig calldata c) external payable {
        if (msg.sender != factory) revert OnlyFactory();
        if (endTime != 0) revert AlreadyInitialized();
        FHE.setCoprocessor(ZamaConfig.getBscCoprocessorConfig());

        hub = hub_;
        creator = creator_;
        cash = cash_;
        quoteRate = cash_.rate();
        _config = c;
        if (c.beneficiary == address(0)) _config.beneficiary = creator_;
        startTime = uint64(block.timestamp) + c.startDelay;
        endTime = startTime + c.duration;
        _validate(c);

        uint256 saltFee = IPortal(hub_).SALT_LOCK_FEE();
        uint256 expected = saltFee + (c.quote == address(0) ? uint256(c.creatorDeposit) * quoteRate : 0);
        if (msg.value != expected) revert WrongValue();
        IPortal(hub_).lockSalt{value: saltFee}(c.salt, uint8(IPortalTypes.LaunchKind.DIRECT_V2_POOL_TAX));

        _total = FHE.asEuint64(c.creatorDeposit);
        FHE.allowThis(_total);
    }

    function _validate(SealedConfig calldata c) internal view {
        if (bytes(c.name).length == 0 || bytes(c.name).length > 64) revert BadConfig(1);
        if (bytes(c.symbol).length == 0 || bytes(c.symbol).length > 16) revert BadConfig(2);
        if (bytes(c.meta).length == 0 || bytes(c.meta).length > 128) revert BadConfig(3);
        if (c.duration < MIN_DURATION || c.duration > MAX_DURATION) revert BadConfig(4);
        if (c.startDelay > MAX_START_DELAY) revert BadConfig(5);
        if (c.minWallets < MIN_WALLETS) revert BadConfig(6);
        if (c.envelope < MIN_SEAL_DIVISOR || c.envelope > c.maxRaise) revert BadConfig(7);
        if (c.minRaise > c.maxRaise) revert BadConfig(8);
        if (c.buyTaxBps < 100 || c.buyTaxBps > 1000 || c.sellTaxBps < 100 || c.sellTaxBps > 1000) revert BadConfig(9);
        if (c.taxDuration < 1 days || c.taxDuration > 3650 days) revert BadConfig(10);
        if (uint256(c.creatorTaxBps) + c.burnBps + c.liquidityBps != 10_000) revert BadConfig(11);
        if (c.gateToken == address(0) && c.gateMinBalance != 0) revert BadConfig(12);
        if (c.creatorDeposit > c.envelope) revert BadConfig(13);
        if (c.creatorDeposit > 0 && (c.creatorLock < MIN_CREATOR_LOCK || c.creatorLock > MAX_CREATOR_LOCK)) {
            revert BadConfig(14);
        }
        // A minimum Flap would refuse could never launch, yet would still open the total. Refuse it here instead.
        (bool enabled, uint256 priceUsd) = IQuoteConfig(hub).launchQuoteConfig(0, c.quote);
        if (!enabled) revert BadConfig(15);
        uint256 poolQuote = (c.minRaise - (uint256(c.minRaise) * feeBps) / 10_000) * quoteRate;
        if ((poolQuote * priceUsd) / 1 ether < FLAP_FLOOR_USD) revert BadConfig(16);
    }

    // ───────────────────────────── sealing ───────────────────────────────

    /// @notice Put in your envelope with an encrypted amount, or change the amount in the envelope you already have.
    ///         An amount above the envelope counts as the whole envelope; one below 1% counts as 1%.
    function seal(externalEuint64 input, bytes calldata proof) external payable nonReentrant {
        _seal(input, proof);
    }

    /// @notice Same, with an ERC-2612 signature instead of a separate approval.
    function sealWithPermit(
        externalEuint64 input,
        bytes calldata proof,
        uint256 deadline,
        uint8 v,
        bytes32 r,
        bytes32 s
    ) external nonReentrant {
        // Someone can submit the signature first. The approval then already exists, so a failure here is harmless.
        try IERC20Like(_config.quote).permit(msg.sender, address(this), envelopeValue(), deadline, v, r, s) {} catch {}
        _seal(input, proof);
    }

    function _seal(externalEuint64 input, bytes calldata proof) internal {
        SealedConfig storage c = _config;
        if (phase() != Phase.Open) revert NotOpen();

        euint64 amount = FHE.fromExternal(input, proof);
        amount = FHE.max(FHE.min(amount, c.envelope), c.envelope / MIN_SEAL_DIVISOR);

        if (hasEnvelope[msg.sender]) {
            if (msg.value != 0) revert WrongValue();
            _total = FHE.sub(_total, _sealedAmount[msg.sender]);
            emit EnvelopeResealed(msg.sender);
        } else {
            if (msg.sender == creator) revert CreatorCannotSeal();
            if (c.gateToken != address(0) && IERC20Like(c.gateToken).balanceOf(msg.sender) < c.gateMinBalance) {
                revert GateNotMet();
            }
            hasEnvelope[msg.sender] = true;
            _wallets.push(msg.sender);
            emit EnvelopeSealed(msg.sender, ++walletCount);
            if (c.quote == address(0)) {
                if (msg.value != envelopeValue()) revert WrongValue();
            } else {
                if (msg.value != 0) revert WrongValue();
                SafeTransferLib.safeTransferFrom(c.quote, msg.sender, address(this), envelopeValue());
            }
        }

        _total = FHE.add(_total, amount);
        FHE.allowThis(_total);
        _sealedAmount[msg.sender] = amount;
        FHE.allowThis(amount);
        FHE.allow(amount, msg.sender);
    }

    // ───────────────────────────── settlement ────────────────────────────

    /// @notice After the window. Asks Zama to decrypt the total, or a zero if the minimum was missed. With too few
    ///         wallets nothing is decrypted at all. Anyone can call.
    function close() external nonReentrant {
        if (_step != Step.Open) revert WrongStep();
        if (block.timestamp < endTime) revert TooEarly();
        if (block.timestamp >= launchDeadline()) revert TooLate();
        if (walletCount < _config.minWallets) {
            _step = Step.Failed;
            emit Failed(false);
            return;
        }
        ebool reached = FHE.ge(_total, _config.minRaise);
        euint64 handle = FHE.select(reached, _total, FHE.asEuint64(0));
        FHE.makePubliclyDecryptable(handle);
        revealHandle = handle;
        _step = Step.Closed;
        emit Closed(euint64.unwrap(handle));
    }

    /// @notice Hand in the decrypted value with Zama's proof. Launches the token, or opens refunds if it is zero.
    ///         Anyone can call. If Flap refuses, the call reverts and can be repeated until the deadline.
    function finalize(uint64 clearTotal, bytes calldata proof) external nonReentrant {
        if (_step != Step.Closed) revert WrongStep();
        if (block.timestamp >= launchDeadline()) revert TooLate();
        bytes32[] memory handles = new bytes32[](1);
        handles[0] = euint64.unwrap(revealHandle);
        FHE.checkSignatures(handles, abi.encode(clearTotal), proof);

        if (clearTotal == 0) {
            _step = Step.Failed;
            minimumMissed = true;
            emit Failed(true);
            return;
        }
        _step = Step.Launched;
        _launch(clearTotal);
    }

    function _launch(uint64 clearTotal) internal {
        SealedConfig storage c = _config;
        uint64 used = clearTotal < c.maxRaise ? clearTotal : c.maxRaise;
        uint64 fee_ = uint64((uint256(used) * feeBps) / 10_000);
        total = clearTotal;
        poolUsed = used;
        fee = fee_;

        uint256 poolQuote = uint256(used - fee_) * quoteRate;
        uint256 value;
        if (c.quote == address(0)) value = poolQuote;
        else SafeTransferLib.safeApproveWithRetry(c.quote, hub, poolQuote);

        IPortalTypes.CreatorBuyParams memory noCreatorBuy;
        Distribution memory toDepositors = Distribution({
            target: DistributionTarget.EXPLICIT,
            strategy: address(this),
            amount: uint128(TOTAL_SUPPLY - POOL_TOKEN),
            configData: ""
        });
        _launching = true;
        (address token_, address pool_) =
            IPortal(hub).launchTaxTokenV2{value: value}(_launchParams(poolQuote), toDepositors, noCreatorBuy);
        _launching = false;
        token = token_;
        pool = pool_;

        // The creator's part is public, so it stays in the plain token. Everything else becomes confidential.
        (uint64 creatorShares, uint64 creatorChange) = _creatorAmounts();
        SealedAsset shares_ = SealedAsset(LibClone.clone(assetImplementation));
        shares_.initialize(
            token_, 6, TOKEN_RATE, string.concat("Sealed ", c.name), string.concat("s", c.symbol)
        );
        shares = shares_;
        SafeTransferLib.safeApprove(token_, address(shares_), uint256(SHARE_UNITS - creatorShares) * TOKEN_RATE);
        shares_.wrap(address(this), SHARE_UNITS - creatorShares);

        uint64 change = uint64(uint256(walletCount) * c.envelope + c.creatorDeposit - used - creatorChange);
        if (c.quote == address(0)) {
            cash.wrap{value: uint256(change) * quoteRate}(address(this), change);
        } else {
            SafeTransferLib.safeApproveWithRetry(c.quote, address(cash), uint256(change) * quoteRate);
            cash.wrap(address(this), change);
        }

        emit Launched(token_, pool_, clearTotal, used, address(shares_));

        // A treasury that cannot receive must not stop the launch.
        if (fee_ > 0 && !_trySend(treasury, uint256(fee_) * quoteRate)) feeOwed = fee_;
    }

    function _launchParams(uint256 poolQuote) internal view returns (IPortalTypes.CreateTaxTokenParams memory p) {
        SealedConfig storage c = _config;
        p.name = c.name;
        p.symbol = c.symbol;
        p.meta = c.meta;
        p.totalSupply = TOTAL_SUPPLY;
        p.salt = c.salt;
        p.quoteToken = c.quote;
        p.poolQuote = poolQuote;
        p.poolToken = POOL_TOKEN;
        p.buyTaxRate = c.buyTaxBps;
        p.sellTaxRate = c.sellTaxBps;
        p.taxDuration = c.taxDuration;
        p.antiFarmerDuration = 1 days;
        p.feeConfigs = new IPortalTypes.FeeConfig[](3);
        if (c.creatorTaxBps > 0) {
            p.feeConfigs[0] = IPortalTypes.FeeConfig(
                IPortalTypes.FeeSlotType.MARKETING,
                c.creatorTaxBps,
                abi.encode(IPortalTypes.FeeConfigMarket(c.beneficiary))
            );
        }
        if (c.burnBps > 0) p.feeConfigs[1] = IPortalTypes.FeeConfig(IPortalTypes.FeeSlotType.DEFLATION, c.burnBps, "");
        if (c.liquidityBps > 0) {
            p.feeConfigs[2] = IPortalTypes.FeeConfig(IPortalTypes.FeeSlotType.LP_BPS, c.liquidityBps, "");
        }
        (p.extensionID, p.extensionData) = LaunchExtensionHelper.encodeCreator(creator);
        p.commissionReceiver = treasury;
    }

    /// @inheritdoc IStrategy
    /// @dev Flap's callback inside _launch(): pull the depositors' half of the supply.
    function initializeDistribution(address token_, uint256 amount, bytes calldata, bytes32) external override onlyHub {
        if (!_launching || amount != TOTAL_SUPPLY - POOL_TOKEN) revert UnexpectedDistribution();
        SafeTransferLib.safeTransferFrom(token_, msg.sender, address(this), amount);
        emit FlapDistributionInitialized(token_, amount);
    }

    // ───────────────────────────── payouts ───────────────────────────────

    /// @notice Pay out tokens and change for these accounts, as encrypted amounts. Anyone can call for anyone: the
    ///         payout only ever goes to the account itself. Accounts already paid, or without an envelope, are skipped.
    ///         Three accounts fit into one transaction under Zama's compute limit.
    function claim(address[] calldata accounts) external nonReentrant {
        if (_step != Step.Launched) revert WrongStep();
        for (uint256 i; i < accounts.length; ++i) {
            address account = accounts[i];
            if (!hasEnvelope[account] || settled[account]) continue;
            settled[account] = true;

            euint64 amount = _sealedAmount[account];
            euint64 share = FHE.mulDiv(amount, SHARE_UNITS, total);
            // When the raise was over its maximum, everyone keeps the same fraction in. Rounded up by one unit, so the
            // change paid out can never exceed the change that exists.
            euint64 kept = poolUsed == total ? amount : FHE.add(FHE.mulDiv(amount, poolUsed, total), 1);
            euint64 change = FHE.sub(_config.envelope, kept);

            FHE.allowTransient(share, address(shares));
            shares.confidentialTransfer(account, share);
            FHE.allowTransient(change, address(cash));
            cash.confidentialTransfer(account, change);
            emit Claimed(account);
        }
    }

    /// @notice The creator's public allocation, after its lock. Unused money from it comes back at the same time.
    function claimCreator() external nonReentrant {
        if (_step != Step.Launched) revert WrongStep();
        if (_config.creatorDeposit == 0 || creatorSettled) revert NothingToClaim();
        if (block.timestamp < creatorUnlockTime()) revert CreatorLocked();
        creatorSettled = true;
        (uint64 creatorShares, uint64 creatorChange) = _creatorAmounts();
        SafeTransferLib.safeTransfer(token, creator, uint256(creatorShares) * TOKEN_RATE);
        if (creatorChange > 0) _send(creator, uint256(creatorChange) * quoteRate);
        emit CreatorClaimed(uint256(creatorShares) * TOKEN_RATE);
    }

    function _creatorAmounts() internal view returns (uint64 creatorShares, uint64 creatorChange) {
        uint64 dep = _config.creatorDeposit;
        if (dep == 0) return (0, 0);
        creatorShares = uint64((uint256(dep) * SHARE_UNITS) / total);
        if (poolUsed != total) creatorChange = dep - uint64((uint256(dep) * poolUsed) / total) - 1;
    }

    /// @notice Give these accounts their whole envelopes back. Open once the launch has failed, or once the deadline
    ///         passed without one. Needs no decryption. Anyone can call for anyone.
    function refund(address[] calldata accounts) external nonReentrant {
        if (phase() != Phase.Refunding) revert WrongStep();
        uint256 value = envelopeValue();
        for (uint256 i; i < accounts.length; ++i) {
            address account = accounts[i];
            if (account == creator) {
                if (creatorSettled || _config.creatorDeposit == 0) continue;
                creatorSettled = true;
                if (_trySend(account, uint256(_config.creatorDeposit) * quoteRate)) emit Refunded(account);
                else creatorSettled = false;
                continue;
            }
            if (!hasEnvelope[account] || settled[account]) continue;
            settled[account] = true;
            // An account that rejects the money is skipped and can try again, so it cannot hold up the others.
            if (_trySend(account, value)) emit Refunded(account);
            else settled[account] = false;
        }
    }

    /// @notice Send the platform fee on when the treasury could not receive it at launch.
    function sendOwedFee() external nonReentrant {
        uint64 owed = feeOwed;
        if (owed == 0) revert NothingToClaim();
        feeOwed = 0;
        _send(treasury, uint256(owed) * quoteRate);
    }

    function _send(address to, uint256 value) internal {
        if (_config.quote == address(0)) SafeTransferLib.safeTransferETH(to, value);
        else SafeTransferLib.safeTransfer(_config.quote, to, value);
    }

    function _trySend(address to, uint256 value) internal returns (bool) {
        if (_config.quote == address(0)) {
            return SafeTransferLib.trySafeTransferETH(to, value, SafeTransferLib.GAS_STIPEND_NO_GRIEF);
        }
        return SafeERC20.trySafeTransfer(IERC20(_config.quote), to, value);
    }

    // ───────────────────────────── views ─────────────────────────────────

    function phase() public view returns (Phase) {
        if (_step == Step.Launched) return Phase.Launched;
        if (_step == Step.Failed || block.timestamp >= launchDeadline()) return Phase.Refunding;
        if (_step == Step.Closed) return Phase.Decrypting;
        if (block.timestamp < startTime) return Phase.Upcoming;
        return block.timestamp < endTime ? Phase.Open : Phase.Ended;
    }

    function config() external view returns (SealedConfig memory) {
        return _config;
    }

    /// @notice The envelope in the quote asset's own decimals.
    function envelopeValue() public view returns (uint256) {
        return uint256(_config.envelope) * quoteRate;
    }

    function launchDeadline() public view returns (uint256) {
        return uint256(endTime) + LAUNCH_GRACE;
    }

    function creatorUnlockTime() public view returns (uint256) {
        return uint256(endTime) + _config.creatorLock;
    }

    /// @notice Handle of an account's encrypted amount. Only that account can decrypt it.
    function sealedAmountOf(address account) external view returns (euint64) {
        return _sealedAmount[account];
    }

    function wallets(uint256 from, uint256 count) external view returns (address[] memory page) {
        uint256 length = _wallets.length;
        if (from >= length) return page;
        if (count > length - from) count = length - from;
        page = new address[](count);
        for (uint256 i; i < count; ++i) {
            page[i] = _wallets[from + i];
        }
    }

    function _getHub() internal view override returns (address) {
        return hub;
    }

    function _description() internal view override returns (LauncherDescription memory d) {
        d.name = _config.name;
        d.symbol = _config.symbol;
        d.quoteToken = _config.quote;
        d.targetRaise = uint256(_config.minRaise) * quoteRate;
        d.poolTokenRatio = (POOL_TOKEN * 1 ether) / TOTAL_SUPPLY;
        d.titleZh = unicode"密封公平发射";
        d.titleEn = "Sealed fair launch";
        d.summaryZh =
            unicode"每个钱包放入相同的信封，实际投入金额保持加密。窗口结束后只公开总额，所有人以同一价格获得代币。未达到最低目标时，全额退回信封。";
        d.summaryEn =
            "Every wallet puts in the same envelope and the amount it commits stays encrypted. After the window only the total is opened, and everyone gets the same price. If the minimum is missed, every envelope is returned in full.";
    }
}
