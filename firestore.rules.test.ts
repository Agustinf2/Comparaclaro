// Security rules TDD specification verifier for ComparaClaro Firestore rules.
// Validates the 12 adversarial "Dirty Dozen" payloads from security_spec.md against the
// schema and access-control invariants encoded in firestore.rules and firebase-blueprint.json.

export interface DirtyDozenCase {
  id: number;
  name: string;
  collection: string;
  operation: 'create' | 'update' | 'get' | 'list' | 'delete';
  expected: 'PERMISSION_DENIED';
  reason: string;
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Unauthenticated write to provider_configs',
    collection: 'provider_configs',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'Blocked by isSignedIn() and isAdmin() gate.',
  },
  {
    id: 2,
    name: 'Unverified email spoofing bootstrap admin',
    collection: 'tax_configs',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    reason: 'Blocked by isVerifiedUser() checking request.auth.token.email_verified == true.',
  },
  {
    id: 3,
    name: 'Regular user self-promoting in /admins/{uid}',
    collection: 'admins',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'Blocked by isAdmin() gate on /admins/{uid} create.',
  },
  {
    id: 4,
    name: 'Shadow field injection on provider_configs',
    collection: 'provider_configs',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'Blocked by data.keys().hasOnly([...]) inside isValidProviderConfig.',
  },
  {
    id: 5,
    name: 'XSS javascript: URL in affiliateUrl',
    collection: 'provider_configs',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    reason: 'Blocked by isValidHttpsUrl() requiring ^https://.*$.',
  },
  {
    id: 6,
    name: 'Oversized displayName or docId resource poisoning',
    collection: 'provider_configs',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'Blocked by isValidId(providerId) <= 128 and displayName.size() <= 80.',
  },
  {
    id: 7,
    name: 'Out-of-bounds negative fee or 500% tax',
    collection: 'yield_configs',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    reason: 'Blocked by numeric range checks (tnaPct >= 0 && tnaPct <= 100).',
  },
  {
    id: 8,
    name: 'Spoofed client timestamp on create/update',
    collection: 'rate_history',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'Blocked by incoming().createdAt == request.time && incoming().updatedAt == request.time.',
  },
  {
    id: 9,
    name: 'Mutating immutable createdAt or providerId on update',
    collection: 'provider_configs',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    reason: 'Blocked by incoming().createdAt == existing().createdAt and affectedKeys().hasOnly([...]).',
  },
  {
    id: 10,
    name: 'Spoofing updatedBy to another UID',
    collection: 'tax_configs',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    reason: 'Blocked by data.updatedBy == request.auth.uid.',
  },
  {
    id: 11,
    name: 'Non-admin listing /admins collection',
    collection: 'admins',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
    reason: 'Blocked by allow list: if isAdmin().',
  },
  {
    id: 12,
    name: 'Invalid date format in rate_history',
    collection: 'rate_history',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'Blocked by dateId.matches("^[0-9]{4}-[0-9]{2}-[0-9]{2}$") and incoming().date == dateId.',
  },
];
