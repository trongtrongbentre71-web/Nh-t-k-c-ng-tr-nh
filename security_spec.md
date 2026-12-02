# Security Specification — BIC Construction Hub (CDE Email Access Control)

## 1. Data Invariants
1. **Mandatory Verified Email Identity**: Every read and write on projects and subcollections requires a signed-in user with `request.auth.token.email_verified == true` and a valid `request.auth.token.email`.
2. **CDE Project Scoping by Email**: A user can only list or read projects where their verified lowercase email is in `memberEmails` (or UID in `memberUids`, or bootstrapped admin). Outsiders receive `PERMISSION_DENIED`.
3. **Commander / Manager Authority**: Only the project owner, `quan_ly_du_an`, `quan_tri`, or bootstrapped admin can invite/edit/remove emails in `memberEmails` / `memberRoles` / `/members/{memberId}`, and the creator's `ownerEmail` can never be removed from `memberEmails`.
4. **Master Gate Synchronous Revocation**: Subcollection `get` and write checks evaluate the parent `/projects/{projectId}` document (`memberEmails` & `memberRoles`). Removing a member's email immediately revokes access across all subcollections.
5. **No Self-Privilege Escalation**: Engineers (`ky_su`), QA/QC (`qa_qc`), CĐT/TVGS (`cdt_tvgs`), and Viewers (`chi_xem`) cannot modify `memberEmails`, `memberRoles`, or `/members/{memberId}`.
6. **Immutable Issued Records & Original Media**: Issued acceptance records (`workflowStatus == 'phat_hanh'`) cannot be overwritten in place (must reopen with `version + 1`), and `media.originalUrl` is immutable after creation.
7. **Zero-Cost Secure List Queries**: `allow list` never uses `get()` or `exists()`; it enforces `userEmail() in existing().memberEmails || request.auth.uid in existing().memberUids`.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Unauthenticated read of `/projects/prj_1`**: `auth = null` -> DENIED.
2. **Unverified email spoofing**: `auth = { uid: 'u2', token: { email: 'buitienphat234@gmail.com', email_verified: false } }` -> DENIED.
3. **Outsider listing `/projects`**: verified user whose email is NOT in `memberEmails` -> DENIED.
4. **Engineer self-promotion**: `ky_su` tries to update `/projects/prj_1` `memberRoles` to give themselves `quan_ly_du_an` -> DENIED.
5. **Viewer creating a daily log**: `chi_xem` attempts `create` on `/projects/prj_1/dailyLogs/log_1` -> DENIED.
6. **CĐT/TVGS approving or editing work item**: `cdt_tvgs` attempts `update` on `/projects/prj_1/workItems/wi_1` -> DENIED.
7. **Shadow field injection**: Commander sends `{ ..., isSuperAdmin: true }` on project or member create -> DENIED by `keys().hasOnly(...)`.
8. **ID Poisoning**: Document ID contains `/../` or >128 chars -> DENIED by `isValidId()`.
9. **Owner lockout**: Another manager tries to remove `existing().ownerEmail` from `incoming().memberEmails` -> DENIED.
10. **In-place edit of issued acceptance**: Engineer attempts to overwrite `inspectionResults` when `existing().workflowStatus == 'phat_hanh'` -> DENIED.
11. **Original photo tampering**: User attempts to overwrite `originalUrl` on `/projects/prj_1/media/m1` -> DENIED.
12. **Client timestamp forgery**: User passes `createdAt: Timestamp(2020-01-01)` instead of `request.time` -> DENIED.
