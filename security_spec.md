# HIFZ – حِفْظ Security Specification (Payload-First TDD)

## 1. Data Invariants
- No user can read, list, create, update, or delete another user's `users`, `user_settings`, `memorization_progress`, `revision_records`, `recitation_sessions`, `quiz_attempts`, `achievements`, `family_accounts`, or `notifications`.
- Quran text is **NOT** stored as an editable Firestore collection; `content_sources` is strictly immutable (`create/update/delete: if false`) for all clients including admins.
- Passwords are never stored in Firestore.
- Audio recordings are never uploaded to Firestore (stored locally in IndexedDB only).
- Users cannot self-assign `admin` privileges or alter immutable ownership/timestamp fields.
- Admin role requires `request.auth.token.email == 'amirsaleh3174520@gmail.com' && request.auth.token.email_verified == true`.
- Standard user writes require `request.auth != null && request.auth.token.email_verified == true`.

## 2. Dirty Dozen Attack Payloads (All Must Return `PERMISSION_DENIED`)
1. **Cross-user profile read**: User A calls `get('/users/userB')`.
2. **Shadow field escalation on profile create**: User A creates `/users/userA` with extra field `isAdmin: true`.
3. **Self-assigned role escalation**: User A creates `/users/userA` with `role: 'admin'`.
4. **Blanket list scraping**: User A runs `list('/memorization_progress')` without `where('ownerId', '==', userA)`.
5. **OwnerId spoofing on create**: User A creates `/memorization_progress/p1` with `ownerId: 'userB'`.
6. **Immutable field tampering on update**: User A updates `/memorization_progress/p1` changing `ownerId` or `createdAt`.
7. **Unverified admin email spoof**: Attacker with `email: 'amirsaleh3174520@gmail.com'` and `email_verified: false` attempts admin write to `/tajweed_lessons/l1`.
8. **Admin attempt to alter Quran source lock**: Admin attempts `update('/content_sources/tanzil')` or `delete('/content_sources/tanzil')`.
9. **ID poisoning**: User A writes `/memorization_progress/${'x'.repeat(200)}`.
10. **Oversized string / Denial of Wallet**: User A writes `/recitation_sessions/s1` with `recognizedTextPreview` > 2000 chars.
11. **Value poisoning on update**: User A updates `/memorization_progress/p1` setting `masteryLevel: 'invalid'`.
12. **Client-forged timestamp**: User A creates `/revision_records/r1` with `createdAt: new Date(0)` instead of `serverTimestamp()`.
