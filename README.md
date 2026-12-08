# Decentralized Academic Credential Verification

**ICS 440 – Cryptography and Blockchain Applications · Term 261 · Group 10**
Asma Alghamdi (202357410) · Kaltham Alhashmi (202371470)

A university registrar issues academic credentials as **salted hashes signed by its wallet** on the
Ethereum **Sepolia** test network. Anyone can check that a credential exists, has not been revoked,
has not been altered, and was signed by the university. No personal student data is stored on-chain.

---

## Group parameters

| Parameter | Value |
|---|---|
| instCode | `0039bb74` (first 8 hex characters of `keccak256("202357410202371470")`) |
| Institution name | `KFUPM-0039bb74` |
| Assigned program | Computer Engineering (group 10 mod 5 = 0, Appendix A) |
| Credential hash | `keccak256(UTF-8("0039bb74" + canonical credential data))` |

Details: [`docs/params.md`](docs/params.md)

## Deployed contract

| Item | Value |
|---|---|
| Network | Sepolia (chain ID 11155111) |
| Contract address | `TODO: 0x… (after the final deploy)` |
| Etherscan | `TODO: https://sepolia.etherscan.io/address/0x…` |
| Institution (deployer) address | `TODO: 0x…` |
| Deployment block | `TODO` |

---

## Repository structure

```
contracts/
  CredentialRegistry.sol   Smart contract (issue, revoke, verify, details, signature check, verification fee)
frontend/
  index.html               Home page
  institution.html         Issue + revoke credentials, verification fees (institution only)
  verifier.html            Verify a credential and view its history
  holder.html              Holder's view of their credential
  css/style.css
  js/config.js             Contract address, instCode, network settings  ← edit after deploying
  js/abi.js                Contract ABI                                   ← update if the contract changes
  js/hash.js               Canonical serialization + salted keccak256 hash
  js/signature.js          Institution signing + signer recovery (EIP-191)
  js/wallet.js             MetaMask connection, Sepolia check, contract access
  js/registry.js           Read helpers (details, history, issued list)
  js/fee.js                Verification fee helpers
  js/layout.js             Shared page header
  js/ethers.js             Loads ethers.js v6 (from the jsDelivr CDN)
docs/
  interface.md             Contract interface specification
  credential-format.md     Canonical data format, hashing and signature format
  params.md                Group-specific parameters
  sample-data.json         Fictional sample credentials
scripts/
  instcode.js              Computes instCode from the members' IDs
```

---

## Prerequisites

- **Chrome or Edge** with the **MetaMask** extension (install it only from [metamask.io](https://metamask.io)).
- **Sepolia test ETH** for the institution account, from a faucet such as the
  [Google Cloud Web3 faucet](https://cloud.google.com/application/web3/faucet/ethereum/sepolia).
- **VS Code** with the **Live Server** extension (or Node.js, to use `npx http-server`).
- **Git**. **Node.js** is needed only to run `scripts/instcode.js`.
- An internet connection that allows Sepolia RPC endpoints and `cdn.jsdelivr.net`. Some campus
  networks block them; a phone hotspot works as a fallback.

---

## Setup

### 1. Clone the repository

```bash
git clone TODO: https://github.com/<owner>/<repo>.git
cd <repo>
```

### 2. Prepare MetaMask

1. Turn on **test networks** and select **Sepolia**.
2. Create three accounts: **Institution**, **Holder** and **Verifier**.
3. Send test ETH from the faucet to the **Institution** account (it pays for deploying, issuing and
   revoking). Give the **Verifier** account a little too if you want to test the verification fee.

### 3. Deploy the contract (Remix)

1. Open [Remix](https://remix.ethereum.org) and create `CredentialRegistry.sol` with the contents of
   `contracts/CredentialRegistry.sol`.
2. **Solidity compiler** tab: compiler **0.8.24** or newer → **Compile**.
3. **Deploy & run transactions** tab: Environment **Injected Provider – MetaMask**, account
   **Institution**, network Sepolia (11155111).
4. Constructor arguments:
   - `_institutionName`: `KFUPM-0039bb74`
   - `_instCode`: `0039bb74`
5. Click **transact** and confirm in MetaMask. Copy the contract address from **Deployed Contracts**.
6. *(Recommended)* Verify the source on Sepolia Etherscan: contract page → **Contract** →
   **Verify and Publish**, using the same compiler version and optimizer settings as in Remix.

The deploying account becomes the institution: only it can issue, revoke and withdraw fees.

### 4. Configure the frontend

Edit `frontend/js/config.js`:

```js
export const CONTRACT_ADDRESS = "0x…";   // address from step 3
export const DEPLOY_BLOCK = 0;           // block number of the deployment transaction (faster event searches)
```

If you change the contract, copy its new ABI (Remix → Solidity compiler tab → **ABI**) into
`frontend/js/abi.js`.

### 5. Run the website

MetaMask does not work on pages opened as `file://`, so serve the files over HTTP:

- **VS Code:** open the repository folder, right-click `frontend/index.html` → **Open with Live Server**.
- **Or Node.js:** from the repository root run `npx http-server .` and open
  `http://localhost:8080/frontend/index.html`.

Serve the **repository root** (not only `frontend/`), so the Institution page can load
`docs/sample-data.json`. Then click **Connect MetaMask**.

---

## Usage

| Page | Who | What it does |
|---|---|---|
| **Institution** | Institution account | Fill the form (or pick a sample), **Sign & issue**: computes the salted hash, signs it in MetaMask, checks it with the contract and sends the transaction, then offers the holder's credential file. **Revoke** a credential by ID. **Verification fees**: view, withdraw and change the fee. |
| **Verify** | Anyone | TODO (Member B): enter a credential ID and its data (or upload the credential file) to check existence, status, hash match and institution signature; view its history. |
| **Holder** | Holder | TODO (Member B): view the credential's status and download the credential file. |

The credential data never goes on-chain. The holder keeps the downloaded credential file
(`<credentialID>.json`) and shares it with verifiers, who recompute its hash.

### Reproduce the instCode

```bash
npm install
node scripts/instcode.js
```

---

## Troubleshooting

| Problem | Fix |
|---|---|
| Page shows no header / stays on "Checking your wallet…" | The page was opened as `file://`, or `cdn.jsdelivr.net` is blocked. Use Live Server and check the browser console (F12). |
| "Unable to connect to Sepolia" in MetaMask | The network blocks Sepolia RPCs. Switch network (e.g. hotspot) or add another RPC URL for Sepolia in MetaMask. |
| "Contract not deployed yet" | Set `CONTRACT_ADDRESS` in `frontend/js/config.js`. |
| "Unauthorized: institution only" | Switch MetaMask to the account that deployed the contract. |
| "Incorrect verification fee" | Send exactly the current fee shown on the Institution page. |

---

## Security notes

- Never commit or share private keys or recovery phrases; use test accounts only.
- All sample credentials use fictional data.
- See the project report for the full security analysis.
