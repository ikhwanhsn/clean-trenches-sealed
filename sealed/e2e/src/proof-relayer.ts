// Feasibility check against the live Zama testnet, no gas needed:
// 1. encrypt an amount in Node and have the relayer return a signed input proof, then verify it on-chain (eth_call)
// 2. publicly decrypt a handle another BSC testnet app already opened, then verify the KMS proof on-chain (eth_call)
import { createPublicClient, createWalletClient, encodeAbiParameters, http, parseAbi, parseAbiItem } from "viem";
import { privateKeyToAccount, generatePrivateKey } from "viem/accounts";
import { bscTestnet as viemBsc } from "viem/chains";
import { MemoryStorage, ZamaSDK } from "@zama-fhe/sdk";
import { bscTestnet } from "@zama-fhe/sdk/chains";
import { createConfig } from "@zama-fhe/sdk/viem";
import { node } from "@zama-fhe/sdk/node";

const rpc = process.env.BSC_TESTNET_RPC_URL ?? "https://bsc-testnet-rpc.publicnode.com";
const account = privateKeyToAccount(generatePrivateKey());
const publicClient = createPublicClient({ chain: viemBsc, transport: http(rpc) });
const walletClient = createWalletClient({ account, chain: viemBsc, transport: http(rpc) });
const sdk = new ZamaSDK(
  createConfig({ chains: [{ ...bscTestnet, network: rpc }], publicClient, walletClient, storage: new MemoryStorage(), relayers: { 97: node() } }),
);
const contractAddress = privateKeyToAccount(generatePrivateKey()).address;

let t = Date.now();
const { encryptedValues, inputProof } = await sdk.encrypt({ values: [{ value: 370_000_000n, type: "euint64" }], contractAddress, userAddress: account.address });
console.log("encrypt + relayer proof", Date.now() - t, "ms", encryptedValues[0]);
const verified = await publicClient.readContract({
  address: bscTestnet.inputVerifierContractAddress,
  abi: parseAbi(["function verifyInput((address userAddress,address contractAddress) context, bytes32 inputHandle, bytes inputProof) returns (bytes32)"]),
  functionName: "verifyInput",
  args: [{ userAddress: account.address, contractAddress }, encryptedValues[0]!, inputProof],
  account: "0x24f6bBCd97E2FE90E43cb9C32B89A9828d8Ece08",
}).catch((e) => "FAILED " + e.message.split("\n")[0]);
console.log("on-chain InputVerifier:", verified);

const head = await publicClient.getBlockNumber();
let handle: `0x${string}` | undefined;
for (let to = head, i = 0; i < 300 && !handle; i++, to -= 9_000n) {
  const logs = await publicClient.getLogs({ address: bscTestnet.aclContractAddress, event: parseAbiItem("event AllowedForDecryption(address indexed caller, bytes32[] handlesList)"), fromBlock: to - 8_999n, toBlock: to });
  handle = logs.at(-1)?.args.handlesList?.[0];
  if (handle) console.log("handle opened by", logs.at(-1)!.args.caller, "block", logs.at(-1)!.blockNumber);
}
if (!handle) throw new Error("no public handle found");
t = Date.now();
const res = await sdk.decryption.decryptPublicValues([handle]);
console.log("public decryption", Date.now() - t, "ms", res);
await publicClient.simulateContract({
  account,
  address: bscTestnet.kmsContractAddress,
  abi: parseAbi(["function verifyDecryptionEIP712KMSSignatures(bytes32[] handlesList, bytes decryptedResult, bytes decryptionProof) returns (bool)"]),
  functionName: "verifyDecryptionEIP712KMSSignatures",
  args: [[handle], res.abiEncodedClearValues, res.decryptionProof],
}).then((r) => console.log("on-chain KMSVerifier:", r.result));
sdk.terminate();
process.exit(0);
