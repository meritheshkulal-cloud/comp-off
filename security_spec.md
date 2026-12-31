# TimeBank Security Specification

## 1. Data Invariants

1. **Strict Ownership Isolation**: Every document inside `/users/{userId}/overtimeEntries`, `/users/{userId}/leaveEntries`, and `/users/{userId}/settings` belongs solely to `userId`. No user can read, list, create, update, or delete another user's records.
2. **Verified Identity for Writes**: Every create, update, and delete operation requires `request.auth != null`, `request.auth.uid == userId`, and `request.auth.token.email_verified == true`.
3. **Immutable Ownership & Creation Timestamps**: `ownerId` and `createdAt` can never be modified after document creation. `createdAt` must equal `request.time` on creation, and `updatedAt` must equal `request.time` on creation and every update.
4. **Strict Volumetric & Type Boundaries**:
   - `durationMinutes` is an integer strictly between `1` and `1440`.
   - `date` strictly matches `^\d{4}-\d{2}-\d{2}$` (length 10).
   - `startTime` and `endTime` match `^$|^\d{2}:\d{2}$` (max 5 chars).
   - `note` is a string with max length `200`.
   - `manualAllocations` is a bounded list (max 20 items); when non-empty, element 0 must be a map containing only `overtimeId` (valid ID string) and `minutes` (int 1..1440).
   - `workdayMinutes` is an integer strictly between `60` and `1440`.
   - `allocationMode` is strictly `'auto'` or `'manual'`.
   - `matchOrder` is strictly `'fifo'` or `'lifo'`.
5. **No Shadow Fields**: `hasOnly` allowlists prevent any extra/ghost field from being stored on create or update.
6. **Path ID Hardening**: Single-document operations validate `isValidId(userId)`, `isValidId(entryId)`, and `settingId == 'preferences'`.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)

1. **Cross-User Read**: User B attempts `get` on `/users/userA/overtimeEntries/entry1`.
2. **Cross-User List**: User B attempts `list` on `/users/userA/leaveEntries`.
3. **Owner Spoofing on Create**: User A attempts `create` on `/users/userA/overtimeEntries/entry1` with `{ ownerId: "userB", ... }`.
4. **Unverified Email Write**: User A with `email_verified: false` attempts `create` on `/users/userA/overtimeEntries/entry1`.
5. **Shadow / Ghost Field Injection**: User A attempts `create` with an extra field `{ isVerified: true }` or `role: "admin"`.
6. **Duration Out of Bounds**: User A attempts `create` with `durationMinutes: 0` or `durationMinutes: 5000` or `"60"`.
7. **Forged Timestamp**: User A attempts `create` with client-spoofed `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time`.
8. **Immutable Field Mutation**: User A attempts `update` changing `ownerId` or `createdAt` on an existing entry.
9. **Malformed Date / Time Poisoning**: User A attempts `create` with `date: "not-a-date"` or `startTime: "99:99:99"`.
10. **Oversized Note Exhaustion**: User A attempts `create` with a 500-character `note` string (exceeds 200 char limit).
11. **Oversized or Malformed Manual Allocations**: User A attempts `create` on `leaveEntries` with `manualAllocations` containing 25 items or element 0 with `{ badKey: true }`.
12. **Invalid Settings Document ID / Match Order**: User A attempts `create` on `/users/userA/settings/arbitraryId` or with `matchOrder: "random"`.
