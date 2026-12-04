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

## Deployment record (fill in after deploying)

| Item | Value |
|---|---|
| Final contract address (Sepolia) | |
| Deployment transaction hash | |
| Institution (deployer) address | |
| Example issue transaction hash | |
| Example revoke transaction hash | |