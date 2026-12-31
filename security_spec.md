# BusinessHub Global — Firestore Security Specification

## 1. Data Invariants
1. **Strict Identity**: A user profile `/users/{userId}` can only be created with `uid == request.auth.uid`, `role == 'customer'`, and `isActive == true`. Users cannot self-assign `admin`, `staff`, or `provider` roles.
2. **Admin Authority**: Privileged access requires either existence in `/admins/{request.auth.uid}` OR the verified bootstrap admin email (`obomobwane@gmail.com` with `request.auth.token.email_verified == true`).
3. **Order Ownership & Status Lock**: An order `/orders/{orderId}` cannot be created without authentication (`email_verified == true` for writes), `ownerId == request.auth.uid`, and initial `status == 'pending_review'`. Customers cannot self-approve, mark completed, or read other customers' orders.
4. **Payment Integrity**: Customers may only create `/payments/{paymentId}` with `status == 'pending_verification'`. Only admins may mark payments `verified` or `rejected`.
5. **Quote & Project Isolation**: Invoices, quotes, projects, projectMilestones, customerMessages, notifications, supportTickets, and documents are readable only by their owning customer (`ownerId` / `recipientId == request.auth.uid`) or verified admins/staff.
6. **Relational Sync**: Creating `/projectMilestones/{milestoneId}` requires an existing parent `/projects/{projectId}` matching `ownerId`.
7. **Temporal & Key Integrity**: Every create/update validates strict key allowlists (`hasAll`/`hasOnly` on create, `affectedKeys().hasOnly(...)` on update), server timestamps (`request.time`), `isValidId()` on single-document operations, and bounded string/list lengths.
8. **Zero Blanket Reads**: Every `allow list` rule evaluates `resource.data` against `request.auth.uid` or verified admin status, or restricts public catalog collections to `isPublished == true`.

## 2. The "Dirty Dozen" Attack Payloads
1. **Privilege Escalation on Register**: `POST /users/u1` with `{ role: "admin", ... }` -> DENIED
2. **Unverified Admin Email Spoof**: `GET /orders/o1` with `token: { email: "obomobwane@gmail.com", email_verified: false }` -> DENIED
3. **Shadow Field Injection on Order Create**: `POST /orders/o1` with extra field `{ isPaid: true }` -> DENIED
4. **ID Poisoning**: `POST /orders/${"a".repeat(200)}` -> DENIED
5. **Cross-Customer Order Read**: `GET /orders/otherUserOrder` as `user1` -> DENIED
6. **Blanket List Scraping**: `LIST /orders` without `where('ownerId', '==', uid)` -> DENIED
7. **Client Timestamp Forgery**: `POST /orders/o1` with `createdAt: "2020-01-01T00:00:00Z"` -> DENIED
8. **Self-Verified Payment**: `POST /payments/p1` with `{ status: "verified", amountUsd: 500 }` -> DENIED
9. **Terminal State Tampering**: `UPDATE /orders/completedOrder` by customer changing `status: "pending_review"` -> DENIED
10. **Orphaned Milestone**: `POST /projectMilestones/m1` referencing nonexistent `projectId: "missing"` -> DENIED
11. **Oversized Payload / Resource Poisoning**: `POST /supportTickets/t1` with `description` of 10,000 chars -> DENIED
12. **PII Leak on Profile Read**: `GET /users/victimUid` as unrelated signed-in customer -> DENIED
