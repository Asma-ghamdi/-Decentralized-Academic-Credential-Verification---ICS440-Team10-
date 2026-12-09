// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

contract CredentialRegistry {

    // Institution configuration
    address public immutable institutionAddress;
    string public institutionName;
    string public instCode;

    // Credential data model
    enum CredentialStatus {
        Active,
        Revoked
    }

    struct Credential {
        bytes32 credentialHash;
        address holder;
        address issuer;
        uint256 issueDate;
        uint256 revokeDate;
        CredentialStatus status;
        bytes signature;
        bool exists;
    }

    mapping(string => Credential) private credentials;

    // Events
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

    // Constructor
    constructor(
        string memory _institutionName,
        string memory _instCode
    ) {
        institutionAddress = msg.sender;
        institutionName = _institutionName;
        instCode = _instCode;
    }

    // Access control
    modifier onlyInstitution() {
        require(
            msg.sender == institutionAddress,
            "Unauthorized: institution only"
        );
        _;
    }

    // Credential issuance (Member A)
    function issueCredential(
        string calldata credentialID,
        bytes32 credentialHash,
        address holderAddress,
        bytes calldata signature
    ) external onlyInstitution {
        // Input checks (interface.md 7.2)
        require(bytes(credentialID).length > 0, "Empty credential ID");
        require(!credentials[credentialID].exists, "Credential ID already exists");
        require(credentialHash != bytes32(0), "Zero credential hash");
        require(holderAddress != address(0), "Zero holder address");

        // The hash must be signed by the institution's own wallet
        (bool signatureValid, ) = verifyInstitutionSignature(credentialHash, signature);
        require(signatureValid, "Invalid institution signature");

        // Store only the hash and metadata - never the raw student data
        credentials[credentialID] = Credential({
            credentialHash: credentialHash,
            holder: holderAddress,
            issuer: msg.sender,
            issueDate: block.timestamp,
            revokeDate: 0,
            status: CredentialStatus.Active,
            signature: signature,
            exists: true
        });

        emit CredentialIssued(
            credentialID,
            msg.sender,
            holderAddress,
            credentialHash,
            block.timestamp
        );
    }

    // Credential revocation (Member A)
    function revokeCredential(
        string calldata credentialID
    ) external onlyInstitution {
        // storage pointer: we edit the existing record in place
        Credential storage credential = credentials[credentialID];

        require(credential.exists, "Unknown credential ID");
        require(
            credential.status == CredentialStatus.Active,
            "Credential already revoked"
        );

        // Mark as revoked but keep the full historical record
        credential.status = CredentialStatus.Revoked;
        credential.revokeDate = block.timestamp;

        emit CredentialRevoked(credentialID, msg.sender, block.timestamp);
    }

    // Credential verification
    function verifyCredential(
        string calldata credentialID,
        bytes32 presentedHash
    ) external view returns (
        bool exists,
        bool isActive,
        bool hashMatches,
        bool signatureValid
    ) {
        Credential storage credential = credentials[credentialID];

        if (!credential.exists) {
            return (false, false, false, false);
        }

        exists = true;
        isActive = credential.status == CredentialStatus.Active;
        hashMatches = presentedHash == credential.credentialHash;

        (signatureValid, ) = verifyInstitutionSignature(
            credential.credentialHash,
            credential.signature
        );

        return (exists, isActive, hashMatches, signatureValid);
    }

    // Credential metadata retrieval
    function getCredentialDetails(
        string calldata credentialID
    ) external view returns (Credential memory) {
        require(
            credentials[credentialID].exists,
            "Unknown credential ID"
        );

        return credentials[credentialID];
    }

    // Institution signature verification
    function verifyInstitutionSignature(
        bytes32 credentialHash,
        bytes memory signature
    ) public view returns (
        bool isValid,
        address recoveredSigner
    ) {
        if (signature.length != 65) {
            return (false, address(0));
        }

        bytes32 r;
        bytes32 s;
        uint8 v;

        assembly {
            r := mload(add(signature, 32))
            s := mload(add(signature, 64))
            v := byte(0, mload(add(signature, 96)))
        }

        if (v != 27 && v != 28) {
            return (false, address(0));
        }

        // Reject non-canonical high-s signatures.
        if (
            uint256(s) >
            0x7FFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF5D576E7357A4501DDFE92F46681B20A0
        ) {
            return (false, address(0));
        }

        bytes32 messageHash = keccak256(
            abi.encodePacked(
                "\x19Ethereum Signed Message:\n32",
                credentialHash
            )
        );

        recoveredSigner = ecrecover(messageHash, v, r, s);

        isValid = recoveredSigner != address(0)
            && recoveredSigner == institutionAddress;

        return (isValid, recoveredSigner);
    }

    // ========================================================================
    // Verification fee (Member A, bonus 7.1)
    // A verifier pays a small fee to request a verification. The payment is
    // recorded on-chain as an event (a receipt), and the institution can
    // withdraw the collected fees. verifyCredential() itself stays free.
    // ========================================================================

    uint256 public verificationFee = 0.0001 ether;

    event VerificationRequested(
        string indexed credentialID,
        address indexed verifier,
        uint256 amount,
        uint256 requestDate
    );

    event VerificationFeeChanged(uint256 oldFee, uint256 newFee);

    event FeesWithdrawn(address indexed to, uint256 amount);

    // Verifier pays exactly the current fee for an existing credential.
    function requestVerification(
        string calldata credentialID
    ) external payable {
        require(credentials[credentialID].exists, "Unknown credential ID");
        require(msg.value == verificationFee, "Incorrect verification fee");

        emit VerificationRequested(credentialID, msg.sender, msg.value, block.timestamp);
    }

    // Institution moves all collected fees to its own wallet.
    function withdrawFees() external onlyInstitution {
        uint256 amount = address(this).balance;
        require(amount > 0, "No fees to withdraw");

        (bool sent, ) = payable(institutionAddress).call{value: amount}("");
        require(sent, "Withdrawal failed");

        emit FeesWithdrawn(institutionAddress, amount);
    }

    // Institution can change the fee (in wei; 0 makes verification requests free).
    function setVerificationFee(uint256 newFee) external onlyInstitution {
        emit VerificationFeeChanged(verificationFee, newFee);
        verificationFee = newFee;
    }
}
