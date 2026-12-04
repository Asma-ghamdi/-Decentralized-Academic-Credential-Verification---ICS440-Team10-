// frontend/js/holder.js
// ============================================================================
// Member B – holder page (task 5.7)
// Page: holder.html
// ============================================================================
import { initLayout, el, showBanner } from "./layout.js";
import { getDetails, getHistory } from "./registry.js";
import { addressLink, txLink, sameAddress, friendlyError } from "./wallet.js";

const state = await initLayout("holder");
// state.account = the connected wallet (the holder, if they connected MetaMask)

// TODO 5.7 – holder view:
//   1. Input: credential ID (and optionally load the holder's credential .json file).
//   2. const d = await getDetails(id);  -> status, issueDate, revokeDate, holder, issuer
//   3. Show the status; if sameAddress(d.holder, state.account) say "This credential belongs to you".
//   4. Let the holder download / keep their credential .json file to share with verifiers.
//   5. (Bonus 7.4) Show the QR code for this credential here or on the issue page.
