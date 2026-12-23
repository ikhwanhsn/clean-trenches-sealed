// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {ERC20Permit} from "@openzeppelin/contracts/token/ERC20/extensions/ERC20Permit.sol";
import {Distribution} from "src/flap/Distribution.sol";
import {ILauncherFactory} from "src/flap/ILauncher.sol";
import {IPortalTypes} from "src/flap/IPortal.sol";
import {IStrategy} from "src/flap/IStrategy.sol";

/// @dev Test dollars, mintable by anyone, like the quote token Flap enabled on BSC testnet.
contract MockUSD is ERC20Permit {
    constructor() ERC20("USD", "USD") ERC20Permit("USD") {}

    function mint(address to, uint256 amount) external {
        _mint(to, amount);
    }
}

contract MockToken is ERC20 {
    constructor(string memory n, string memory s, uint256 supply) ERC20(n, s) {
        _mint(msg.sender, supply);
    }
}

/// @dev Follows the rules of the Pool Launch Portal that the launcher depends on. The fork tests run the same flows
///      against the deployed Portal.
contract MockPortal {
    uint256 public constant SALT_LOCK_FEE = 0.005 ether;
    mapping(bytes32 => address) public lockedBy;
    mapping(address => bool) public recorded;
    mapping(address => bool) public launched;
    bool public refuse;
    uint256 public bnbPrice = 600 ether;
    address public immutable usd;

    constructor(address usd_) {
        usd = usd_;
    }

    function setRefuse(bool v) external {
        refuse = v;
    }

    function setBnbPrice(uint256 v) external {
        bnbPrice = v;
    }

    function launchQuoteConfig(uint8, address quote) public view returns (bool, uint256) {
        if (quote == address(0)) return (true, bnbPrice);
        if (quote == usd) return (true, 1 ether);
        return (false, 0);
    }

    function newLauncher(address factory, bytes calldata data) external payable returns (address launcher) {
        launcher = ILauncherFactory(factory).newLauncher{value: msg.value}(msg.sender, data);
        recorded[launcher] = true;
    }

    function lockSalt(bytes32 salt, uint8) external payable {
        require(msg.value == SALT_LOCK_FEE && lockedBy[salt] == address(0), "salt");
        lockedBy[salt] = msg.sender;
    }

    function launchTaxTokenV2(
        IPortalTypes.CreateTaxTokenParams calldata p,
        Distribution calldata d,
        IPortalTypes.CreatorBuyParams calldata
    ) external payable returns (address token, address pool) {
        require(!refuse, "paused");
        require(recorded[msg.sender] && !launched[msg.sender] && lockedBy[p.salt] == msg.sender, "launcher");
        (, uint256 price) = launchQuoteConfig(0, p.quoteToken);
        require(p.poolQuote * price / 1 ether >= 750 ether * p.totalSupply / p.poolToken, "LaunchLiquidityTooLow");
        launched[msg.sender] = true;
        pool = address(uint160(uint256(keccak256(abi.encode(p.salt)))));
        if (p.quoteToken == address(0)) {
            require(msg.value == p.poolQuote, "value");
            payable(pool).transfer(msg.value);
        } else {
            ERC20(p.quoteToken).transferFrom(msg.sender, pool, p.poolQuote);
        }
        MockToken t = new MockToken(p.name, p.symbol, p.totalSupply);
        token = address(t);
        t.transfer(pool, p.poolToken);
        t.approve(d.strategy, d.amount);
        IStrategy(d.strategy).initializeDistribution(token, d.amount, d.configData, 0);
        require(t.allowance(address(this), d.strategy) == 0, "allowance");
    }
}

/// @dev A wallet that refuses BNB, and can try to take its refund twice when it accepts it.
contract AwkwardWallet {
    bool public accepts;
    address public target;
    bytes public reenterWith;
    bool public reentered;

    function set(bool accepts_, address target_, bytes calldata reenterWith_) external {
        (accepts, target, reenterWith) = (accepts_, target_, reenterWith_);
    }

    function run(address to, uint256 value, bytes calldata data) external {
        (bool ok, bytes memory err) = to.call{value: value}(data);
        if (!ok) {
            assembly {
                revert(add(err, 32), mload(err))
            }
        }
    }

    receive() external payable {
        require(accepts, "no");
        if (reenterWith.length > 0) (reentered,) = target.call(reenterWith);
    }
}
