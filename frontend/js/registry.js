// frontend/js/registry.js
// Shared read helpers for the CredentialRegistry contract.
//   getDetails(id)  -> the stored record, via the contract's getCredentialDetails (Member B, 5.2)
//   getHistory(id)  -> issue / revoke events with dates and transaction hashes (Member A)
//   listIssued()    -> every issued credential with its status (Member A)
// Used by the institution page, and by the verifier/holder pages (history view, task 5.6).
import { id as hashID } from "./ethers.js";
import { getReadContract } from "./wallet.js";
import { DEPLOY_BLOCK } from "./config.js";

export const STATUS = ["Active", "Revoked"]; // same order as the CredentialStatus enum

/**
 * Stored record of a credential, from getCredentialDetails().
 * Reverts (throws) if the ID was never issued.
 * @returns {{credentialHash, holder, issuer, issueDate, revokeDate, status, signature, exists}}
 *   dates are in seconds (Number), status is "Active" or "Revoked".
 */
export async function getDetails(credentialID) {
  const c = await getReadContract();
  const r = await c.getCredentialDetails(credentialID);
  return {
    credentialHash: r.credentialHash,
    holder: r.holder,
    issuer: r.issuer,
    issueDate: Number(r.issueDate),
    revokeDate: Number(r.revokeDate),
    status: STATUS[Number(r.status)],
    signature: r.signature,
    exists: r.exists,
  };
}

/**
 * History of one credential, rebuilt from the contract's events.
 * @returns {{issued: {date, holder, issuer, credentialHash, tx} | null,
 *            revoked: {date, issuer, tx} | null}}
 */
export async function getHistory(credentialID) {
  const c = await getReadContract();
  const [issued, revoked] = await Promise.all([
    c.queryFilter(c.filters.CredentialIssued(credentialID), DEPLOY_BLOCK),
    c.queryFilter(c.filters.CredentialRevoked(credentialID), DEPLOY_BLOCK),
  ]);
  const i = issued[0];
  const r = revoked[0];
  return {
    issued: i ? {
      date: Number(i.args.issueDate), holder: i.args.holder, issuer: i.args.issuer,
      credentialHash: i.args.credentialHash, tx: i.transactionHash,
    } : null,
    revoked: r ? { date: Number(r.args.revokeDate), issuer: r.args.issuer, tx: r.transactionHash } : null,
  };
}


/**
 * Recover a credential ID from direct or wrapped issuance calldata.
 * Validate the recovered ID against the indexed issuance event.
 */
function recoverCredentialID(contract, tx, ev) {
  if (!tx?.data) {
    throw new Error("Issuance transaction data unavailable.");
  }

  const iface = contract.interface;
  const selector = iface.getFunction("issueCredential").selector;
  const data = tx.data.toLowerCase();
  const expectedTopic = ev.topics[1].toLowerCase();

  // Validate decoded arguments against the actual issuance event.
  function decodeCandidate(calldata) {
    try {
      const args = iface.decodeFunctionData(
        "issueCredential",
        calldata
      );

      const credentialID = args[0];

      if (
        hashID(credentialID).toLowerCase() === expectedTopic &&
        args[1].toLowerCase() ===
          ev.args.credentialHash.toLowerCase() &&
        args[2].toLowerCase() ===
          ev.args.holder.toLowerCase()
      ) {
        return credentialID;
      }
    } catch {
      // Not a valid issuance calldata candidate.
    }

    return null;
  }

  // Direct transaction.
  if (data.startsWith(selector)) {
    const credentialID = decodeCandidate(data);
    if (credentialID !== null) return credentialID;
  }

  // Wrapped transaction, including MetaMask EIP-7702.
  const needle = selector.slice(2);

  for (
    let pos = data.indexOf(needle, 2);
    pos !== -1;
    pos = data.indexOf(needle, pos + 2)
  ) {
    if (pos % 2 !== 0) continue;

    const credentialID = decodeCandidate(
      "0x" + data.slice(pos)
    );

    if (credentialID !== null) return credentialID;
  }

  throw new Error(
    `Could not recover credential ID from ${ev.transactionHash}`
  );
}

/**
 * Every credential issued by this contract, newest first.
 * Supports direct and wrapped issuance transactions.
 */
export async function listIssued() {
  const c = await getReadContract();
  const provider = c.runner.provider ?? c.runner;

  const [issued, revoked] = await Promise.all([
    c.queryFilter(
      c.filters.CredentialIssued(),
      DEPLOY_BLOCK
    ),
    c.queryFilter(
      c.filters.CredentialRevoked(),
      DEPLOY_BLOCK
    ),
  ]);

  const revokedTopics = new Set(
    revoked.map((e) => e.topics[1])
  );

  const rows = await Promise.all(
    issued.map(async (ev) => {
      const tx = await provider.getTransaction(
        ev.transactionHash
      );

      const id = recoverCredentialID(c, tx, ev);

      return {
        id,
        holder: ev.args.holder,
        date: Number(ev.args.issueDate),
        revoked: revokedTopics.has(ev.topics[1]),
      };
    })
  );

  return rows.reverse();
}
