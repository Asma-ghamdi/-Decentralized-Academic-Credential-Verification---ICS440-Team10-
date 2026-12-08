# Academic Credential Verification — Contract Interface

## 1. System Roles

- Institution: Issues, signs, and revokes academic credentials.
- Holder: Owns and shares academic credentials.
- Verifier: Independently checks credential authenticity,
  validity, integrity, and institutional signature.

## 2. Credential Data Model

Each credential is represented by a Solidity struct.

| Field | Type | Description |
|---|---|---|
| credentialHash | bytes32 | Salted Keccak-256 hash |
| holder | address | Credential holder's wallet |
| issuer | address | Issuing institution's wallet |
| issueDate | uint256 | Issuance timestamp |
| revokeDate | uint256 | Revocation timestamp; zero if not revoked |
| status | CredentialStatus | Active or Revoked |
| signature | bytes | Institution's ECDSA signature |
| exists | bool | Indicates whether the record exists |

## 3. Credential Status

enum CredentialStatus { Active, Revoked }

The exists field distinguishes an unregistered credential
from an existing active credential.

Revocation changes the credential status without deleting
its historical record.

## 4. Credential Storage

mapping(string => Credential) private credentials;

Each credential is identified by a unique credential ID.
Duplicate credential IDs must be rejected.

## 5. Institution Parameters

- institutionAddress: address
- institutionName: string
- instCode: string

The institution address is established during deployment.
The institution name and instCode are constructor parameters.

## 6. Privacy and Data Storage

### On-chain

- Credential ID
- Salted credential hash
- Institution signature
- Issuer and holder wallet addresses
- Issuance and revocation timestamps
- Credential status

### Off-chain

- Student name
- Student ID
- Degree
- Academic program
- Graduation date
- GPA

Raw academic credential data must never be submitted
to the blockchain.

Credential IDs must not contain personal student information.

The public instCode provides group-specific hash separation
but does not prevent guessing attacks against predictable
credential data.

## 7. Smart Contract Functions

### 7.1 Constructor

constructor(string memory _institutionName, string memory _instCode)

- Registers the institution name and institution code.
- Sets the deploying wallet as the institution address.

### 7.2 Issue Credential

function issueCredential(
    string calldata credentialID,
    bytes32 credentialHash,
    address holderAddress,
    bytes calldata signature
) external;

Requirements:
- Only the registered institution may issue credentials.
- Reject empty or duplicate credential IDs.
- Reject zero hashes and zero holder addresses.
- Validate the institution's signature over the credential hash.
- Store the credential with Active status.
- Emit CredentialIssued.

### 7.3 Revoke Credential

function revokeCredential(
    string calldata credentialID
) external;

Requirements:
- Only the registered institution may revoke credentials.
- Reject unknown or already revoked credentials.
- Update status and revocation timestamp.
- Preserve the original credential record.
- Emit CredentialRevoked.

### 7.4 Verify Credential

function verifyCredential(
    string calldata credentialID,
    bytes32 presentedHash
) external view returns (
    bool exists,
    bool isActive,
    bool hashMatches,
    bool signatureValid
);

Requirements:
- Accessible to any caller.
- Return false for all checks when the ID is unknown.
- Evaluate status, integrity, and signature independently.
- A credential is valid only when all four checks pass.
- Do not modify blockchain state.

### 7.5 Get Credential Details

function getCredentialDetails(
    string calldata credentialID
) external view returns (Credential memory);

Requirements:
- Accessible to any caller.
- Return stored metadata, hash, signature, and status.
- Reject unknown credential IDs with a clear error.
- Preserve access to revoked credential records.

### 7.6 Verify Institution Signature

function verifyInstitutionSignature(
    bytes32 credentialHash,
    bytes memory signature
) public view returns (
    bool isValid,
    address recoveredSigner
);

Requirements:
- Recover the signer using ECDSA.
- Follow the EIP-191 personal_sign message format.
- Compare the recovered signer with institutionAddress.
- Handle malformed signatures safely.
- Return the recovered address for independent verification.

## 8. Contract Events

event CredentialIssued(
    string indexed credentialID,
    address indexed issuer,
    address indexed holder,
    bytes32 credentialHash,
    uint256 issueDate
);

event CredentialRevoked(
    string indexed credentialID,
    address indexed issuer,
    uint256 revokeDate
);

Events support historical tracking through blockchain logs.
Verification is a read-only operation and does not emit events.

## 9. Access Control

| Operation | Institution | Holder | Verifier |
|---|---|---|---|
| Issue credential | Allowed | Denied | Denied |
| Revoke credential | Allowed | Denied | Denied |
| Verify credential | Allowed | Allowed | Allowed |
| Get credential details | Allowed | Allowed | Allowed |
| Verify signature | Allowed | Allowed | Allowed |
| Request verification (pay fee) | Allowed | Allowed | Allowed |
| Withdraw fees / set fee | Allowed | Denied | Denied |

Institution-only operations must enforce authorization
at the smart contract level, not only in the frontend.

## 10. Verification Decision

A credential is considered valid if:

isValid = exists && isActive && hashMatches && signatureValid

Each check must be displayed separately in the verifier
interface to distinguish unknown, revoked, tampered,
and incorrectly signed credentials.

## 11. Verification Fee (Bonus)

A verifier may pay a small fee to request a verification. The payment is
recorded on-chain as an event. verifyCredential() itself remains free and
read-only.

uint256 public verificationFee;   // initial value 0.0001 ether

function requestVerification(
    string calldata credentialID
) external payable;

Requirements:
- Accessible to any caller.
- Reject unknown credential IDs.
- Require msg.value to equal verificationFee exactly.
- Emit VerificationRequested.

function withdrawFees() external;

Requirements:
- Only the registered institution may withdraw.
- Reject when the contract holds no fees.
- Transfer the full contract balance to institutionAddress.
- Emit FeesWithdrawn.

function setVerificationFee(uint256 newFee) external;

Requirements:
- Only the registered institution may change the fee.
- Emit VerificationFeeChanged.

event VerificationRequested(
    string indexed credentialID,
    address indexed verifier,
    uint256 amount,
    uint256 requestDate
);

event VerificationFeeChanged(uint256 oldFee, uint256 newFee);

event FeesWithdrawn(address indexed to, uint256 amount);
