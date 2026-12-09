import { initLayout } from "./layout.js";
import {
    generateCredentialQR,
    downloadCredentialQR
} from "./qr.js";
import { getDetails, getHistory } from "./registry.js";
import {
    addressLink,
    txLink,
    sameAddress,
    friendlyError
} from "./wallet.js";
import {
    hashCredential,
    normalizeCredential
} from "./hash.js";
import { INST_CODE } from "./config.js";

const $ = id => document.getElementById(id);

const state = await initLayout("holder");

let loadedCredential = null;
let fileVersion = 0;
let lookupVersion = 0;

function showResult(id, message, type = "info") {
    const element = $(id);
    element.className = `result ${type}`;
    element.textContent = message;
}

function clearResult(id) {
    $(id).replaceChildren();
    $(id).className = "";
}

function formatDate(timestamp) {
    return timestamp
        ? new Date(timestamp * 1000).toLocaleString()
        : "Not revoked";
}

function addDetail(container, label, value) {
    const dt = document.createElement("dt");
    const dd = document.createElement("dd");

    dt.textContent = label;
    dd.textContent = String(value);

    container.append(dt, dd);
}

function createLink(url, label) {
    const link = document.createElement("a");

    link.href = url;
    link.textContent = label;
    link.target = "_blank";
    link.rel = "noopener noreferrer";

    return link;
}

function addAddress(container, label, address) {
    const dt = document.createElement("dt");
    const dd = document.createElement("dd");

    dt.textContent = label;
    dd.append(createLink(addressLink(address), address));

    container.append(dt, dd);
}

function clearRecord() {
    $("recordCard").hidden = true;
    $("credentialQR").replaceChildren();
    $("downloadQRBtn").disabled = true;
    delete $("downloadQRBtn").dataset.credentialID;

    clearResult("qrMessage");
    $("recordDetails").replaceChildren();

    clearResult("credentialStatus");
    clearResult("ownershipResult");
    clearResult("historyResult");
}

function displayOwnership(holderAddress) {
    if (!state.account) {
        showResult(
            "ownershipResult",
            "Connect MetaMask to check whether this credential belongs to your wallet."
        );
        return;
    }

    if (sameAddress(holderAddress, state.account)) {
        showResult(
            "ownershipResult",
            "This credential belongs to your connected wallet.",
            "ok"
        );
    } else {
        showResult(
            "ownershipResult",
            "This credential is registered to a different wallet."
        );
    }
}

function displayHistory(history) {
    const container = $("historyResult");

    container.replaceChildren();

    if (!history.issued) {
        container.textContent = "No issuance event found.";
        return;
    }

    const issued = document.createElement("p");

    issued.append(
        `Issued: ${formatDate(history.issued.date)} — `,
        createLink(
            txLink(history.issued.tx),
            "View issuance transaction"
        )
    );

    container.append(issued);

    const revoked = document.createElement("p");

    if (history.revoked) {
        revoked.append(
            `Revoked: ${formatDate(history.revoked.date)} — `,
            createLink(
                txLink(history.revoked.tx),
                "View revocation transaction"
            )
        );
    } else {
        revoked.textContent = "No revocation event recorded.";
    }

    container.append(revoked);
}

async function lookupCredential(id, version) {
    const details = await getDetails(id);

    if (version !== lookupVersion) return;

    $("recordCard").hidden = false;

    showResult(
        "credentialStatus",
        `Credential status: ${details.status}`,
        details.status === "Active" ? "ok" : "error"
    );

    displayOwnership(details.holder);

    const container = $("recordDetails");

    addDetail(container, "Credential ID", id);
    addDetail(container, "Status", details.status);

    addAddress(container, "Holder", details.holder);
    addAddress(container, "Issuer", details.issuer);

    addDetail(
        container,
        "Issued",
        formatDate(details.issueDate)
    );

    addDetail(
        container,
        "Revoked",
        formatDate(details.revokeDate)
    );

    addDetail(
        container,
        "Credential hash",
        details.credentialHash
    );

    addDetail(
        container,
        "Institution signature",
        details.signature
    );

    if (
        loadedCredential &&
        loadedCredential.credentialID === id
    ) {
        const presentedHash = hashCredential(
            loadedCredential.credential,
            INST_CODE
        );

        const matches =
            presentedHash.toLowerCase() ===
            details.credentialHash.toLowerCase();

        addDetail(
            container,
            "Imported file integrity",
            matches ? "Hash matches" : "Hash mismatch"
        );
    }

    // Generate a QR code for the retrieved credential.
    // Generate a QR code for the retrieved credential.
    try {
        generateCredentialQR($("credentialQR"), id);

        $("downloadQRBtn").dataset.credentialID = id;
        $("downloadQRBtn").disabled = false;

        showResult(
            "qrMessage",
            `QR code generated for ${id}.`,
            "ok"
        );
    } catch (error) {
        $("downloadQRBtn").disabled = true;

        showResult(
            "qrMessage",
            friendlyError(error),
            "error"
        );
    }
    showResult("historyResult", "Loading history...");

    try {
        const history = await getHistory(id);

        if (version === lookupVersion) {
            displayHistory(history);
        }
    } catch (error) {
        if (version === lookupVersion) {
            showResult(
                "historyResult",
                friendlyError(error),
                "error"
            );
        }
    }
}

