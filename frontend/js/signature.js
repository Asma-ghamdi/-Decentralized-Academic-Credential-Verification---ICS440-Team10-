import * as ethers from "./ethers.js";
import { getSigner } from "./wallet.js";

import {
    signHash as signCredentialHash,
    recoverSigner as recoverCredentialSigner,
    verifySignature as verifyCredentialSignature
} from "./signatures.js";

/**
 * Sign the raw 32-byte credential hash using MetaMask.
 */
export async function signHash(credentialHash) {
    const signer = await getSigner();

    return signCredentialHash(
        ethers,
        signer,
        credentialHash
    );
}

/**
 * Recover the Ethereum address that signed the hash.
 */
export function recoverSigner(credentialHash, signature) {
    return recoverCredentialSigner(
        ethers,
        credentialHash,
        signature
    );
}

/**
 * Verify the signature against the registered institution.
 */
export function verifySignature(
    credentialHash,
    signature,
    institutionAddress
) {
    return verifyCredentialSignature(
        ethers,
        credentialHash,
        signature,
        institutionAddress
    );
}