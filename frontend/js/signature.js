// frontend/js/signature.js
// ============================================================================
// Member B – task 5.3: institution signing + signer recovery (JavaScript side)
// Spec: docs/credential-format.md, section 6.
//
// Used by:
//   - js/institution.js (Member A, issue page)  -> signHash()
//   - js/verifier.js    (Member B, verify page) -> recoverSigner()
//
// Until these are implemented, issuing stops at the "Signing" step with the
// message below. Do NOT rename the functions or change their parameters:
// the issue page already calls signHash(credentialHash).
// ============================================================================

// import { getBytes, verifyMessage } from "./ethers.js";
// import { getSigner } from "./wallet.js";

/**
 * Sign a credential hash with the institution's MetaMask account.
 * @param {string} credentialHash  "0x…" bytes32 from hashCredential()
 * @returns {Promise<string>}      "0x…" 65-byte signature
 *
 * Must sign the 32 RAW BYTES of the hash (EIP-191), not the hex text.
 */
export async function signHash(credentialHash) {
  throw new Error("Not implemented yet – Member B, task 5.3 (signHash in js/signature.js)");
}

/**
 * Recover which address signed a credential hash (off-chain check).
 * @param {string} credentialHash  "0x…" bytes32
 * @param {string} signature       "0x…" signature stored with the credential
 * @returns {string}               the signer's address
 *
 * Must use the same EIP-191 format as signHash, so it matches the contract's
 * verifyInstitutionSignature().
 */
export function recoverSigner(credentialHash, signature) {
  throw new Error("Not implemented yet – Member B, task 5.3 (recoverSigner in js/signature.js)");
}
