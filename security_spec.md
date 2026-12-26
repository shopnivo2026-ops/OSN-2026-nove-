# Security Specification: OSN Jemaat Shaim Portal

## 1. Data Invariants
1. All registration PII (`fullName`, `phone`, `whatsapp`, `email`, `address`, `birthDate`, `guardianName`, `guardianPhone`) lives exclusively in `/registrations/{trackingCode}` and is readable ONLY by verified delegation admins.
2. Public status lookup uses `/tracking_status/{trackingCode}` with single-document `get` only (`list` is strictly forbidden) and zero PII (only masked `displayName`, `troop`, `stage`, `status`, timestamps, and optional public `adminNote`).
3. Creating a registration MUST atomically create its matching `/tracking_status/{trackingCode}` document via `writeBatch` (`existsAfter` / `getAfter`) with `status == 'pending'`, matching `trackingCode`, `troop`, and `stage`, and server timestamps (`request.time`).
4. Only verified admins (`request.auth.token.email_verified == true` and either matching bootstrapped admin email `elhossineldrissi50@gmail.com` or existing `/admins/{uid}`) may read/list/update/delete registrations, read/delete contact messages, update delegation stats, or manage activities.
5. No client may write to `/admins/{uid}`.
6. All string fields enforce explicit `.size()` bounds and IDs enforce `isValidId()` regex guards.
7. Updates on `registrations` and `tracking_status` strictly use `affectedKeys().hasOnly(...)` and preserve immutable fields (`trackingCode`, `createdAt`).

## 2. Dirty Dozen Malicious Payloads (All MUST fail with PERMISSION_DENIED)
1. Public `list` on `/registrations` attempting to scrape all applicants' phone numbers and emails.
2. Public `get` on `/registrations/OSN-JS-2026-AB12CD` attempting to read another applicant's PII.
3. Public `list` on `/tracking_status` attempting to enumerate all tracking codes.
4. Creating `/registrations/OSN-JS-2026-FAKE01` with `status: "approved"` (state shortcutting).
5. Creating `/registrations/OSN-JS-2026-FAKE02` without creating the matching `/tracking_status/OSN-JS-2026-FAKE02` doc in the same batch (atomicity violation).
6. Creating `/registrations/OSN-JS-2026-FAKE03` with an extra shadow field `isAdmin: true`.
7. Creating `/registrations/OSN-JS-2026-FAKE04` with a forged past `createdAt` timestamp instead of `request.time`.
8. Updating `/delegation_stats/summary` as an unauthenticated user or non-admin signed-in user.
9. Spoofing admin email with `email_verified: false` to read `/registrations` or write `/delegation_stats/summary`.
10. Creating `/admins/attackerUid` to escalate privileges.
11. Injecting a 10KB string into `trackingCode`, `fullName`, or `message` (Denial of Wallet / resource poisoning).
12. Deleting or reading `/contact_messages` as a non-admin user.
