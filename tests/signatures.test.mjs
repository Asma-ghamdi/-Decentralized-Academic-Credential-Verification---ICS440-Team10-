import assert from "node:assert/strict";
import * as ethers from "ethers";

import {
    signHash,
    recoverSigner,
    verifySignature
} from "../frontend/js/signatures.js";

const institution = ethers.Wallet.createRandom();
const unauthorized = ethers.Wallet.createRandom();

const credentialHash = ethers.keccak256(
    ethers.toUtf8Bytes("0039bb74" + "Sample credential")
);

const modifiedHash = ethers.keccak256(
    ethers.toUtf8Bytes("0039bb74" + "Modified credential")
);

console.log("=== Digital Signature Unit Tests ===");
console.log("Algorithm: ECDSA / EIP-191");
console.log("Institution:", institution.address);
console.log("Credential hash:", credentialHash);
console.log("");

// Test 1: Correct signature
const signature = await signHash(
    ethers, institution, credentialHash
);

const validResult = verifySignature(
    ethers, credentialHash, signature, institution.address
);

assert.equal(validResult.isValid, true);
assert.equal(validResult.recoveredSigner, institution.address);

console.log("PASS T01: Correct signature accepted");

// Test 2: Signer recovery
const recovered = recoverSigner(
    ethers, credentialHash, signature
);

assert.equal(recovered, institution.address);

console.log("Recovered signer:", recovered);
console.log("PASS T02: Recovered signer matches institution");

// Test 3: Unauthorized signer
const wrongSignature = await signHash(
    ethers, unauthorized, credentialHash
);

assert.equal(
    verifySignature(
        ethers, credentialHash,
        wrongSignature, institution.address
    ).isValid,
    false
);

console.log("PASS T03: Unauthorized signer rejected");

// Test 4: Modified credential hash
assert.equal(
    verifySignature(
        ethers, modifiedHash,
        signature, institution.address
    ).isValid,
    false
);

console.log("PASS T04: Modified hash rejected");

// Test 5: Malformed signature
assert.equal(
    verifySignature(
        ethers, credentialHash,
        "0x1234", institution.address
    ).isValid,
    false
);

console.log("PASS T05: Malformed signature rejected");

// Test 6: Invalid hash format
await assert.rejects(
    () => signHash(ethers, institution, "0x1234"),
    /Invalid credential hash/
);

console.log("PASS T06: Invalid hash format rejected");

console.log("");
console.log("RESULT: All 6 signature tests passed");