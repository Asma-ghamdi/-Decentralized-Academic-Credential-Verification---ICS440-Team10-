# Canonical Credential Data Format

## 1. Purpose

This specification defines a deterministic credential
encoding and hashing format shared by the institution,
holder, and verifier interfaces.

Identical credential data must produce identical hashes
across all system components.

## 2. Credential Fields

| Field | Type | Example |
|---|---|---|
| studentName | string | Sara Ahmed |
| studentID | string | DEMO-001 |
| degree | string | Bachelor of Science |
| program | string | Computer Engineering |
| graduationDate | string | 2026-06-15 |
| gpa | string | 3.75 |

All sample credentials must use fictional student data.

## 3. Normalization Rules

- All six fields are required.
- Remove leading and trailing whitespace.
- Normalize text using Unicode NFC.
- Preserve letter case and internal whitespace.
- Student IDs must remain strings.
- Graduation dates must be valid dates in YYYY-MM-DD format.
- GPA must be a valid value from 0.00 to 4.00.
- Represent GPA using exactly two decimal places.
- Reject invalid or missing fields before hashing.

## 4. Canonical Serialization

Serialize the normalized fields as a JSON array in
the following fixed order:

1. studentName
2. studentID
3. degree
4. program
5. graduationDate
6. gpa

Use JavaScript JSON.stringify without indentation.

Example canonical string:

["Sara Ahmed","DEMO-001","Bachelor of Science","Computer Engineering","2026-06-15","3.75"]

The fixed field order and JSON serialization prevent
ambiguity caused by delimiters within field values.

## 5. Salted Hash Generation

The institution code (instCode) consists of exactly
eight lowercase hexadecimal characters without 0x.

Prepend instCode directly to the canonical string
without adding a separator.

Hash input:

instCode + canonicalString

Hash algorithm:

Keccak-256 over the UTF-8 encoded hash input.

Using ethers.js v6:

const hash = ethers.keccak256(
    ethers.toUtf8Bytes(instCode + canonicalString)
);

The resulting hash is represented as bytes32.

Both issuance and verification must use the same
shared hashing module.

## 6. Digital Signature Format

The institution signs the 32 raw bytes of the
credential hash using the EIP-191 message format.

Signing with ethers.js v6:

const signature = await signer.signMessage(
    ethers.getBytes(credentialHash)
);

Signer recovery:

const recoveredSigner = ethers.verifyMessage(
    ethers.getBytes(credentialHash),
    signature
);

The recovered signer must match the registered
institution address.

The hexadecimal hash must not be signed as a text string.

On-chain signature recovery must use the equivalent
EIP-191 prefix for a 32-byte message.

## 7. Credential Sharing

The holder receives the original credential data
and its credential ID through an off-chain mechanism.

The verifier uses the credential ID to retrieve the
blockchain record and recomputes the hash from the
presented credential data.

Raw credential data must never be stored on-chain.

## 8. Security Limitations

The public instCode provides group-specific hash
separation but does not guarantee confidentiality
against guessing attacks.

The signature authenticates the credential hash.
It does not independently bind the credential ID,
holder address, or deployment address.

These limitations must be discussed in the security
analysis.

## 9. Implementation Consistency

- Issuance and verification must use the same canonical
  serialization and salted hashing implementation.
- Digital signing and signer recovery must follow the
  same EIP-191 message format.
- On-chain and off-chain signature verification must
  produce consistent results.
- The verifier interface must display existence, status,
  hash matching, and signature validity independently.