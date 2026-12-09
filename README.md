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
| Contract address | `0xeB07534B89B83B9F24cfC76A52dfb0418bCd1EDD` |
| Etherscan | https://sepolia.etherscan.io/address/0xeB07534B89B83B9F24cfC76A52dfb0418bCd1EDD |
| Institution (deployer) address | `0x1603148Bd41d61c97Abb53E836FeCaf0ae2c7740` |
| Deployment block | `12300434` |
| Source verified on Etherscan | Yes – Solidity 0.8.24, optimizer off, EVM version shanghai |

Example transactions:

| Action | Transaction hash | Block |
|---|---|---|
| Issue credential | `0xf517a0cefd59c15f07978723c675f10152e1aba3c2e61033efe1941e690b2415` | 12302224 |
| Revoke credential | `0x34d06fd9e01a89fd2fa83691e3c77147d7cbced5e59f59e97c7f431f46d975ae` | 12302695 |
| Pay verification fee | `0xdccd8aad88f28b3ce0abc8a62c3e991e5c771f0ad72471005917e0f427aaccf2` | – |
| Withdraw fees | `0x2440c630f9d9c3fbe088647b918532e0eda8e6e073ec36ecbe9e8bb05b9c4fa8` | 12302826 |

> MetaMask sent the institution's transactions as EIP-7702 wrapped transactions, so on Etherscan
> they appear under the contract's **Events** tab rather than its **Transactions** tab.

---

## Repository structure

```
contracts/
  CredentialRegistry.sol   Smart contract (issue, revoke, verify, details, signature check, verification fee)
frontend/
  index.html               Home page
  institution.html         Issue + revoke credentials, verification fees (institution only)
  verifier.html            Verify a credential (data, file or QR) and view its history
  holder.html              Holder's view of their credential, file download and QR
  css/style.css
  js/config.js             Contract address, deploy block, instCode, network settings
  js/abi.js                Contract ABI
  js/hash.js               Canonical serialization + salted keccak256 hash
  js/signatures.js         EIP-191 signing and signer recovery (ECDSA)
  js/signature.js          Page-level wrapper around signatures.js
  js/qr.js                 QR generation and scanning (qrcodejs, html5-qrcode)
  js/wallet.js             MetaMask connection, Sepolia check, contract access
  js/registry.js           Read helpers (details, history, issued list)
  js/fee.js                Verification fee helpers
  js/institution.js        Institution page logic
  js/verifier.js           Verifier page logic
  js/holder.js             Holder page logic
  js/layout.js             Shared page header
  js/ethers.js             Loads ethers.js v6 (from the jsDelivr CDN)
  vendor/                  qrcodejs and html5-qrcode (with their licenses)
docs/
  interface.md             Contract interface specification
  credential-format.md     Canonical data format, hashing and signature format
  params.md                Group-specific parameters
  sample-data.json         Fictional sample credentials
  report/                  Project report
scripts/
  instcode.js              Computes instCode from the members' IDs
tests/
  signatures.test.mjs      ECDSA / EIP-191 signature unit tests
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
git clone https://github.com/Asma-ghamdi/-Decentralized-Academic-Credential-Verification---ICS440-Team10-.git
cd -- -Decentralized-Academic-Credential-Verification---ICS440-Team10-
```

### 2. Prepare MetaMask

1. Turn on **test networks** and select **Sepolia**.
2. Create accounts for the **Institution**, **Holder** and **Verifier** roles.
3. Send test ETH from the faucet to the **Institution** account (it pays for deploying, issuing and
   revoking). Give the **Verifier** account a little too if you want to test the verification fee.

### 3. Use the deployed contract – or deploy your own (Remix)

The frontend is already configured for the deployed contract above. Only the institution account
(`0x1603…7740`) can issue and revoke on it; anyone can verify. To run your own instance:

