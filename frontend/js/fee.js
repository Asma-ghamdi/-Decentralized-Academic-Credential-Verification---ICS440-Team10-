// frontend/js/fee.js
// Verification fee helpers (Member A, bonus 7.2). Contract side: requestVerification,
// withdrawFees, setVerificationFee (bonus 7.1).
//
// Member B – verifier page: before (or with) a verification, call
//   const { tx, receipt } = await payVerificationFee(credentialID);
// It opens MetaMask, pays the exact fee, and resolves once the payment is confirmed.

import { formatEther, parseEther } from "./ethers.js";
import { getReadContract, getWriteContract } from "./wallet.js";
import { CONTRACT_ADDRESS, DEPLOY_BLOCK } from "./config.js";

/** Current fee in wei (bigint). */
export async function getFee() {
  return (await getReadContract()).verificationFee();
}

/** "0.0001 SepoliaETH" */
export const formatFee = (wei) => `${formatEther(wei)} SepoliaETH`;

/** Pay the fee to request a verification of credentialID (dry run first, so errors cost no gas). */
export async function payVerificationFee(credentialID) {
  const contract = await getWriteContract();
  const fee = await contract.verificationFee();
  await contract.requestVerification.staticCall(credentialID, { value: fee });
  const tx = await contract.requestVerification(credentialID, { value: fee });
  const receipt = await tx.wait();
  return { tx, receipt, fee };
}

/** Fee, fees waiting to be withdrawn, and all paid verification requests (newest first). */
export async function getFeeStats() {
  const c = await getReadContract();
  const provider = c.runner.provider ?? c.runner;
  const [fee, balance, requests, withdrawals] = await Promise.all([
    c.verificationFee(),
    provider.getBalance(CONTRACT_ADDRESS),
    c.queryFilter(c.filters.VerificationRequested(), DEPLOY_BLOCK),
    c.queryFilter(c.filters.FeesWithdrawn(), DEPLOY_BLOCK),
  ]);
  return {
    fee,
    balance,
    requests: requests.map((e) => ({
      verifier: e.args.verifier, amount: e.args.amount, date: Number(e.args.requestDate), tx: e.transactionHash,
    })).reverse(),
    withdrawn: withdrawals.reduce((sum, e) => sum + e.args.amount, 0n),
  };
}

/** Institution only: send all collected fees to the institution wallet. */
export async function withdrawFees() {
  const contract = await getWriteContract();
  await contract.withdrawFees.staticCall();
  const tx = await contract.withdrawFees();
  return { tx, receipt: await tx.wait() };
}

/** Institution only: set a new fee, given in ETH as text, e.g. "0.0002". */
export async function setFee(ethText) {
  const wei = parseEther(String(ethText).trim());
  const contract = await getWriteContract();
  await contract.setVerificationFee.staticCall(wei);
  const tx = await contract.setVerificationFee(wei);
  return { tx, receipt: await tx.wait() };
}
