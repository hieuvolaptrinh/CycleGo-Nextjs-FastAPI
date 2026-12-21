import assert from "node:assert/strict";
import test from "node:test";
import { profilePhonePattern, validateProfile } from "./profile-validation.ts";

const htmlPhone = new RegExp(`^(?:${profilePhonePattern})$`, "v");

test("profile accepts trimmed names and the API phone formats", () => {
  for (const phone of ["12345678", "123456789012345", "0901234567", "+84 (90) 123-45.67", "  0901234567  "]) {
    assert.deepEqual(validateProfile({ name: "  Nguyễn An  ", phone }), {});
    assert.equal(htmlPhone.test(phone.trim()), true, phone);
  }
});

test("profile rejects invalid phones consistently with the HTML pattern", () => {
  for (const phone of ["", "       ", "1234567", "1234567890123456", "........", "12......", "090abc1234", "09+01234567", "++0901234567", "٠١٢٣٤٥٦٧٨٩", "090\t1234567", "0" + ".".repeat(25) + "1234567"]) {
    assert.ok(validateProfile({ name: "Nguyen An", phone }).phone, phone);
    assert.equal(htmlPhone.test(phone.trim()), false, phone);
  }
});

test("profile requires a name of at most 100 Unicode characters", () => {
  for (const name of ["", "  ", "A".repeat(101)]) {
    assert.ok(validateProfile({ name, phone: "0901234567" }).name);
  }
  assert.deepEqual(validateProfile({ name: "A".repeat(100), phone: "0901234567" }), {});
});
