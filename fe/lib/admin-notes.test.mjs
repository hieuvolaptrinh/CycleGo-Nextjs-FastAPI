import assert from "node:assert/strict";
import test from "node:test";
import { adminNoteStorageKey, parseAdminNotes } from "./admin-notes.ts";

test("adminNoteStorageKey namespaces entity and ID", () => {
  assert.equal(adminNoteStorageKey("order", "CG-1001"), "cyclego-admin-notes:v1:order:CG-1001");
  assert.equal(adminNoteStorageKey("customer", 42), "cyclego-admin-notes:v1:customer:42");
  assert.equal(adminNoteStorageKey("inventory", "SKU-1"), "cyclego-admin-notes:v1:inventory:SKU-1");
});

test("parseAdminNotes ignores malformed JSON and filters invalid entries", () => {
  assert.deepEqual(parseAdminNotes(null), []);
  assert.deepEqual(parseAdminNotes("not-json"), []);
  assert.deepEqual(
    parseAdminNotes(
      JSON.stringify([
        { id: "n1", text: "Khách yêu cầu giao sáng", createdAt: "2026-12-30T10:00:00Z" },
        { id: 123, text: "invalid" },
      ]),
    ),
    [{ id: "n1", text: "Khách yêu cầu giao sáng", createdAt: "2026-12-30T10:00:00Z" }],
  );
});
