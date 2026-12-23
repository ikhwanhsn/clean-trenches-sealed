// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {TestFhevm} from "@fhevm/forge/TestFhevm.sol";

/// @notice Puts Zama's cleartext test stack on a local anvil node (chain id 31337). Local development only: on that
///         stack nothing is really encrypted.
///         ANVIL_RPC_URL=http://127.0.0.1:8546 forge test --match-path test/local/LocalStack.t.sol
contract LocalStack is TestFhevm {
    function test_provision() public {
        vm.skip(!vm.envExists("ANVIL_RPC_URL"));
        fhevm.createSelectFork(getFhevmChain("anvil"));
    }
}
