// frontend/js/registry.js
// Shared read helpers for the CredentialRegistry contract.
//   getDetails(id)  -> the stored record, via the contract's getCredentialDetails (Member B, 5.2)
//   getHistory(id)  -> issue / revoke events with dates and transaction hashes (Member A)
//   listIssued()    -> every issued credential with its status (Member A)
// Used by the institution page, and by the verifier/holder pages (history view, task 5.6).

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
 * Every credential issued by this contract, newest first.
 * The ID is read from each issue transaction's input, because an indexed string
 * is stored in the event only as its hash.
 * @returns {Array<{id, holder, date, revoked}>}
 */
export async function listIssued() {
  const c = await getReadContract();
  const provider = c.runner.provider ?? c.runner;
  const [issued, revoked] = await Promise.all([
    c.queryFilter(c.filters.CredentialIssued(), DEPLOY_BLOCK),
    c.queryFilter(c.filters.CredentialRevoked(), DEPLOY_BLOCK),
  ]);
  const revokedTopics = new Set(revoked.map((e) => e.topics[1]));
  const rows = await Promise.all(issued.map(async (ev) => {
    const tx = await provider.getTransaction(ev.transactionHash);
    const id = c.interface.parseTransaction({ data: tx.data }).args[0];
    return { id, holder: ev.args.holder, date: Number(ev.args.issueDate), revoked: revokedTopics.has(ev.topics[1]) };
  }));
  return rows.reverse();
}
