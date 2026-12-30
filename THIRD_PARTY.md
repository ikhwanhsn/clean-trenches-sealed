# Third-party code

The MIT licence in [LICENSE](LICENSE) covers our own work. These parts belong to others and keep their own terms.

**Included in this repository**

| Path | From | Licence |
|---|---|---|
| `sealed/contracts/src/flap/` | [flap-sh/FlapPoolLaunchVaultExample](https://github.com/flap-sh/FlapPoolLaunchVaultExample), unchanged | MIT, as stated in the header of every file. That repository has no separate licence file |
| `contracts/lib/forge-std/` | [foundry-rs/forge-std](https://github.com/foundry-rs/forge-std) | MIT or Apache-2.0, both licence files are in the folder |
| Letter shapes in the logo (`web/src/brand/paths.ts`, `web/public/`) | [Mona Sans](https://github.com/github/mona-sans), converted to outlines | SIL Open Font License 1.1, [licence file](web/src/fonts/LICENSE-Mona-Sans.txt) |
| `web/src/fonts/ct-sans*.woff2` ("CT Sans") | [Mona Sans](https://github.com/github/mona-sans), cut down to the characters and weights the app uses, and renamed because the licence reserves the name "Mona" for the original | SIL Open Font License 1.1, same file |
| `web/src/fonts/geist-mono*.woff2` | [Geist Mono](https://github.com/vercel/geist-font), cut down in the same way | SIL Open Font License 1.1, [licence file](web/src/fonts/LICENSE-Geist-Mono.txt) |

**Installed by the package manager, not included here**: Zama's `@fhevm/solidity`, `@fhevm/forge` and `@zama-fhe/sdk`, OpenZeppelin Contracts and Confidential Contracts, Solady, React, viem, wagmi and TanStack Query. Each comes with its own licence file. Zama's packages are BSD-3-Clause-Clear, which grants no patent rights: ask Zama before a commercial use.
