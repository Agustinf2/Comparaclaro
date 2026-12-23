# Security Specification — ComparaClaro Firestore Rules

## 1. Data Invariants
1. **Default-Deny Baseline:** Every unspecified Firestore path denies all reads and writes.
2. **Public Catalog vs. Admin-Only Mutations:** Public comparator visitors (unauthenticated or standard users) may only read documents in `rate_history`, `provider_configs`, `yield_configs`, and `tax_configs` where `resource.data.isPublic == true`. All creates, updates, and deletes require verified admin identity (`email_verified == true` AND either bootstrapped owner email `agusfau@gmail.com` or membership in `/admins/{uid}`).
3. **No Self-Assigned Admin Roles:** Standard signed-in users can NEVER write to `/admins/{uid}` to escalate privileges, nor read other admins' records.
4. **Strict Schema & Bounds (Anti-Update-Gap):** Every write validates exact required/allowed keys (`hasAll` + `hasOnly`), field types, numeric ranges (non-negative fees, realistic tax/yield percentages), string lengths matching `firebase-blueprint.json`, HTTPS-only `affiliateUrl` regex (`^https://.*$`), and strict server timestamps (`request.time`).
5. **Immutability:** `createdAt` and entity IDs (`date`, `providerId`, `yieldId`, `country`) cannot be altered after creation.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Unauthenticated Write to `provider_configs`:** Anonymous caller attempts `setDoc('/provider_configs/dolarapp', { ... })`.
2. **Unverified Email Spoof:** Authenticated caller with `email: 'agusfau@gmail.com'` and `email_verified: false` attempts write to `tax_configs/AR`.
3. **Non-Admin Self-Promotion:** Regular authenticated user attempts `setDoc('/admins/' + uid, { uid, role: 'admin', ... })`.
4. **Shadow Field Injection:** Admin attempts to create `provider_configs/belo` with extra ghost key `isSuperVerified: true`.
5. **JavaScript URL XSS Injection:** Admin attempts to set `affiliateUrl: 'javascript:alert(1)'` in `provider_configs/belo`.
6. **Oversized String / Resource Poisoning:** Admin attempts to write a 500-char `displayName` or 200-char document ID (`{providerId}`).
7. **Out-of-Bounds Financial Number:** Admin attempts to set `tnaPct: -50` or `percepcionGananciasPct: 500` or `fixedFeeUsd: -10`.
8. **Spoofed Client Timestamp:** Admin passes a backdated `createdAt` or `updatedAt` instead of `request.time`.
9. **Immutable Field Tampering:** Admin attempts to change `createdAt` or `providerId` during an update of `provider_configs/belo`.
10. **Identity Spoofing on `updatedBy`:** Admin writes `updatedBy: 'someone-else-uid'` instead of `request.auth.uid`.
11. **Unscoped List / Private Record Scrape:** Unauthenticated user queries `provider_configs` without `where('isPublic', '==', true)` when non-public drafts exist, or lists `/admins`.
12. **Invalid Date Format in `rate_history`:** Admin attempts to create `/rate_history/not-a-date` with `date: '17/12/2026'`.
