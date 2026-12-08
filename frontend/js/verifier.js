// frontend/js/verifier.js
// ============================================================================
// Member B – verifier page (tasks 5.5 verify, 5.6 history, 7.5 QR scanner)
// Page: verifier.html
// ============================================================================
import { initLayout, el, showBanner } from "./layout.js";
import { hashCredential } from "./hash.js";              // same hashing as the issue page
import { recoverSigner } from "./signature.js";          // your task 5.3
import { getDetails, getHistory } from "./registry.js";  // getDetails = your 5.2, getHistory = events
import { getReadContract, txLink, addressLink, friendlyError } from "./wallet.js";
import { INST_CODE } from "./config.js";

const state = await initLayout("verify");
// state.info.institution = the institution's address (to compare with recoverSigner)

// TODO 5.5 – verification form:
//   1. Inputs: credential ID + the six fields, OR upload the credential .json file
//      that the issue page downloads ({ credentialID, credential: {six fields}, ... }).
//   2. presentedHash = hashCredential(credential, INST_CODE)
//   3. const c = await getReadContract();
//      const [exists, isActive, hashMatches, signatureValid] = await c.verifyCredential(id, presentedHash);
//   4. Show the four checks separately (interface.md §10): Not found / Revoked / Tampered / Bad signature / Authentic.
//   5. Off-chain signature check too: recoverSigner(storedHash, storedSignature) === state.info.institution
//      (storedHash + storedSignature come from getDetails(id)).
//
// TODO 5.6 – history: const h = await getHistory(id);
//   h.issued  -> { date, holder, issuer, credentialHash, tx }
//   h.revoked -> { date, issuer, tx } or null
//   Show as a timeline with links: txLink(h.issued.tx)
//
// Bonus 7.2 (Member A) – optional "Pay & verify" button:
//   import { payVerificationFee, getFee, formatFee } from "./fee.js";
//   const { tx } = await payVerificationFee(id);   // pays the exact fee, waits for confirmation
//
// TODO 7.5 – QR scanner: read the credential ID from a QR code and run the same verification.
