# Clean Trenches Sealed

**A fair token launch where nobody can see how much anyone put in.** Built with [Zama](https://docs.zama.org) encryption and [Flap Pool Launch](https://docs.flap.sh), live on BNB Smart Chain testnet.

In a public launch the pool is a live signal. Bots wait for the last seconds, when they know its size, and the biggest wallet gets copied. Here every wallet hands over the same envelope, and how much of it counts is encrypted in the browser. After the window one number is opened, the total, and one transaction launches the token at one price for everyone.

![Five wallets with identical envelopes. This page is a simulation](docs/find-the-whale.png)

*The walkthrough at `/sealed/try`. It is a simulation and says so. Everything below runs on BSC testnet.*

## Try it in two minutes

1. **Find the whale**, `/sealed/try`. No wallet. Five wallets, one of them far bigger than the rest: easy to spot in a public launch, impossible in a sealed one.
2. **Join a real launch.** Open a launch marked *Open* and press *Try it with a test wallet*. It is made in your browser, and test USD is free. If the site has its gas wallet switched on, one button also sends you test BNB for gas.
3. **Check a finished one.** On a launched page press *Check it*. Your browser asks Zama for the opened total again and has the verifier contract on BSC check the signatures. No wallet needed.

To run it yourself: `cd web && pnpm install && pnpm dev`, then open http://localhost:5173. It talks to BSC testnet directly. There is no backend.

## Proof on BSC testnet

| Launch | What it shows | Transactions |
|---|---|---|
| [`SCAT`](https://testnet.bscscan.com/address/0xDD25f0ff85eea1717e6BF3626CD3A6057c08dd1d) | A whole launch: three envelopes, one number changed, 2,000 USD opened, token and pool on Flap, tokens taken out and half sold | [encrypted deposit](https://testnet.bscscan.com/tx/0xa8d7a020d2611d1a35e2b3b833ada1c15f73860fa347b0b6377d5f113008bb65), [changed amount](https://testnet.bscscan.com/tx/0xcc23113782715a4a977899fa25ad65fedd714ab1aaec371cb854fc4d5af429d9), [close](https://testnet.bscscan.com/tx/0x9b5c188b2f9cc1ca4b93439dc267deafdf8ab58e24a4d6762431745b2454dc46), [launch on Flap](https://testnet.bscscan.com/tx/0x01e9f6a50317a93cecb750cc6911e1659c8c0a8618f443ad691f2f266c031e9a), [claim](https://testnet.bscscan.com/tx/0x928615136e9ba7f7b9aae1ff72e0620c9388d82795644b1b07862cd286622654), [sale](https://testnet.bscscan.com/tx/0x4ea790abe8f68b1af258f8d4d1e426c17190d49f20f9ea423b826b69f4274f9f) |
| [`SMISS`](https://testnet.bscscan.com/address/0xc695EF6e9923d8C48ffcB4337eE51F5F24C24F7b) | A missed minimum: Zama opens a zero, never the real total, and whole envelopes go back | [zero opened](https://testnet.bscscan.com/tx/0x0bc48d5340455a14c59792fdcdf2e2899cb344a5b50d613379602db315e21d10), [refund](https://testnet.bscscan.com/tx/0x7275b6b97794e1f761330de860685e4ba93de7e3379dd7002eb3d022ba1aea83) |
| [`DAY`](https://testnet.bscscan.com/address/0x2de64E17d97ec8Ba579E4e8aD916cC153A49F6E5) | Open until 2 January 2027, for anyone to try | [created](https://testnet.bscscan.com/tx/0xdeab88c48fb0fadd86589041b2678be5ed472a6973a1b363bb7ed04fa3443b28) |
| [`SHIFT`](https://testnet.bscscan.com/address/0x56A51F747a6d5AefFe91af15aF18e961Cb572c61) | Opens on 2 January 2027, before `DAY` closes, and stays open until 9 January | [created](https://testnet.bscscan.com/tx/0x36a9d3ec054de7673edde689b5480b093933cd93bf07d954cb88735585a06803) |

The runs also checked what must fail: another wallet could not read a number, nobody could open a single amount in public, and an address that had been given access lost it when the owner took it back (that last one on the first factory, below).

| Contract | Address | Source |
|---|---|---|
| SealedLauncherFactory | [`0xED2B6F655cdf11127518216b1CB40d582F9174d9`](https://testnet.bscscan.com/address/0xED2B6F655cdf11127518216b1CB40d582F9174d9) | [verified on Sourcify](https://repo.sourcify.dev/97/0xED2B6F655cdf11127518216b1CB40d582F9174d9) |
| SealedLauncher, copied by every launch | [`0xE1F141949Fb51353850Cb071A800f6D5ce79D689`](https://testnet.bscscan.com/address/0xE1F141949Fb51353850Cb071A800f6D5ce79D689) | [verified on Sourcify](https://repo.sourcify.dev/97/0xE1F141949Fb51353850Cb071A800f6D5ce79D689) |
| SealedAsset, copied for tokens and change | [`0xcc13d073CF6dE155C5fC1b62FebFC29F6dCb3dfc`](https://testnet.bscscan.com/address/0xcc13d073CF6dE155C5fC1b62FebFC29F6dCb3dfc) | [verified on Sourcify](https://repo.sourcify.dev/97/0xcc13d073CF6dE155C5fC1b62FebFC29F6dCb3dfc) |

All wallets in these runs are our own test wallets. They show that the contracts work, not that people use them. Every transaction is listed in [`sealed/deployments/`](sealed/deployments) and at `/sealed/proof`.

### The first factory, and why we replaced it

Our first factory ran from 24 to 26 December 2026. We found a flaw in its encrypted money token, `SealedAsset`: once the encrypted supply was full (2^64 units, about 18 trillion test USD), `wrap` would have taken a deposit and credited nothing, because encrypted additions do not revert. Anyone can mint the test dollar, so anyone could have filled it. No launch was affected. Contracts here cannot be upgraded, so we fixed `wrap` to refuse such a deposit, added a test, and deployed a new factory. Nothing else in the contracts changed.

The launches of the first factory still work and are still listed in the app and on the proof page:

| Launch | What it shows | Transactions |
|---|---|---|
| [`SCAT`](https://testnet.bscscan.com/address/0xe0c149395D386d9c3d320BA27B366c6fBA1Dd7C8) | A whole launch: three envelopes, one number changed, 2,000 USD opened, token and pool on Flap, tokens taken out and half sold | [encrypted deposit](https://testnet.bscscan.com/tx/0x2fa066a3858563d2b33a462952921555b93df3f9001f8269f208d32fbd06f7e1), [changed amount](https://testnet.bscscan.com/tx/0xee442cf343e683d25adce68702b1ba65439a9e5553411d251a87b1a91c7f0abf), [close](https://testnet.bscscan.com/tx/0x90b9591556bcf0272e428a5bb06c0a28b983bc7f887a0e9bb7e3d4b5a103545d), [launch on Flap](https://testnet.bscscan.com/tx/0x900e200f86665f964899bb4ee9bb82dd72cb04f72bd313e504f25902a6b2b0fb), [claim](https://testnet.bscscan.com/tx/0xeff4580ab82e3a119b572fad7a1d62fbf05f7a9d241250586f043ea18a862cdb), [sale](https://testnet.bscscan.com/tx/0x3dc5f2934bb4c0b3adb2d2a9c7cbfa77fca7fafb08c962bcbf1e401bc7fd41f8) |
| [`OVER`](https://testnet.bscscan.com/address/0xe70604E961bCEbC2C6dF95a2984E7D8c8726EEE9) | More than the maximum: 2,500 USD committed, 2,000 used, everyone keeps the same fraction and gets encrypted change | [launch on Flap](https://testnet.bscscan.com/tx/0x54b1d7b184e4a00e5b840e051916817af7eb209f87b726e68f02d17340420e8f), [claim](https://testnet.bscscan.com/tx/0xb6a0784641de370fafb7bfede7ec4df1a7bdecdfde5423bb3f6280c472f47ef3) |
| [`SMISS`](https://testnet.bscscan.com/address/0x09E1cfeC3029DF6DE4DA7303DD1Fd9d62C4F81Cc) | A missed minimum: Zama opens a zero, never the real total, and whole envelopes go back | [zero opened](https://testnet.bscscan.com/tx/0x1b4a4b0c19964450d810ac33cc04c66910139e72bd5516e66a4f9212a209e65f), [refund](https://testnet.bscscan.com/tx/0x9950888037c2bb07ed6b8cfe8be3d5b9f364bf056400a83abeb78a9338706d76) |
| [`EMPTY`](https://testnet.bscscan.com/address/0x6Bb7C7C28F64d2c7FDf55190d9A03d839d621C57) | Two wallets are too few: nothing is opened at all | [close](https://testnet.bscscan.com/tx/0x2b840e8618dd07a96797fc7eeb8790b49e5804424128a51ff1ce822a09a0b83b), [refund](https://testnet.bscscan.com/tx/0xdd6df76839a5d3536f80b062492b92552c0b6aaa89fa4fb2f3768b7e9530863f) |
| [`OPEN`](https://testnet.bscscan.com/address/0xe6C6B851D5d88d0AeC5881657Ee7bA3310bE14c1) | Open until 31 December 2026, for anyone to try | [created](https://testnet.bscscan.com/tx/0x4688268b9ff7e8d572a203bdd0fcbea860f17ddc1468718aecefd31f84e657e8) |
| [`NIGHT`](https://testnet.bscscan.com/address/0x55D9cF23e97a6C5d5C65bCA940dF2912EB380b44) | Also open until 31 December. Created and joined through the app in a browser | [created](https://testnet.bscscan.com/tx/0xc023c620cda98c54e5a491441d238fbc031354ef30232ea6facf261d321ffbdf), [encrypted deposit](https://testnet.bscscan.com/tx/0x13d4299a4e2b4de8067c8fd2f7d62106abdfa97ee2a26a9cad57fb199036cd31) |

One more launch, `FULL`, was refunded after one envelope because we restarted our script. The first contracts: [factory](https://repo.sourcify.dev/97/0xded6E8a8C4662b24A91da2822a29952ffEAE03f4), [launcher](https://repo.sourcify.dev/97/0x37aEf47434387C4F171BEAD7F566DB7942BF74F2), [asset](https://repo.sourcify.dev/97/0xB3858c8B91408Da7E5EBA2936A4B258a78FDCA43), all verified on Sourcify.

## What Zama's judges ask

| Question | Answer |
|---|---|
| Would it break if the data were public? | Yes. The fairness **is** the secrecy. With a visible running total the last second is worth waiting for, and with visible amounts the biggest wallet is worth copying |
| What stays encrypted? | Each wallet's number, the running total, the comparison with the minimum, every payout and all change. A missed minimum opens a zero, never the real total |
| Who can decrypt it? | Each wallet reads its own number. A wallet can let one more address read it until a date it sets, and take that back. The creator, Flap and we cannot |
| Does it work end to end on BSC testnet? | Yes, see the proof above: encrypt, change, close, decrypt with proof, launch on Flap, claim, take tokens out, sell, refund |
| Is it simple to use? | One button per step. Reading your own number is one signature and no transaction |
| Is it ready for mainnet? | Not yet. 37 unit and fuzz tests, 9 tests against Flap's deployed contracts, no admin keys, and a threat model below. Missing: an independent audit, Flap's approval of the factory, and Zama on BNB Chain mainnet |

**The design in one line:** Zama hides numbers inside contracts, not the money that moves into them. So the contract itself makes every wallet send exactly the same amount, and gives exactly the same amount back if there is no launch.

> Unaudited. BSC testnet and local fork only. The deploy script refuses every other chain.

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
| How much of it a wallet commits | no, except an address the depositor lets in | own only | no | only if enough of them break the rules together |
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

## Let someone read your number

"Show my number to someone" on a launch page uses Zama's own access list on BSC. It covers one launch and one address, ends on a date you choose, and can be taken back. The other address can read and cannot move anything. Two things to know: everyone can see that you gave access and to whom, and nobody can make a person forget what they already read.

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

Limits worth knowing: three accounts fit in one `claim` transaction under Zama's compute limit. BNB is counted in gwei and dollars in millionths inside the encrypted numbers. The encrypted supply of one money token is capped at 2^64 units, about 18 trillion dollars, and all launches of a factory that raise the same money share it. Somebody who fills it makes every later launch in that money fail, and refunds open 24 hours after the window. That needs 18 trillion real dollars, or a test dollar that is free to mint, as on this testnet.

## Run it

Needs Foundry, Node 24 and pnpm. The first compile takes about six minutes for the fork tests on a small machine, later ones are cached.

```bash
cd sealed/contracts && pnpm install && pnpm test          # unit and fuzz
BSC_TESTNET_RPC_URL=https://bsc-testnet-rpc.publicnode.com pnpm test:fork   # against the deployed Flap Portal

cd web && pnpm install && pnpm dev                         # the app on BSC testnet

scripts/sealed-local.sh --seed                            # fork of BSC testnet with five demo launches; pick "Local fork" in the footer
cd sealed/e2e && NETWORK=local pnpm e2e                   # whole life of two launches, every step checked
cd web && node e2e/sealed-flows.mjs                       # the same through the browser
cd web && node e2e/sealed-judge.mjs                       # walkthrough, test wallet, read access
cd web && node e2e/sealed-live.mjs <url> <open launch>     # a visitor's path on BSC testnet, real encryption
```

On the local fork the Flap contracts are the deployed ones, but Zama is replaced by its own cleartext test stack. **Nothing is secret there.** Privacy is checked on BSC testnet only.

## Host it

`web/` builds to static files (`pnpm build`, output in `web/dist-sealed`). `web/vercel.json` has the routes and headers for Vercel: set the project's root directory to `web`. A push deploys nothing, because `git.deploymentEnabled` is `false` there. To publish, open the project's **Deployments**, press **Create Deployment** and enter `main`; **Redeploy** on an old deployment builds the old commit again. Any other static host works too, if it does three things: serve `index.html` for unknown paths, pass `/flap-upload` on to `https://funcs.flap.sh/api/upload` (only the picture upload needs it), and send `Cross-Origin-Opener-Policy: same-origin` with `Cross-Origin-Embedder-Policy: credentialless` on every path. The two headers let encryption use several threads: about 9 seconds instead of 15 in our browser test.

Free gas for visitors is optional. `web/api/sealed-gas.ts` runs as a Vercel function and needs `GAS_KEY`, a wallet that holds nothing but the test BNB to give away. It pays 0.001 test BNB to wallets that are new and empty, and stops after 40 (`GAS_MAX_SENDS`). Without the key the app says that free gas is off.

### Deploy the contracts

```bash
cd sealed/contracts && forge script script/Deploy.s.sol --rpc-url $BSC_TESTNET_RPC_URL --private-key $DEPLOYER_KEY --broadcast --legacy --with-gas-price 110000000
cd ../e2e && pnpm e2e                     # the main run; writes deployments/bsc-testnet-run.json
pnpm testnet:set                          # over the maximum, too few wallets, read access, a launch that stays open
pnpm keeper                               # optional: closes and launches without anyone pressing a button
node ../scripts/record-testnet.mjs        # adds the last main run to the proof page
```

Set the gas price yourself: Foundry reads a base fee of zero on BSC testnet and offers next to nothing.

## What existed before

Clean Trenches started on 19 December 2026 as a fair-launch app with public deposits, a risk grade for Flap tokens and a Telegram bot. Its brand, page layout and shared web components are reused here; the brand was redrawn on 29 December. Everything about sealed launches was written from 23 December 2026, during the hackathon: the three contracts, their tests and scripts, and `web/src/sealed`. This repository was split off from our private one, so each commit names the original commit and keeps its author date. Commits before [147226b](https://github.com/ikhwanhsn/clean-trenches-sealed/commit/147226b) hold the sealed files only, so those steps do not build alone.

## Licence

[MIT](LICENSE). Flap's interfaces, forge-std, the two fonts and the letter shapes in the logo belong to others: see [THIRD_PARTY.md](THIRD_PARTY.md).
