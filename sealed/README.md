# Sealed launches

A fair launch on [Flap Pool Launch](https://docs.flap.sh) where nobody can see how much anyone put in, built with [Zama](https://docs.zama.org) fully homomorphic encryption on BNB Smart Chain testnet.

Every wallet puts in the same envelope. How much of it counts is encrypted in the browser. After the window only the total is opened, and one transaction launches the token on Flap at one price for everyone.

> Unaudited. BSC testnet and local fork only. The deploy script refuses any other chain. Zama has no mainnet on BNB Chain yet, and Flap must approve a launcher factory before it can be used on mainnet.

## Why

In a public pooled launch the pool is a live signal. Bots watch it and come in during the last seconds, and big wallets get copied. Commit and reveal hides amounts, but anyone who forgets to reveal loses the seat, and in the end every amount is public.

## How a launch goes

```mermaid
sequenceDiagram
  participant C as Creator
  participant W as Wallets
  participant L as SealedLauncher
  participant Z as Zama
  participant F as Flap Portal
  C->>F: newLauncher(factory, terms)
  F->>L: create, lock the 7777 address
  W->>L: seal(encrypted amount) + the same envelope
  Note over L: adds encrypted numbers, reads none
  W->>L: close(), anyone, after the window
  L->>Z: open one value: the total, or 0 if under the minimum
  Z-->>W: value + signed proof
  W->>L: finalize(value, proof), anyone
  L->>F: launchTaxTokenV2: token and pool in one transaction
  L-->>W: claim(): tokens and change as encrypted balances
```

| Step | Who can do it | If it does not happen |
|---|---|---|
| `seal` | any wallet except the creator, once; the number inside can be changed until the window closes | nothing |
| `close` | anyone, after the window | 24 hours after the window, refunds open |
| `finalize` | anyone with Zama's proof | same |
| `claim` | anyone, for anyone; it only pays the owner | tokens wait, with no deadline |
| `refund` | anyone, for anyone; it only pays the owner | money waits, with no deadline |

There is no reveal step for depositors. A depositor who never comes back can still be paid by anyone.

## Who can see what

| | Everyone | The depositor | Creator, us, Flap | Zama's key holders |
|---|---|---|---|---|
| Which wallets take part, and when | yes | yes | yes | yes |
| The envelope each wallet sent | yes, always the same | yes | yes | yes |
| How much of it a wallet commits | no | own only | no | only if enough of them break the rules together |
| The total, during the window | only a range: 1% to 100% of all envelopes | same | same | same as above |
| The total, after a launch | yes | yes | yes | yes |
| The total, when the minimum is missed | only that it was under the minimum | same | same | same as above |
| Tokens and change paid to a wallet | no | own only | no | same as above |
| An amount taken out of an encrypted balance | yes | yes | yes | yes |

## Threat model

**What the design stops**

- *Watching the pool and jumping in at the end.* The contract never exposes a running total. It is one ciphertext, and only `close()` can open it.
- *Reading an amount from the money that moved.* Zama hides numbers inside contracts, not transfers into them. So the contract, not the app, forces every wallet to send exactly the envelope.
- *Reading an amount from a refund.* A refund is the whole envelope for everyone.
- *Probing the maximum.* No deposit is ever refused for being too much, so a refusal cannot be used to work out the total. Over the maximum, everyone keeps the same fraction.
- *Copying a ciphertext.* The input proof is bound to the wallet and the contract.
- *Blocking the launch.* `close`, `finalize`, `claim` and `refund` are open to all. A wallet that rejects its money is skipped. Opening the PancakeSwap pair first does not stop the launch (fork tested).
- *Stuck money.* If Zama or Flap stops answering, refunds open 24 hours after the window. They need no decryption, no Flap and no person.
- *A minimum that cannot launch.* Flap refuses small pools. The contract refuses such a minimum at creation, because it would open a total for a launch that can never happen.

**What it does not stop**

- **Wallet addresses and timing are public.** This is not anonymity.
- **One person can control every other wallet.** They then subtract their own numbers from the total and read yours. A launch needs at least 3 wallets, enforced by the contract, and creators can ask for more. That raises the price of the attack and does not remove it.
- **Taking money out shows it.** Unwrapping tokens shows how many. Unwrapping all your change shows what you committed: envelope minus change. The app says so at that button. Take out part, or leave it.
- **A launch that runs out of time after `close()`.** If the minimum was reached but nobody finished within 24 hours, everyone is refunded, and the total can still be opened by anyone. Single amounts stay sealed.
- **Trust in Zama.** Enough of its key holders acting together could decrypt everything. If they stop, no launch happens and refunds open.
- **Trust in Flap.** Flap can upgrade its Portal. It cannot change our launchers: the factory's upgrade hook reverts.
- **Whoever serves the web app** could show you a changed page. The contracts are the same from any other client.

## No admin

`SealedLauncher`, `SealedAsset` and the factory have no owner, no pause, no upgrade and no withdraw function. The fee (1%, at most 3%, fixed at deployment) is taken only from a launch that happens. If the treasury cannot receive it, the launch goes through anyway.

## Check a result yourself

"Check it" on a launched page does this from the reader's own browser:

1. asks Zama for the opened value again and has the verifier contract on BSC check the signatures;
2. compares it with the total the launch used;
3. reads how much went into the pool;
4. reads how much of the pool's liquidity is burned.

What the public cannot check is a single wallet's share. Each wallet checks its own by reading its balance.

## Contracts

| File | What it is |
|---|---|
| `contracts/src/SealedLauncher.sol` | one launch: envelopes, encrypted sum, settlement, payouts, refunds |
| `contracts/src/SealedAsset.sol` | ERC-7984 token backed one to one by BNB, a dollar token or the launched token |
| `contracts/src/SealedLauncherFactory.sol` | Flap launcher factory; makes immutable clones |
| `contracts/src/flap/` | Flap's interfaces and base contracts, from [flap-sh/FlapPoolLaunchVaultExample](https://github.com/flap-sh/FlapPoolLaunchVaultExample) at 29334f6 |

Limits worth knowing: three accounts fit in one `claim` transaction under Zama's compute limit. BNB is counted in gwei and dollars in millionths inside the encrypted numbers.

## Run it

Needs Foundry, Node 24 and pnpm.

```bash
cd sealed/contracts && pnpm install && pnpm test          # unit and fuzz
BSC_TESTNET_RPC_URL=https://bsc-testnet-rpc.publicnode.com pnpm test:fork   # against the deployed Flap Portal

scripts/sealed-local.sh --seed                            # fork of BSC testnet with five demo launches
cd web && pnpm dev                                        # then open /sealed
cd sealed/e2e && NETWORK=local pnpm e2e                   # whole life of two launches, every step checked
node web/e2e/sealed-flows.mjs                             # the same through the browser
```

On the local fork the Flap contracts are the deployed ones, but Zama is replaced by its own cleartext test stack. **Nothing is secret there.** Privacy is checked on BSC testnet only.

Hosting the web app: send `Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Embedder-Policy: credentialless` for `/sealed` and `/assets` (both or neither, or the create page cannot start its address search), so encryption can use several threads. In our test against the live Zama testnet that took 9 seconds instead of 15.

### BSC testnet

```bash
cd sealed/contracts && forge script script/Deploy.s.sol --rpc-url $BSC_TESTNET_RPC_URL --private-key $DEPLOYER_KEY --broadcast
cd ../e2e && FACTORY=0x... pnpm e2e       # writes deployments/bsc-testnet-run.json
FACTORY=0x... pnpm keeper                 # optional: closes and launches without anyone pressing a button
```

**Status: not deployed yet.** The addresses and transactions of the first run will be listed here.
