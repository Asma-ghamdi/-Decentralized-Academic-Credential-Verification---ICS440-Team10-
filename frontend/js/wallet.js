// frontend/js/wallet.js
// Wallet + contract helpers shared by every page (Member A, task 4.6).
//   connectWallet()      -> asks MetaMask for an account and switches it to Sepolia
//   getReadContract()    -> contract for view calls (works even without MetaMask)
//   getWriteContract()   -> contract connected to the user's signer (for transactions)
//   getSigner()          -> MetaMask signer (Member B uses it to sign credential hashes)

import { BrowserProvider, JsonRpcProvider, Contract } from "./ethers.js";
import { ABI } from "./abi.js";
import {
  CONTRACT_ADDRESS, CHAIN_ID, CHAIN_ID_HEX, CHAIN_NAME, EXPLORER, PUBLIC_RPC,
} from "./config.js";

export const hasMetaMask = () => typeof window.ethereum !== "undefined";

function requireAddress() {
  if (!CONTRACT_ADDRESS) {
    throw new Error("No contract address yet: deploy the contract, then set CONTRACT_ADDRESS in js/config.js.");
  }
}

// Current account WITHOUT opening a MetaMask popup (null if not connected yet).
export async function getCurrentAccount() {
  if (!hasMetaMask()) return null;
  const accounts = await window.ethereum.request({ method: "eth_accounts" });
  return accounts[0] || null;
}

export async function isOnSepolia() {
  if (!hasMetaMask()) return false;
  const id = await window.ethereum.request({ method: "eth_chainId" });
  return BigInt(id) === CHAIN_ID;
}

// Ask MetaMask to switch this site to Sepolia (adds the network if MetaMask doesn't know it).
export async function ensureSepolia() {
  if (await isOnSepolia()) return;
  try {
    await window.ethereum.request({
      method: "wallet_switchEthereumChain",
      params: [{ chainId: CHAIN_ID_HEX }],
    });
  } catch (e) {
    if (e.code !== 4902) throw e; // 4902 = network not added to MetaMask yet
    await window.ethereum.request({
      method: "wallet_addEthereumChain",
      params: [{
        chainId: CHAIN_ID_HEX,
        chainName: CHAIN_NAME,
        nativeCurrency: { name: "Sepolia Ether", symbol: "SepoliaETH", decimals: 18 },
        rpcUrls: [PUBLIC_RPC],
        blockExplorerUrls: [EXPLORER],
      }],
    });
  }
}

// Opens MetaMask: pick an account, then make sure we're on Sepolia.
export async function connectWallet() {
  if (!hasMetaMask()) throw new Error("MetaMask is not installed in this browser.");
  const accounts = await window.ethereum.request({ method: "eth_requestAccounts" });
  await ensureSepolia();
  return accounts[0];
}

// Read-only contract. Uses MetaMask if it's on Sepolia, otherwise a public node,
// so a verifier without MetaMask can still check credentials.
export async function getReadContract() {
  requireAddress();
  const provider = (await isOnSepolia())
    ? new BrowserProvider(window.ethereum)
    : new JsonRpcProvider(PUBLIC_RPC);
  return new Contract(CONTRACT_ADDRESS, ABI, provider);
}

export async function getSigner() {
  await connectWallet();
  return new BrowserProvider(window.ethereum).getSigner();
}

// Contract that sends transactions from the connected MetaMask account.
export async function getWriteContract() {
  requireAddress();
  return new Contract(CONTRACT_ADDRESS, ABI, await getSigner());
}

// Reload the page when the user changes account or network in MetaMask,
// so every page always shows the right account.
export function reloadOnWalletChange() {
  if (!hasMetaMask() || !window.ethereum.on) return;
  window.ethereum.on("accountsChanged", () => location.reload());
  window.ethereum.on("chainChanged", () => location.reload());
}

// ---------- small display helpers ----------
export const shortAddr = (a) => (a ? `${a.slice(0, 6)}…${a.slice(-4)}` : "");
export const txLink = (hash) => `${EXPLORER}/tx/${hash}`;
export const addressLink = (addr) => `${EXPLORER}/address/${addr}`;
export const sameAddress = (a, b) => !!a && !!b && a.toLowerCase() === b.toLowerCase();

// Turns MetaMask / contract errors into a readable sentence, e.g.
// "Unauthorized: institution only" instead of a long technical error.
export function friendlyError(e) {
  if (e?.code === "ACTION_REJECTED" || e?.code === 4001 || e?.info?.error?.code === 4001) {
    return "You rejected the request in MetaMask.";
  }
  const msg = e?.reason || e?.revert?.args?.[0] || e?.shortMessage || e?.message || String(e);
  return msg.replace(/^execution reverted:?\s*/i, "");
}
