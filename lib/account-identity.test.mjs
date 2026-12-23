import assert from "node:assert/strict"
import test from "node:test"
import {
  normalizeAccountEmail,
  normalizeAccountIdentifier,
  normalizeAccountPhone,
} from "./account-identity.ts"

test("normalizes email casing and rejects malformed email addresses", () => {
  assert.equal(normalizeAccountEmail(" Staff@Example.com "), "staff@example.com")
  assert.equal(normalizeAccountEmail("not-an-email"), null)
})

test("normalizes Nigerian local and international phone formats consistently", () => {
  assert.equal(normalizeAccountPhone("0806 123 4567"), "+2348061234567")
  assert.equal(normalizeAccountPhone("+234 806-123-4567"), "+2348061234567")
  assert.equal(normalizeAccountPhone("234 0806 123 4567"), "+2348061234567")
  assert.equal(normalizeAccountPhone("123"), null)
})

test("selects email or phone lookup from a login identifier", () => {
  assert.deepEqual(normalizeAccountIdentifier("Staff@Example.com"), { email: "staff@example.com" })
  assert.deepEqual(normalizeAccountIdentifier("0806 123 4567"), { phone: "+2348061234567" })
  assert.equal(normalizeAccountIdentifier(""), null)
})
