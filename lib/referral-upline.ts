import type { MlmTreeNode, User } from './types';

export interface MemberUplineEntry {
  tier: number; // 1 = direct sponsor, 2 = sponsor's sponsor, etc.
  user: User;
}

/**
 * Resolves the full ordered upline chain for a given member,
 * starting from their direct sponsor (Tier 1) up to the top-most sponsor.
 * Protects against cycles and missing user records.
 */
export function buildMemberUplineChain(
  memberId: string,
  users: User[],
  maxDepth = 20
): MemberUplineEntry[] {
  if (!memberId || maxDepth <= 0) return [];
  const userById = new Map<string, User>(users.map((u) => [u.id, u]));
  const start = userById.get(memberId);
  if (!start) return [];

  const chain: MemberUplineEntry[] = [];
  const visited = new Set<string>([memberId]);
  let current: User | undefined = start;

  while (current?.sponsorId && chain.length < maxDepth) {
    const sponsorId = current.sponsorId;
    if (visited.has(sponsorId)) break;
    const sponsor = userById.get(sponsorId);
    if (!sponsor) break;
    visited.add(sponsorId);
    chain.push({
      tier: chain.length + 1,
      user: sponsor,
    });
    current = sponsor;
  }

  return chain;
}

/**
 * Collects unique User records from a tree when an explicit full users array
 * is not provided.
 */
export function extractUsersFromTree(tree: MlmTreeNode | null): User[] {
  if (!tree) return [];
  const byId = new Map<string, User>();
  const walk = (node: MlmTreeNode) => {
    byId.set(node.user.id, node.user);
    node.children.forEach(walk);
  };
  walk(tree);
  return Array.from(byId.values());
}

/**
 * Formats an upline chain into a compact human-readable string for CSV export.
 */
export function formatUplineChainSummary(chain: MemberUplineEntry[]): string {
  if (chain.length === 0) return 'None (Root)';
  return chain
    .map((entry) => `Tier ${entry.tier}: ${entry.user.name} (${entry.user.referralCode})`)
    .join(' -> ');
}
