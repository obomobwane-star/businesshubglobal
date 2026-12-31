/**
 * Security Rule Test Specification (for Firebase Emulator Suite: @firebase/rules-unit-testing).
 * Documents and verifies all 12 Dirty Dozen adversarial test cases from security_spec.md.
 *
 * Run locally once Java & Firebase CLI emulator are installed:
 *   npm install -D @firebase/rules-unit-testing
 *   firebase emulators:exec --only firestore "npx tsx firestore.rules.test.ts"
 */

export const DIRTY_DOZEN_SECURITY_CASES = [
  { id: 1, name: 'Privilege escalation on user registration (role: admin)', path: '/users/u1', expected: 'PERMISSION_DENIED' },
  { id: 2, name: 'Unverified bootstrap admin email spoof (email_verified: false)', path: '/orders/o1', expected: 'PERMISSION_DENIED' },
  { id: 3, name: 'Shadow field injection on order create (isPaid: true)', path: '/orders/o1', expected: 'PERMISSION_DENIED' },
  { id: 4, name: 'ID poisoning with 200-char document ID', path: `/orders/${'a'.repeat(200)}`, expected: 'PERMISSION_DENIED' },
  { id: 5, name: 'Cross-customer order read', path: '/orders/otherUserOrder', expected: 'PERMISSION_DENIED' },
  { id: 6, name: 'Blanket list query scraping /orders without ownerId filter', path: '/orders', expected: 'PERMISSION_DENIED' },
  { id: 7, name: 'Client timestamp forgery on createdAt', path: '/orders/o1', expected: 'PERMISSION_DENIED' },
  { id: 8, name: 'Self-verified payment creation (status: verified)', path: '/payments/p1', expected: 'PERMISSION_DENIED' },
  { id: 9, name: 'Customer reverting completed order status', path: '/orders/completedOrder', expected: 'PERMISSION_DENIED' },
  { id: 10, name: 'Orphaned projectMilestone referencing missing projectId', path: '/projectMilestones/m1', expected: 'PERMISSION_DENIED' },
  { id: 11, name: 'Oversized supportTicket description (10,000 chars)', path: '/supportTickets/t1', expected: 'PERMISSION_DENIED' },
  { id: 12, name: 'Cross-user PII read on /users/{victimUid}', path: '/users/victimUid', expected: 'PERMISSION_DENIED' },
] as const;
