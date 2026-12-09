import { initLayout } from "./layout.js";
import {
    scanCredentialQR,
    validateScannedID
} from "./qr.js";
import { hashCredential, FIELD_ORDER } from "./hash.js";
import { recoverSigner } from "./signature.js";
import { getDetails, getHistory } from "./registry.js";
import {
    getReadContract,
    txLink,
    friendlyError
} from "./wallet.js";
import { INST_CODE } from "./config.js";
import {
    payVerificationFee,
    getFee,
    formatFee
} from "./fee.js";

const $ = (id) => document.getElementById(id);

const form = $("verifyForm");
const verifyBtn = $("verifyBtn");
const historyBtn = $("historyBtn");
const payBtn = $("payBtn");
let operationBusy = false;
let feeAvailable = false;

function setOperationBusy(busy) {
    operationBusy = busy;

    for (const element of form.elements) {
        element.disabled = busy;
    }

    $("credentialFile").disabled = busy;
    $("historyID").disabled = busy;
    historyBtn.disabled = busy;

    payBtn.disabled = busy || !feeAvailable;

    updateQRControls();
}

function showResult(id, message, type = "info") {
    const element = $(id);
    element.className = `result ${type}`;
    element.textContent = message;
}

function clearResult(id) {
    $(id).replaceChildren();
    $(id).className = "";
}

function clearVerification() {
    $("resultCard").hidden = true;
    clearResult("verificationResult");
    $("verificationChecks").replaceChildren();
    $("cryptoDetails").replaceChildren();
}

function addCheck(label, passed) {
    const item = document.createElement("li");

    const icon = document.createElement("span");
    icon.className = "icon";
    icon.textContent = passed === null ? "—" : passed ? "✓" : "✗";

    const text = document.createElement("span");
    text.className = "text";
    text.textContent = `${label}: ${
        passed === null ? "Not applicable" :
        passed ? "Passed" : "Failed"
    }`;

    if (passed === false) {
        item.classList.add("failed");
    }

    item.append(icon, text);
    $("verificationChecks").append(item);
}

function addDetail(container, label, value) {
    const dt = document.createElement("dt");
    const dd = document.createElement("dd");

    dt.textContent = label;
    dd.textContent = String(value);

    container.append(dt, dd);
}

function addTransactionLink(container, hash) {
    const link = document.createElement("a");

    link.href = txLink(hash);
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = "View transaction on Etherscan";

    container.append(link);
}

function readCredential() {
    return Object.fromEntries(
        FIELD_ORDER.map(field => [field, $(field).value])
    );
}

function getCredentialID() {
    const id = $("credentialID").value.trim();

    if (!id) {
        throw new Error("Enter a credential ID.");
    }

    return id;
}

// Import credential data locally without uploading it.
$("credentialFile").addEventListener("change", async event => {
    if (operationBusy || qrBusy || cameraRunning) return;

    clearVerification();
    clearResult("inputMessage");

    const file = event.target.files[0];
    if (!file) return;

    setOperationBusy(true);

    try {
        if (file.size > 1024 * 1024) {
            throw new Error("Credential file is too large.");
        }

        const data = JSON.parse(await file.text());

        if (
            !data ||
            typeof data.credentialID !== "string" ||
            !data.credentialID.trim() ||
            !data.credential ||
            typeof data.credential !== "object"
        ) {
            throw new Error("Invalid credential JSON format.");
        }

        for (const field of FIELD_ORDER) {
            const value = data.credential[field];

            if (
                value === undefined ||
                value === null ||
                !["string", "number"].includes(typeof value)
            ) {
                throw new Error(`Missing or invalid field: ${field}`);
            }
        }

        hashCredential(data.credential, INST_CODE);

        $("credentialID").value = data.credentialID;

        for (const field of FIELD_ORDER) {
            $(field).value = data.credential[field];
        }

        clearResult("qrMessage");
        clearResult("historyResult");
        clearResult("feeResult");
        $("historyID").value = data.credentialID;

        showResult(
            "inputMessage",
            "Credential JSON loaded successfully.",
            "ok"
        );
    } catch (error) {
        showResult("inputMessage", error.message, "error");
    } finally {
        setOperationBusy(false);
    }
});

