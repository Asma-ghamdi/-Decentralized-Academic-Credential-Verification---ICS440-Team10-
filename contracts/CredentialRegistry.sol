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

    // Credential verification (Member B)
    function verifyCredential(
        string calldata credentialID,
        bytes32 presentedHash
    ) external view returns (
        bool exists,
        bool isActive,
        bool hashMatches,
        bool signatureValid
    ) {
        revert("Not implemented");
    }

    // Credential metadata retrieval (Member B)
    function getCredentialDetails(
        string calldata credentialID
    ) external view returns (Credential memory) {
        revert("Not implemented");
    }

    // Institution signature verification (Member B)
    function verifyInstitutionSignature(
        bytes32 credentialHash,
        bytes memory signature
    ) public view returns (
        bool isValid,
        address recoveredSigner
    ) {
        revert("Not implemented");
    }
}