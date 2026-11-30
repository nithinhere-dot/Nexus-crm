import {
  hashPassword,
  verifyPassword,
} from "./src/services/password.service.js";

const originalPassword = "myPassword123";

// Generate password hash
const hashedPassword = await hashPassword(originalPassword);

console.log("Original password:", originalPassword);
console.log("Hashed password:", hashedPassword);

// Verify correct password
const isValid = await verifyPassword(
  hashedPassword,
  originalPassword
);

console.log("Correct password:", isValid);

// Verify incorrect password
const isInvalid = await verifyPassword(
  hashedPassword,
  "wrongPassword"
);

console.log("Incorrect password:", isInvalid);