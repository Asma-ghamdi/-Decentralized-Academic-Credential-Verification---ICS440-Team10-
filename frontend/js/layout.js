// frontend/js/layout.js
// Shared page frame (Member A, task 4.6): top bar with navigation, wallet button,
// network check and the contract's identity. Every page calls initLayout() once:
//
//   import { initLayout } from "./js/layout.js";
//   const state = await initLayout("verify");
//   // state = { account, onSepolia, isInstitution, info: { name, code, institution } }

import {
  hasMetaMask, getCurrentAccount, isOnSepolia, connectWallet, ensureSepolia,
  getReadContract, reloadOnWalletChange, shortAddr, addressLink, sameAddress, friendlyError,
} from "./wallet.js";
import { CONTRACT_ADDRESS, INSTITUTION_NAME, INST_CODE } from "./config.js";

const PAGES = [
  { id: "home", href: "index.html", label: "Home" },
  { id: "institution", href: "institution.html", label: "Institution" },
  { id: "verify", href: "verifier.html", label: "Verify" },
  { id: "holder", href: "holder.html", label: "Holder" },
];

// Small DOM helper: el("a", { href: "x", class: "y" }, "text", child, ...)
export function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "class") node.className = v;
    else if (k.startsWith("on")) node.addEventListener(k.slice(2), v);
    else node.setAttribute(k, v);
  }
  for (const c of children) if (c != null) node.append(c);
  return node;
}

// Coloured message bar under the header. kind: info | warn | error | ok
export function showBanner(text, kind = "info", action = null) {
  const box = document.getElementById("app-banners");
  const banner = el("div", { class: `banner ${kind}` }, el("span", {}, text));
  if (action) banner.append(el("button", { class: "btn small", onclick: action.onClick }, action.label));
  box.append(banner);
  return banner;
}

export async function initLayout(activePage) {
  // ---- header skeleton ----
  const header = document.getElementById("app-header");
  const nav = el("nav", {}, ...PAGES.map((p) =>
    el("a", { href: p.href, class: p.id === activePage ? "active" : "" }, p.label)));
  const walletBox = el("div", { class: "wallet" });
  header.append(
    el("div", { class: "brand" }, el("span", { class: "logo" }, "🎓"), el("span", {}, "Credential Registry")),
    nav,
    walletBox,
  );
  const info = el("div", { class: "contract-strip", id: "contract-strip" }, "Loading contract…");
  header.after(el("div", { id: "app-banners" }), info);

  reloadOnWalletChange();
  const state = { account: null, onSepolia: false, isInstitution: false, info: null };

  // ---- wallet status ----
  if (!hasMetaMask()) {
    walletBox.append(el("span", { class: "pill muted" }, "No MetaMask"));
    showBanner("MetaMask was not found. You can still verify credentials (read-only); issuing needs MetaMask.", "warn");
  } else {
    state.account = await getCurrentAccount();
    state.onSepolia = await isOnSepolia();
    if (state.account) {
      walletBox.append(
        el("span", { class: `pill ${state.onSepolia ? "ok" : "warn"}` }, state.onSepolia ? "Sepolia" : "Wrong network"),
        el("a", { class: "pill mono", href: addressLink(state.account), target: "_blank" }, shortAddr(state.account)),
      );
    } else {
      walletBox.append(el("button", {
        class: "btn", id: "connect-btn",
        onclick: async () => {
          try { await connectWallet(); location.reload(); } catch (e) { showBanner(friendlyError(e), "error"); }
        },
      }, "Connect MetaMask"));
    }
    if (state.account && !state.onSepolia) {
      showBanner("Your wallet is not on the Sepolia test network.", "warn", {
        label: "Switch to Sepolia",
        onClick: async () => {
          try { await ensureSepolia(); } catch (e) { showBanner(friendlyError(e), "error"); }
        },
      });
    }
  }

  // ---- contract identity (read from the chain, proves which contract we use) ----
  if (!CONTRACT_ADDRESS) {
    info.textContent = "";
    info.append(el("span", {}, "Contract not deployed yet — set CONTRACT_ADDRESS in js/config.js."));
    return state;
  }
  try {
    const c = await getReadContract();
    const [name, code, institution] = await Promise.all([c.institutionName(), c.instCode(), c.institutionAddress()]);
    state.info = { name, code, institution };
    state.isInstitution = sameAddress(state.account, institution);

    info.textContent = "";
    info.append(
      el("span", {}, el("b", {}, name), ` · instCode ${code}`),
      el("span", {}, "Contract ", el("a", { class: "mono", href: addressLink(CONTRACT_ADDRESS), target: "_blank" }, shortAddr(CONTRACT_ADDRESS))),
      el("span", {}, "Institution ", el("a", { class: "mono", href: addressLink(institution), target: "_blank" }, shortAddr(institution))),
    );
    if (state.account) {
      walletBox.prepend(el("span", { class: `pill ${state.isInstitution ? "inst" : "muted"}` },
        state.isInstitution ? "Institution" : "Not the institution"));
    }
    if (name !== INSTITUTION_NAME || code !== INST_CODE) {
      showBanner(`This contract says "${name}" / ${code}, but config.js expects ${INSTITUTION_NAME} / ${INST_CODE}. Check CONTRACT_ADDRESS.`, "warn");
    }
  } catch (e) {
    info.textContent = "Could not read the contract.";
    showBanner(`Could not read the contract: ${friendlyError(e)}`, "error");
  }
  return state;
}
