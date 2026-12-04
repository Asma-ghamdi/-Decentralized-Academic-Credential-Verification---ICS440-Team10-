const { keccak256, toUtf8Bytes } = require("ethers");

const ids = ["202357410", "202371470"].sort(); // both KFUPM IDs
const joined = ids.join("");                   // no separator
const hash = keccak256(toUtf8Bytes(joined));
const instCode = hash.slice(2, 10);            // first 8 hex chars, no 0x

console.log("Sorted string:", joined);
console.log("keccak256:   ", hash);
console.log("instCode:    ", instCode);
console.log("Name:         KFUPM-" + instCode);