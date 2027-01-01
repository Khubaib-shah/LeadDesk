# LeadDesk Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Default-Deny Catch-All**: Every path not explicitly matched is denied for all reads and writes.
2. **Verified Owner Isolation (PII Protection)**: All leads, software clients, settings, push subscriptions, and notification logs contain sensitive PII (names, phone numbers, emails, payment amounts). Access is strictly limited to the authenticated owner whose `request.auth.uid == userId` AND `request.auth.token.email_verified == true`.
3. **Master Gate (Parent Existence)**: Subcollection single-document reads/writes under `/users/{userId}/...` verify the parent `/users/{userId}` document exists.
4. **Immutable Ownership & Timestamps**: `ownerId`, `id`, and `createdAt` can never be mutated after creation. `createdAt` on create and `updatedAt` on create/update must strictly equal `request.time`.
5. **Bounded Types & Strict Keys**: Every document enforces `hasAll` + `hasOnly` on create, `affectedKeys().hasOnly(...)` on update, explicit `.size()` caps on every string and list, and `isValidId()` on single-document path IDs.
6. **Immutable Audit Logs**: Documents in `/users/{userId}/notification_logs/{logId}` can only be read or created by their verified owner; updates and deletes are unconditionally denied.

## 2. The "Dirty Dozen" Adversarial Payloads (All MUST Return PERMISSION_DENIED)
1. **Unauthenticated Lead Read**: `GET /users/userA/leads/lead-1` with `auth = null`.
2. **Unverified Email Spoofing**: `CREATE /users/userA/leads/lead-1` with `auth.uid = "userA"` and `email_verified = false`.
3. **Cross-User PII Leak**: `GET /users/userA/clients/client-1` with `auth.uid = "userB"` (`email_verified = true`).
4. **Identity Spoofing on Create**: `CREATE /users/userA/leads/lead-1` with `ownerId: "userB"`.
5. **Shadow / Ghost Field Injection**: `CREATE /users/userA/leads/lead-1` including undeclared field `isAdmin: true`.
6. **ID Poisoning**: `CREATE /users/userA/leads/../../etc/passwd` (fails `isValidId`).
7. **Denial-of-Wallet Oversized String**: `CREATE /users/userA/leads/lead-1` with `summary` length > 4000 chars.
8. **Unbounded Array Flood**: `CREATE /users/userA/leads/lead-1` with `tags.length = 25` (> 15).
9. **Client-Forged Timestamp**: `CREATE /users/userA/leads/lead-1` with `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time`.
10. **Immutable Owner Mutation on Update**: `UPDATE /users/userA/clients/client-1` attempting to modify `ownerId` or `createdAt`.
11. **Value Poisoning on Update**: `UPDATE /users/userA/leads/lead-1` setting `stage: "HackedStage"` or `estimatedValue: -500`.
12. **Audit Log Tampering**: `UPDATE` or `DELETE /users/userA/notification_logs/log-1` by the owner.
