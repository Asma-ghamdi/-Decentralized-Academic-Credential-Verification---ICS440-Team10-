# Group-Specific Parameters — ICS 440 Team 10

Derived as required by Section 5 of the project guidelines.

| Field | Value |
|---|---|
| Group number | 10 |
| Member IDs (sorted ascending) | 202357410, 202371470 |
| Concatenated string (no separator) | `202357410202371470` |
| keccak256(string) | `0x0039bb74ba4fd5d212720ea8b1b2a85e7f80df8812d1ae245d4c020006b9ebea` |
| **Institution Code (instCode)** | **`0039bb74`** (first 8 hex characters, no `0x`) |
| **Institution Name** | **`KFUPM-0039bb74`** |
| Assigned degree program | 10 mod 5 = 0 → **Computer Engineering** (Appendix A) |
| Credential hash salt | instCode prepended to every credential's canonical data before hashing |

## How the values were produced

- **instCode:** computed with `scripts/instcode.js` using ethers.js v6:
  `keccak256(toUtf8Bytes("202357410202371470"))`, then the first 8 hex characters.
  Note: this is Ethereum's Keccak-256, not NIST SHA3-256, which gives a different result.
- **Cross-check (task 2.3):** recomputed independently in Remix with Solidity's built-in
  `keccak256(bytes("202357410202371470"))` — same hash, same instCode.

## Where these parameters appear

- **Constructor arguments at deployment:** `_institutionName = "KFUPM-0039bb74"`, `_instCode = "0039bb74"`
  (readable on the verified Sepolia Etherscan contract page).
- **Salted hash:** `keccak256(UTF-8("0039bb74" + canonicalString))`, implemented in
  `frontend/js/hash.js` (see `docs/credential-format.md`).
- **Sample data:** `docs/sample-data.json` uses Computer Engineering for CRED-2026-001 and CRED-2026-002.

## Deployment record

| Item | Value |
|---|---|
| Final contract address (Sepolia) | `0xeB07534B89B83B9F24cfC76A52dfb0418bCd1EDD` |
| Etherscan | https://sepolia.etherscan.io/address/0xeB07534B89B83B9F24cfC76A52dfb0418bCd1EDD |
| Deployment block | 12300434 |
| Institution (deployer) address | `0x1603148Bd41d61c97Abb53E836FeCaf0ae2c7740` |
| Example issue transaction hash | `0xf517a0cefd59c15f07978723c675f10152e1aba3c2e61033efe1941e690b2415` (block 12302224) |
| Example revoke transaction hash | `0x34d06fd9e01a89fd2fa83691e3c77147d7cbced5e59f59e97c7f431f46d975ae` (block 12302695) |
| Example verification-fee payment | `0xdccd8aad88f28b3ce0abc8a62c3e991e5c771f0ad72471005917e0f427aaccf2` |
| Example fee withdrawal | `0x2440c630f9d9c3fbe088647b918532e0eda8e6e073ec36ecbe9e8bb05b9c4fa8` (block 12302826) |

The institution's transactions were sent by MetaMask as EIP-7702 wrapped transactions, so on
Etherscan they appear under the contract's **Events** tab.