/**
 * EIP-191 credential hash signing and verification.
 * Credential hashes are signed as 32 raw bytes,
 * not as hexadecimal text strings.
 */

function validateHash(ethers, credentialHash) {
    if (!ethers.isHexString(credentialHash, 32)) {
        throw new Error("Invalid credential hash: expected bytes32");
    }
}

export async function signHash(ethers, signer, credentialHash) {
    validateHash(ethers, credentialHash);

    return await signer.signMessage(
        ethers.getBytes(credentialHash)
    );
}

export function recoverSigner(ethers, credentialHash, signature) {
    validateHash(ethers, credentialHash);

    return ethers.verifyMessage(
        ethers.getBytes(credentialHash),
        signature
    );
}

export function verifySignature(
    ethers,
    credentialHash,
    signature,
    institutionAddress
) {
    try {
        const expectedSigner = ethers.getAddress(institutionAddress);

        const recoveredSigner = ethers.getAddress(
            recoverSigner(ethers, credentialHash, signature)
        );

        return {
            isValid: recoveredSigner === expectedSigner,
            recoveredSigner
        };
    } catch {
        return {
            isValid: false,
            recoveredSigner: null
        };
    }
}