// frontend/js/institution.js
// Institution page (Member A): issue credentials (task 4.7) and revoke them (task 4.8).
// Depends on Member B's parts: signHash (js/signature.js, task 5.3),
// getCredentialDetails (contract, 5.2) and verifyInstitutionSignature (contract, 5.4).

import { initLayout, el, showBanner } from "./layout.js";
import { hashCredential, canonicalString, normalizeCredential } from "./hash.js";
import { getWriteContract, txLink, addressLink, shortAddr, friendlyError } from "./wallet.js";
import { isAddress, getAddress } from "./ethers.js";
import { signHash } from "./signature.js";                        // Member B, task 5.3
import { getDetails, getHistory, listIssued } from "./registry.js"; // getDetails -> Member B, task 5.2
import { INST_CODE, CONTRACT_ADDRESS, CHAIN_ID } from "./config.js";

const $ = (id) => document.getElementById(id);
const FIELDS = ["studentName", "studentID", "degree", "program", "graduationDate", "gpa"];

const state = await initLayout("institution");
const form = $("issue-form");
const issueBtn = $("issue-btn");
const stepsBox = $("issue-steps");

// ---------- who can use this page ----------
if (!CONTRACT_ADDRESS || !state.info) {
  issueBtn.disabled = true;
  $("revoke-btn").disabled = true;
} else if (!state.account) {
  issueBtn.disabled = true;
  $("revoke-btn").disabled = true;
  showBanner("Connect MetaMask with the Institution account to issue or revoke credentials.", "info");
} else if (!state.isInstitution) {
  // Left enabled on purpose: the CONTRACT rejects non-institution accounts,
  // which is useful to demonstrate on-chain access control.
  showBanner("You are not connected as the institution. The contract will reject issuing and revoking from this account.", "warn");
}

// ---------- optional: fill the form from docs/sample-data.json ----------
let samples = [];
try {
  const res = await fetch("../docs/sample-data.json");
  if (res.ok) samples = (await res.json()).credentials || [];
} catch { /* sample file not reachable: just hide the picker */ }
if (samples.length) {
  $("sample-row").hidden = false;
  for (const [i, s] of samples.entries()) {
    $("sample").append(el("option", { value: i }, `${s.credentialID} – ${s.data.studentName} (${s.data.program})`));
  }
  $("sample").addEventListener("change", (e) => {
    const s = samples[e.target.value];
    if (!s) return;
    $("credentialID").value = s.credentialID;
    for (const f of FIELDS) $(f).value = s.data[f];
  });
}

// ---------- helpers ----------
function readForm() {
  return {
    credentialID: $("credentialID").value.trim(),
    holder: $("holder").value.trim(),
    data: Object.fromEntries(FIELDS.map((f) => [f, $(f).value])),
  };
}

// Progress list: each step shows ⏳ while running, ✅ when done, ❌ on error.
function stepList(box = stepsBox) {
  box.textContent = "";
  const list = el("ol", { class: "steps" });
  box.append(list);
  return {
    start(text) {
      const li = el("li", { class: "running" }, el("span", { class: "icon" }, "⏳"), el("span", { class: "text" }, text));
      list.append(li);
      return {
        done(extra) { li.className = "done"; li.querySelector(".icon").textContent = "✅"; if (extra) li.append(extra); },
        fail(msg) {
          li.className = "failed"; li.querySelector(".icon").textContent = "❌";
          li.append(el("div", { class: "result error" }, msg));
        },
      };
    },
  };
}

const code = (t) => el("code", { class: "wrap" }, t);

// Parts that are Member B's tasks fail with "Not implemented" until she finishes them.
function withHint(msg) {
  if (!/not implemented/i.test(msg)) return msg;
  if (/signature\.js|5\.3/.test(msg)) return msg;
  return `${msg} – this uses one of Member B's contract functions (getCredentialDetails / verifyInstitutionSignature), which the deployed contract does not have yet.`;
}

// ---------- preview: shows exactly what gets hashed ----------
$("preview-btn").addEventListener("click", () => {
  stepsBox.textContent = "";
  try {
    const { data } = readForm();
    stepsBox.append(el("div", { class: "result info" },
      el("div", {}, el("b", {}, "Hashed input: "), code(INST_CODE + canonicalString(data))),
      el("div", {}, el("b", {}, "Credential hash: "), code(hashCredential(data, INST_CODE))),
    ));
  } catch (e) {
    stepsBox.append(el("div", { class: "result error" }, e.message));
  }
});