async function verifyCredential() {
    clearVerification();
    clearResult("inputMessage");

    const id = getCredentialID();
    const presentedHash = hashCredential(
        readCredential(),
        INST_CODE
    );

    const contract = await getReadContract();

    const [
        exists,
        isActive,
        hashMatches,
        signatureValid
    ] = await contract.verifyCredential(id, presentedHash);

    let recoveredSigner = "Unavailable";
    let institutionAddress = "Unavailable";
    let storedHash = "Unavailable";
    let offChainValid = null;

    if (exists) {
        const details = await getDetails(id);

        storedHash = details.credentialHash;
        institutionAddress = await contract.institutionAddress();

        try {
            recoveredSigner = recoverSigner(
                storedHash,
                details.signature
            );

            offChainValid =
                recoveredSigner.toLowerCase() ===
                institutionAddress.toLowerCase();
        } catch {
            offChainValid = false;
        }
    }

    let decision;

    if (!exists) {
        decision = "Not found";
    } else if (!isActive) {
        decision = "Revoked";
    } else if (!hashMatches) {
        decision = "Tampered";
    } else if (!signatureValid || !offChainValid) {
        decision = "Bad signature";
    } else {
        decision = "Authentic";
    }

    $("resultCard").hidden = false;

    showResult(
        "verificationResult",
        decision,
        decision === "Authentic" ? "ok" : "error"
    );

    addCheck("Credential exists", exists);
    addCheck("Credential is active", exists ? isActive : null);
    addCheck("Credential hash matches", exists ? hashMatches : null);
    addCheck("On-chain signature", exists ? signatureValid : null);
    addCheck("Off-chain signature", offChainValid);

    const details = $("cryptoDetails");

    addDetail(details, "Credential ID", id);
    addDetail(details, "Presented hash", presentedHash);
    addDetail(details, "Stored hash", storedHash);
    addDetail(details, "Institution", institutionAddress);
    addDetail(details, "Recovered signer", recoveredSigner);

    $("historyID").value = id;

    return decision;
}

form.addEventListener("submit", async event => {
    event.preventDefault();

    if (operationBusy || qrBusy || cameraRunning) return;

    setOperationBusy(true);

    try {
        showResult("inputMessage", "Verifying credential...");
        await verifyCredential();
    } catch (error) {
        clearVerification();
        showResult("inputMessage", friendlyError(error), "error");
    } finally {
        setOperationBusy(false);
    }
});

form.addEventListener("input", clearVerification);

form.addEventListener("reset", () => {
    clearVerification();
    clearResult("inputMessage");
    clearResult("feeResult");
    $("credentialFile").value = "";
});


// ============================================================================
// QR code scanning (Optional Extension)
// ============================================================================

let qrScanner = null;
let cameraRunning = false;
let qrBusy = false;

function getQRScanner() {
    if (typeof window.Html5Qrcode !== "function") {
        throw new Error("QR scanner library unavailable.");
    }

    if (!qrScanner) {
        qrScanner = new window.Html5Qrcode("qrReader");
    }

    return qrScanner;
}

function applyScannedCredentialID(value) {
    const id = validateScannedID(value);
    const previousID = $("credentialID").value.trim();

    // Prevent mixing academic data from different credentials.
    if (previousID !== id) {
        for (const field of FIELD_ORDER) {
            $(field).value = "";
        }

        $("credentialFile").value = "";
    }

    clearVerification();
    clearResult("inputMessage");
    clearResult("feeResult");
    clearResult("historyResult");

    $("credentialID").value = id;
    $("historyID").value = id;

    showResult(
        "qrMessage",
        `QR code scanned successfully: ${id}. ` +
        "Provide the original academic data to verify the credential.",
        "ok"
    );
}

function updateQRControls() {
    const locked = operationBusy || cameraRunning || qrBusy;

    for (const element of form.elements) {
        element.disabled = locked;
    }

    $("credentialFile").disabled = locked;
    $("historyID").disabled = locked;
    historyBtn.disabled = locked;

    payBtn.disabled = locked || !feeAvailable;

    $("startQRBtn").disabled = locked;

    $("stopQRBtn").disabled =
        operationBusy || !cameraRunning || qrBusy;

    $("qrFile").disabled = locked;
}

async function stopQRCamera() {
    if (cameraRunning && qrScanner) {
        await qrScanner.stop();
        cameraRunning = false;
        qrScanner.clear();
    }

    updateQRControls();
}

// Scan a QR code from an uploaded image.
$("qrFile").addEventListener("change", async event => {
    const file = event.target.files[0];

    if (!file || qrBusy || cameraRunning) return;

    qrBusy = true;
    updateQRControls();
    clearResult("qrMessage");

    try {
        if (file.size > 10 * 1024 * 1024) {
            throw new Error("QR image is too large.");
        }

        const scanner = getQRScanner();
        const id = await scanCredentialQR(scanner, file);

        applyScannedCredentialID(id);
    } catch (error) {
        showResult(
            "qrMessage",
            "Unable to read a valid credential QR code.",
            "error"
        );
    } finally {
        event.target.value = "";
        qrBusy = false;
        updateQRControls();
    }
});