$("lookupForm").addEventListener("submit", async event => {
    event.preventDefault();

    const version = ++lookupVersion;

    clearRecord();
    clearResult("lookupMessage");

    const id = $("credentialID").value.trim();

    if (!id) {
        showResult(
            "lookupMessage",
            "Enter a credential ID.",
            "error"
        );
        return;
    }

    $("lookupBtn").disabled = true;

    try {
        showResult(
            "lookupMessage",
            "Reading blockchain record..."
        );

        await lookupCredential(id, version);

        if (version === lookupVersion) {
            clearResult("lookupMessage");
        }
    } catch (error) {
        if (version === lookupVersion) {
            clearRecord();

            showResult(
                "lookupMessage",
                friendlyError(error),
                "error"
            );
        }
    } finally {
        $("lookupBtn").disabled = false;
    }
});

$("credentialID").addEventListener("input", () => {
    lookupVersion++;
    clearRecord();
    clearResult("lookupMessage");
});

$("downloadQRBtn").addEventListener("click", () => {
    try {
        const id = $("downloadQRBtn").dataset.credentialID;

        downloadCredentialQR($("credentialQR"), id);

        showResult(
            "qrMessage",
            "QR code download requested.",
            "ok"
        );
    } catch (error) {
        showResult(
            "qrMessage",
            friendlyError(error),
            "error"
        );
    }
});
function clearFile() {
    loadedCredential = null;

    $("downloadBtn").disabled = true;
    $("filePreview").hidden = true;
    $("academicDetails").replaceChildren();

    clearResult("fileMessage");
}

$("credentialFile").addEventListener("change", async event => {
    const version = ++fileVersion;

    clearFile();

    lookupVersion++;
    clearRecord();
    clearResult("lookupMessage");

    const file = event.target.files[0];

    if (!file) return;

    try {
        if (file.size > 1024 * 1024) {
            throw new Error("Credential file is too large.");
        }

        const data = JSON.parse(await file.text());

        if (version !== fileVersion) return;

        if (
            !data ||
            typeof data.credentialID !== "string" ||
            !data.credentialID.trim() ||
            !data.credential ||
            typeof data.credential !== "object"
        ) {
            throw new Error("Invalid credential JSON format.");
        }

        const normalized = normalizeCredential(
            data.credential
        );

        // Validate the academic data using the shared rules.
        hashCredential(normalized, INST_CODE);

        // Preserve the original issued JSON and its metadata.
        loadedCredential = data;

        $("credentialID").value = data.credentialID;

        const container = $("academicDetails");

        addDetail(container, "Student name", normalized.studentName);
        addDetail(container, "Student ID", normalized.studentID);
        addDetail(container, "Degree", normalized.degree);
        addDetail(container, "Program", normalized.program);
        addDetail(container, "Graduation date", normalized.graduationDate);
        addDetail(container, "GPA", normalized.gpa);

        $("filePreview").hidden = false;
        $("downloadBtn").disabled = false;

        showResult(
            "fileMessage",
            "Credential file loaded. Use View credential to check its blockchain record.",
            "ok"
        );
    } catch (error) {
        if (version === fileVersion) {
            clearFile();

            showResult(
                "fileMessage",
                error.message,
                "error"
            );
        }
    }
});

$("downloadBtn").addEventListener("click", () => {
    if (!loadedCredential) return;

    const blob = new Blob(
        [JSON.stringify(loadedCredential, null, 2)],
        { type: "application/json" }
    );

    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");

    const safeID = loadedCredential.credentialID
        .replace(/[^a-zA-Z0-9_-]/g, "_")
        .slice(0, 100);

    link.href = url;
    link.download = `${safeID}.json`;

    document.body.append(link);
    link.click();
    link.remove();

    setTimeout(() => URL.revokeObjectURL(url), 1000);

    showResult(
        "fileMessage",
        "Credential download requested. Share the file only with trusted verifiers.",
        "ok"
    );
});

$("clearBtn").addEventListener("click", () => {
    fileVersion++;
    lookupVersion++;

    $("credentialFile").value = "";

    clearFile();
    clearRecord();
    clearResult("lookupMessage");
});