1. Open [Remix](https://remix.ethereum.org) and create `CredentialRegistry.sol` with the contents of
   `contracts/CredentialRegistry.sol`.
2. **Solidity compiler** tab: compiler **0.8.24**, optimizer off → **Compile**.
3. **Deploy & run transactions** tab: Environment **Injected Provider – MetaMask**, your institution
   account, network Sepolia (11155111).
4. Constructor arguments:
   - `_institutionName`: `KFUPM-0039bb74`
   - `_instCode`: `0039bb74`
5. Click **transact** and confirm in MetaMask. Copy the contract address from **Deployed Contracts**.
6. *(Recommended)* Verify the source on Sepolia Etherscan: contract page → **Contract** →
   **Verify and Publish**, with the same compiler version and settings as in Remix.

The deploying account becomes the institution: only it can issue, revoke, withdraw fees and change the fee.

### 4. Configure the frontend (only if you deployed your own)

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
| **Institution** | Institution account | Fill the form (or pick a sample), **Sign & issue**: computes the salted hash, signs it in MetaMask, checks it with the contract and sends the transaction, then offers the holder's credential file. **Revoke** a credential by ID. **Verification fees**: view the balance, withdraw and change the fee. |
| **Verify** | Anyone | Enter a credential ID and its data, upload the credential file, or scan the holder's QR code. The page recomputes the salted hash and shows four checks – **exists**, **active (not revoked)**, **hash matches** and **institution signature valid** – plus the credential's on-chain history. Verification is free; paying the optional fee records a `VerificationRequested` event. |
| **Holder** | Holder | Enter the credential ID to see its status and details, download the credential file (`<credentialID>.json`) and generate a QR code to share with verifiers. |

The credential data never goes on-chain. The holder keeps the credential file and shares it with
verifiers, who recompute its hash. The QR code contains only the credential ID; a verifier still
needs the credential data to recompute the hash and prove it matches.

### Extensions (bonus)

- **Verification fee:** `requestVerification(id)` is payable and requires the exact current fee
  (initially 0.0001 SepoliaETH; changed to 0.0002 during testing). The institution can withdraw the
  collected fees and change the fee.
- **QR sharing:** the holder generates a QR code; the verifier scans it or uploads the image.
  Libraries: qrcodejs 1.0.0 (MIT) and html5-qrcode 2.3.8 (Apache-2.0).

### Reproduce the instCode

```bash
npm install
node scripts/instcode.js
```

---

## Testing

- **Remix VM:** 14 unit tests (issue, revoke, access control, verification fee) – all passed.
- **Signatures:** 6 ECDSA / EIP-191 unit tests – all passed. Run them with
  `npm install` then `node tests/signatures.test.mjs`.
- **Sepolia end-to-end:** 8 scenarios (deployment, issue, verify, tampering, unknown ID, access
  control, revoke and re-verify, fee and QR) – all passed. 5 credentials issued, 1 revoked.

See the project report for the full results.

---

## Troubleshooting

| Problem | Fix |
|---|---|
| Page shows no header / stays on "Checking your wallet…" | The page was opened as `file://`, or `cdn.jsdelivr.net` is blocked. Use Live Server and check the browser console (F12). |
| "Unable to connect to Sepolia" in MetaMask | The network blocks Sepolia RPCs. Switch network (e.g. hotspot) or add another RPC URL for Sepolia in MetaMask. |
| "Contract not deployed yet" | Set `CONTRACT_ADDRESS` in `frontend/js/config.js`. |
| "Unauthorized: institution only" | Switch MetaMask to the account that deployed the contract. |
| "Incorrect verification fee" | Send exactly the current fee shown on the Institution / Verify page. |
| Institution transactions missing from Etherscan's Transactions tab | They are EIP-7702 wrapped transactions; look under the contract's **Events** tab. |

---

## Security notes

- Never commit or share private keys or recovery phrases; use test accounts only.
- All sample credentials use fictional data.
- The salt (instCode) is public, so guessable credential details could be brute-forced against a
  hash; a random per-credential nonce would prevent this. See the project report for the full
  security analysis.