// frontend/js/config.js
// Deployment settings shared by every page. Update CONTRACT_ADDRESS after each deploy.

// Paste the address Remix shows under "Deployed Contracts" after deploying to Sepolia.
export const CONTRACT_ADDRESS = "0xeb07534b89b83b9f24cfc76a52dfb0418bcd1edd";

// Block number of the deployment (Etherscan -> contract page -> "Contract Creation" tx -> Block).
// Event searches start here instead of block 0, which is faster and avoids RPC limits.
export const DEPLOY_BLOCK = 12300434;

// Group 10 parameters (docs/params.md)
export const INST_CODE = "0039bb74";
export const INSTITUTION_NAME = "KFUPM-0039bb74";

// Sepolia test network
export const CHAIN_ID = 11155111n;
export const CHAIN_ID_HEX = "0xaa36a7";
export const CHAIN_NAME = "Sepolia";
export const EXPLORER = "https://sepolia.etherscan.io";

// Used only to READ the contract when the visitor has no MetaMask (e.g. a verifier).
export const PUBLIC_RPC = "https://ethereum-sepolia-rpc.publicnode.com";