// ---------- issue ----------
form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const { credentialID, holder, data } = readForm();
  const steps = stepList();
  issueBtn.disabled = true;
  let step;
  try {
    // 1. check the inputs and compute the salted hash
    step = steps.start("Checking the data and computing the salted hash");
    if (!credentialID) throw new Error("Credential ID is required.");
    if (!isAddress(holder)) throw new Error("Holder address is not a valid Ethereum address.");
    const holderAddress = getAddress(holder);
    const credentialHash = hashCredential(data, INST_CODE);
    step.done(el("div", {}, code(credentialHash)));

    // 2. the institution signs the hash (MetaMask popup, free)
    step = steps.start("Signing the hash in MetaMask (free – no transaction)");
    const signature = await signHash(credentialHash);
    step.done(el("div", {}, code(`${signature.slice(0, 22)}…${signature.slice(-8)}`)));

    // 3. dry run: the contract checks everything without spending gas
    step = steps.start("Checking with the contract (dry run, no gas)");
    const contract = await getWriteContract();
    await contract.issueCredential.staticCall(credentialID, credentialHash, holderAddress, signature);
    step.done();

    // 4. real transaction (MetaMask popup, costs a little SepoliaETH)
    step = steps.start("Sending the transaction – confirm it in MetaMask");
    const tx = await contract.issueCredential(credentialID, credentialHash, holderAddress, signature);
    step.done(el("div", {}, el("a", { href: txLink(tx.hash), target: "_blank" }, "View on Etherscan ↗")));

    // 5. wait until it is in a block
    step = steps.start("Waiting for the transaction to be confirmed");
    const receipt = await tx.wait();
    step.done(el("div", {}, `Confirmed in block ${receipt.blockNumber}.`));
    loadList();

    // success + credential file for the holder (off-chain copy of the data)
    const file = {
      type: "AcademicCredential",
      version: 1,
      credentialID,
      credential: normalizeCredential(data),
      holder: holderAddress,
      instCode: INST_CODE,
      credentialHash,
      signature,
      contract: CONTRACT_ADDRESS,
      chainId: Number(CHAIN_ID),
      issueTx: tx.hash,
    };
    stepsBox.append(el("div", { class: "result ok" },
      el("div", {}, el("b", {}, `Credential ${credentialID} issued.`), " Give the holder the credential file below – it contains the original data, which is NOT on the blockchain."),
      el("div", { class: "actions" }, el("button", {
        type: "button", class: "btn",
        onclick: () => downloadJson(file, `${credentialID}.json`),
      }, "Download credential file")),
    ));
  } catch (err) {
    const msg = withHint(friendlyError(err));
    if (step) step.fail(msg); else showBanner(msg, "error");
  } finally {
    issueBtn.disabled = false;
  }
});

function downloadJson(obj, filename) {
  const blob = new Blob([JSON.stringify(obj, null, 2)], { type: "application/json" });
  const a = el("a", { href: URL.createObjectURL(blob), download: filename });
  document.body.append(a);
  a.click();
  a.remove();
}

// ===========================================================================
// Revoke (task 4.8)
// ===========================================================================
const fmtDate = (seconds) => new Date(seconds * 1000).toLocaleString();

// Status of one credential: the stored record from getCredentialDetails (Member B, 5.2)
// plus the transaction links from the events. Returns null if the ID was never issued.
async function lookupCredential(credentialID) {
  const history = await getHistory(credentialID);
  if (!history.issued) return null;            // never issued: no need to ask the contract
  const d = await getDetails(credentialID);    // authoritative current state
  return {
    holder: d.holder,
    credentialHash: d.credentialHash,
    issueDate: d.issueDate,
    issueTx: history.issued.tx,
    revoked: d.status === "Revoked"
      ? { date: d.revokeDate, tx: history.revoked?.tx }
      : null,
  };
}

function showLookup(credentialID, info) {
  const box = $("lookup-box");
  box.textContent = "";
  if (!info) {
    box.append(el("div", { class: "result error" }, `No credential with ID "${credentialID}" has been issued by this contract.`));
    return;
  }
  const link = (href, text) => el("a", { href, target: "_blank" }, text);
  const dl = el("dl", { class: "details" },
    el("dt", {}, "Status"), el("dd", {}, el("span", { class: `status ${info.revoked ? "revoked" : "active"}` }, info.revoked ? "Revoked" : "Active")),
    el("dt", {}, "Issued"), el("dd", {}, `${fmtDate(info.issueDate)} · `, link(txLink(info.issueTx), "transaction ↗")),
    el("dt", {}, "Holder"), el("dd", {}, link(addressLink(info.holder), info.holder)),
    el("dt", {}, "Hash"), el("dd", {}, code(info.credentialHash)),
  );
  if (info.revoked) {
    dl.append(el("dt", {}, "Revoked"), el("dd", {}, fmtDate(info.revoked.date),
      ...(info.revoked.tx ? [" · ", link(txLink(info.revoked.tx), "transaction ↗")] : [])));
  }
  box.append(el("div", { class: "result info" }, dl));
}

