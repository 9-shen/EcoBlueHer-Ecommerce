import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildMemberUplineChain,
  formatUplineChainSummary,
} from './referral-upline';
import type { User } from './types';

function makeUser(id: string, name: string, sponsorId: string | null, referralCode: string): User {
  return {
    id,
    name,
    email: `${id}@example.com`,
    password: 'x',
    phone: '',
    role: 'customer',
    status: 'active',
    referralCode,
    sponsorId,
    affiliateStatus: 'none',
    walletBalance: 0,
    createdAt: '2026-01-01T00:00:00Z',
    addresses: [],
  };
}

const USERS: User[] = [
  makeUser('u-root', 'Karim El Fassi', null, 'ATLAS-HQ'),
  makeUser('u-t1', 'Nadia Benali', 'u-root', 'AFF-NADIA'),
  makeUser('u-t2', 'Salma Idrissi', 'u-t1', 'REF-SALMA'),
  makeUser('u-t3', 'Meriem Alaoui', 'u-t2', 'REF-MERIEM'),
  makeUser('u-t4', 'Driss Mansouri', 'u-t3', 'REF-DRISS'),
];

test('buildMemberUplineChain returns ordered upline from direct sponsor up to root', () => {
  const chain = buildMemberUplineChain('u-t4', USERS);
  assert.equal(chain.length, 4);
  assert.deepEqual(
    chain.map((e) => [e.tier, e.user.id]),
    [
      [1, 'u-t3'],
      [2, 'u-t2'],
      [3, 'u-t1'],
      [4, 'u-root'],
    ]
  );
});

test('buildMemberUplineChain returns empty array for root member or unknown member', () => {
  assert.deepEqual(buildMemberUplineChain('u-root', USERS), []);
  assert.deepEqual(buildMemberUplineChain('missing', USERS), []);
});

test('buildMemberUplineChain prevents infinite loops on cyclic sponsor graphs', () => {
  const cyclic: User[] = [
    makeUser('a', 'Alice', 'b', 'REF-A'),
    makeUser('b', 'Bob', 'a', 'REF-B'),
  ];
  const chain = buildMemberUplineChain('a', cyclic);
  assert.equal(chain.length, 1);
  assert.equal(chain[0].user.id, 'b');
});

test('formatUplineChainSummary formats empty and multi-tier upline chains cleanly', () => {
  assert.equal(formatUplineChainSummary([]), 'None (Root)');
  const chain = buildMemberUplineChain('u-t2', USERS);
  assert.equal(
    formatUplineChainSummary(chain),
    'Tier 1: Nadia Benali (AFF-NADIA) -> Tier 2: Karim El Fassi (ATLAS-HQ)'
  );
});
