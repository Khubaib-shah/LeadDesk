/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Phase 0 Security Test Specification for LeadDesk Firestore Rules.
 * Run against Firebase Emulator Suite when @firebase/rules-unit-testing is available.
 */

export interface SecurityTestCase {
  id: number;
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  auth: { uid: string; email_verified: boolean } | null;
  payload?: Record<string, unknown>;
  expected: 'PERMISSION_DENIED' | 'ALLOW';
}

export const DIRTY_DOZEN_SECURITY_TESTS: SecurityTestCase[] = [
  {
    id: 1,
    name: 'Unauthenticated lead read denied',
    operation: 'get',
    path: '/users/userA/leads/lead-1',
    auth: null,
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Unverified email user write denied',
    operation: 'create',
    path: '/users/userA/leads/lead-1',
    auth: { uid: 'userA', email_verified: false },
    payload: { id: 'lead-1', ownerId: 'userA', fullName: 'Test' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Cross-user client PII read denied',
    operation: 'get',
    path: '/users/userA/clients/client-1',
    auth: { uid: 'userB', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Identity spoofing ownerId mismatch denied',
    operation: 'create',
    path: '/users/userA/leads/lead-1',
    auth: { uid: 'userA', email_verified: true },
    payload: { id: 'lead-1', ownerId: 'userB', fullName: 'Spoofed' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Shadow ghost field isAdmin injection denied',
    operation: 'create',
    path: '/users/userA/leads/lead-1',
    auth: { uid: 'userA', email_verified: true },
    payload: { id: 'lead-1', ownerId: 'userA', isAdmin: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Invalid path document ID rejected',
    operation: 'create',
    path: '/users/userA/leads/bad$id!@#',
    auth: { uid: 'userA', email_verified: true },
    payload: { id: 'bad$id!@#', ownerId: 'userA' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Oversized summary string rejected (> 4000 chars)',
    operation: 'create',
    path: '/users/userA/leads/lead-1',
    auth: { uid: 'userA', email_verified: true },
    payload: { id: 'lead-1', ownerId: 'userA', summary: 'x'.repeat(4001) },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Unbounded tags array rejected (> 15 elements)',
    operation: 'create',
    path: '/users/userA/leads/lead-1',
    auth: { uid: 'userA', email_verified: true },
    payload: {
      id: 'lead-1',
      ownerId: 'userA',
      tags: Array.from({ length: 20 }, (_, i) => `tag-${i}`),
    },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Client-forged createdAt timestamp rejected',
    operation: 'create',
    path: '/users/userA/leads/lead-1',
    auth: { uid: 'userA', email_verified: true },
    payload: { id: 'lead-1', ownerId: 'userA', createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Immutable ownerId mutation on update rejected',
    operation: 'update',
    path: '/users/userA/clients/client-1',
    auth: { uid: 'userA', email_verified: true },
    payload: { ownerId: 'userB' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Value poisoning invalid stage / negative amount rejected',
    operation: 'update',
    path: '/users/userA/leads/lead-1',
    auth: { uid: 'userA', email_verified: true },
    payload: { stage: 'InvalidStage', estimatedValue: -999 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Immutable notification audit log deletion rejected',
    operation: 'delete',
    path: '/users/userA/notification_logs/log-1',
    auth: { uid: 'userA', email_verified: true },
    expected: 'PERMISSION_DENIED',
  },
];