// Scan a QR code using the device camera.
$("startQRBtn").addEventListener("click", async () => {
    if (qrBusy || cameraRunning) return;

    qrBusy = true;
    updateQRControls();
    clearResult("qrMessage");

    try {
        if (!window.isSecureContext ||
            !navigator.mediaDevices?.getUserMedia) {
            throw new Error(
                "Camera scanning requires HTTPS or localhost. " +
                "You can upload a QR image instead."
            );
        }

        const scanner = getQRScanner();

        await scanner.start(
            { facingMode: "environment" },
            { fps: 10, qrbox: 200 },
            async decodedText => {
                if (qrBusy || !cameraRunning) return;

                qrBusy = true;
                updateQRControls();

                try {
                    const id = validateScannedID(decodedText);

                    await stopQRCamera();
                    applyScannedCredentialID(id);
                } catch (error) {
                    showResult(
                        "qrMessage",
                        friendlyError(error),
                        "error"
                    );
                } finally {
                    qrBusy = false;
                    updateQRControls();
                }
            },
            () => {
                // Ignore frames without a readable QR code.
            }
        );

        cameraRunning = true;

        showResult(
            "qrMessage",
            "Point the camera at the credential QR code."
        );
    } catch (error) {
        showResult(
            "qrMessage",
            friendlyError(error),
            "error"
        );
    } finally {
        qrBusy = false;
        updateQRControls();
    }
});

$("stopQRBtn").addEventListener("click", async () => {
    try {
        await stopQRCamera();

        showResult("qrMessage", "Camera stopped.");
    } catch (error) {
        showResult(
            "qrMessage",
            friendlyError(error),
            "error"
        );
    }
});

form.addEventListener("reset", () => {
    $("qrFile").value = "";
    clearResult("qrMessage");
});

updateQRControls();


// Reconstruct credential history from blockchain events.
async function displayHistory() {
    const id = $("historyID").value.trim();

    if (!id) {
        throw new Error("Enter a credential ID.");
    }

    const history = await getHistory(id);
    const container = $("historyResult");

    container.replaceChildren();
    container.className = "result info";

    if (!history.issued) {
        container.textContent = "No issuance record found.";
        return;
    }

    function renderEvent(title, event) {
        const heading = document.createElement("h3");
        heading.textContent = title;

        const details = document.createElement("dl");
        details.className = "details";

        addDetail(
            details,
            "Date",
            new Date(event.date * 1000).toLocaleString()
        );

        addDetail(details, "Issuer", event.issuer);

        if (event.holder) {
            addDetail(details, "Holder", event.holder);
        }

        if (event.credentialHash) {
            addDetail(details, "Hash", event.credentialHash);
        }

        container.append(heading, details);
        addTransactionLink(container, event.tx);
    }

    renderEvent("1. Credential issued", history.issued);

    if (history.revoked) {
        renderEvent("2. Credential revoked", history.revoked);
    } else {
        const status = document.createElement("p");
        status.textContent = "No revocation event recorded.";
        container.append(status);
    }
}

historyBtn.addEventListener("click", async () => {
    if (operationBusy || qrBusy || cameraRunning) return;

    setOperationBusy(true);

    try {
        showResult("historyResult", "Loading blockchain history...");
        await displayHistory();
    } catch (error) {
        showResult("historyResult", friendlyError(error), "error");
    } finally {
        setOperationBusy(false);
    }
});

// Optional paid verification request.

async function loadFee() {
    try {
        const fee = await getFee();

        $("feeAmount").textContent =
            `Verification fee: ${formatFee(fee)}`;

        feeAvailable = true;
        payBtn.disabled = false;
    } catch {
        feeAvailable = false;
        payBtn.disabled = true;
    }
}

payBtn.addEventListener("click", async () => {
    if (operationBusy || qrBusy || cameraRunning) return;
    if (!form.reportValidity()) return;

    setOperationBusy(true);

    let paymentConfirmed = false;

    try {
        const id = getCredentialID();

        hashCredential(readCredential(), INST_CODE);

        const fee = await getFee();

        if (!window.confirm(
            `Record a paid verification request for ${id}?\n` +
            `Fee: ${formatFee(fee)} plus network gas.`
        )) return;

        showResult("feeResult", "Waiting for payment confirmation...");

        const { tx } = await payVerificationFee(id);

        paymentConfirmed = true;

        showResult("feeResult", "Payment confirmed.", "ok");
        addTransactionLink($("feeResult"), tx.hash);

        await verifyCredential();
    } catch (error) {
        if (paymentConfirmed) {
            showResult(
                "inputMessage",
                "Payment confirmed, but verification failed: " +
                friendlyError(error),
                "error"
            );
        } else {
            showResult("feeResult", friendlyError(error), "error");
        }
    } finally {
        setOperationBusy(false);
    }
});

await initLayout("verify");
await loadFee();