async function doLookup() {
  const credentialID = $("revokeID").value.trim();
  $("revoke-confirm").textContent = "";
  if (!credentialID) { $("lookup-box").replaceChildren(el("div", { class: "result error" }, "Enter a credential ID.")); return null; }
  $("lookup-box").replaceChildren(el("div", { class: "result info" }, "Looking up…"));
  try {
    const info = await lookupCredential(credentialID);
    showLookup(credentialID, info);
    return info;
  } catch (e) {
    $("lookup-box").replaceChildren(el("div", { class: "result error" }, `Could not look it up: ${withHint(friendlyError(e))}`));
    return undefined; // unknown: lookup failed, but revoking can still be tried
  }
}

$("lookup-btn").addEventListener("click", doLookup);

// Step 1: ask for confirmation (revoking is permanent)
$("revoke-btn").addEventListener("click", async () => {
  const credentialID = $("revokeID").value.trim();
  $("revoke-steps").textContent = "";
  const info = await doLookup();
  if (!credentialID || info === null) return;
  const box = $("revoke-confirm");
  if (info?.revoked) {
    box.replaceChildren(el("div", { class: "result error" }, `${credentialID} is already revoked.`));
    return;
  }
  box.replaceChildren(el("div", { class: "result error" },
    el("div", {}, el("b", {}, `Revoke ${credentialID}?`), " This cannot be undone."),
    el("div", { class: "actions" },
      el("button", { type: "button", class: "btn danger", id: "confirm-revoke", onclick: () => revoke(credentialID) }, "Yes, revoke it"),
      el("button", { type: "button", class: "btn secondary", onclick: () => box.replaceChildren() }, "Cancel"),
    ),
  ));
});

// Step 2: dry run, send, wait
async function revoke(credentialID) {
  $("revoke-confirm").textContent = "";
  $("revoke-btn").disabled = true;
  const steps = stepList($("revoke-steps"));
  let step;
  try {
    step = steps.start("Checking with the contract (dry run, no gas)");
    const contract = await getWriteContract();
    await contract.revokeCredential.staticCall(credentialID);
    step.done();

    step = steps.start("Sending the transaction – confirm it in MetaMask");
    const tx = await contract.revokeCredential(credentialID);
    step.done(el("div", {}, el("a", { href: txLink(tx.hash), target: "_blank" }, "View on Etherscan ↗")));

    step = steps.start("Waiting for the transaction to be confirmed");
    const receipt = await tx.wait();
    step.done(el("div", {}, `Confirmed in block ${receipt.blockNumber}.`));

    $("revoke-steps").append(el("div", { class: "result ok" }, el("b", {}, `Credential ${credentialID} revoked.`), " Verifiers will now see it as revoked."));
    showLookup(credentialID, await lookupCredential(credentialID));
    loadList();
  } catch (err) {
    const msg = friendlyError(err);
    if (step) step.fail(msg); else showBanner(msg, "error");
  } finally {
    $("revoke-btn").disabled = !state.account;
  }
}

// ===========================================================================
// List of issued credentials (from the contract's events, see js/registry.js)
// ===========================================================================
async function loadList() {
  const box = $("list-box");
  if (!CONTRACT_ADDRESS || !state.info) { box.textContent = "Contract not available."; return; }
  box.textContent = "Loading…";
  try {
    const rows = await listIssued();
    if (!rows.length) { box.textContent = "No credentials issued yet."; return; }
    const tbody = el("tbody", {}, ...rows.map((r) => el("tr", {
      onclick: () => { $("revokeID").value = r.id; doLookup(); $("revoke-card").scrollIntoView({ behavior: "smooth" }); },
    },
      el("td", {}, el("b", {}, r.id)),
      el("td", { class: "mono" }, shortAddr(r.holder)),
      el("td", {}, fmtDate(r.date)),
      el("td", {}, el("span", { class: `status ${r.revoked ? "revoked" : "active"}` }, r.revoked ? "Revoked" : "Active")),
    )));
    box.replaceChildren(el("table", { class: "list" },
      el("thead", {}, el("tr", {}, ...["Credential ID", "Holder", "Issued", "Status"].map((h) => el("th", {}, h)))),
      tbody,
    ));
  } catch (e) {
    box.textContent = `Could not load the list: ${friendlyError(e)}`;
  }
}
$("refresh-btn").addEventListener("click", loadList);
loadList();
