// frontend/js/hash.js
// Shared salted-hashing module (Member A, task 4.4).
// Implements docs/credential-format.md sections 3-5.
// Used by BOTH the institution page (issue) and the verifier page (verify),
// so the same data always gives the same hash.

import { keccak256, toUtf8Bytes } from "./ethers.js";

// Fixed field order (credential-format.md section 4) - never change it.
export const FIELD_ORDER = [
  "studentName",
  "studentID",
  "degree",
  "program",
  "graduationDate",
  "gpa",
];

// Trim + Unicode NFC, keep case and inner spaces (section 3).
function cleanText(value, field) {
  if (value === undefined || value === null) {
    throw new Error(`Missing field: ${field}`);
  }
  const text = String(value).trim().normalize("NFC");
  if (text === "") {
    throw new Error(`Empty field: ${field}`);
  }
  return text;
}

// YYYY-MM-DD and a real calendar date (rejects 2026-02-30).
function cleanDate(value) {
  const text = cleanText(value, "graduationDate");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) {
    throw new Error("graduationDate must be YYYY-MM-DD");
  }
  const d = new Date(text + "T00:00:00Z");
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== text) {
    throw new Error("graduationDate is not a real date");
  }
  return text;
}

// 0.00-4.00, always exactly two decimals: "3.7" -> "3.70".
function cleanGpa(value) {
  const text = cleanText(value, "gpa");
  if (!/^\d+(\.\d+)?$/.test(text)) {
    throw new Error("gpa must be a number like 3.75");
  }
  const num = Number(text);
  if (num < 0 || num > 4) {
    throw new Error("gpa must be between 0.00 and 4.00");
  }
  const fixed = num.toFixed(2);
  if (Number(fixed) !== num) {
    throw new Error("gpa can have at most two decimal places");
  }
  return fixed;
}

// Returns the normalized credential object (throws on invalid input).
export function normalizeCredential(data) {
  return {
    studentName: cleanText(data.studentName, "studentName"),
    studentID: cleanText(data.studentID, "studentID"),
    degree: cleanText(data.degree, "degree"),
    program: cleanText(data.program, "program"),
    graduationDate: cleanDate(data.graduationDate),
    gpa: cleanGpa(data.gpa),
  };
}

// JSON array in the fixed order, no indentation (section 4).
export function canonicalString(data) {
  const n = normalizeCredential(data);
  return JSON.stringify(FIELD_ORDER.map((f) => n[f]));
}

// keccak256(UTF-8(instCode + canonicalString)) -> "0x..." bytes32 (section 5).
export function hashCredential(data, instCode) {
  if (!/^[0-9a-f]{8}$/.test(instCode)) {
    throw new Error("instCode must be exactly 8 lowercase hex characters, no 0x");
  }
  return keccak256(toUtf8Bytes(instCode + canonicalString(data)));
}
