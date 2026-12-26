// Vendored copy of the @stoa/types pieces used by @stoa/ui, from packages/types/src/index.ts in this repository.
// Keep in sync with that source.

/** Account roles. ORCID sign-in promotes a donor to researcher. */
export type UserRole = 'donor' | 'researcher' | 'moderator' | 'admin';

/** Lifecycle of a research record on the porch. */
export type ProjectStatus =
	'draft' | 'active' | 'paused' | 'open_foundation' | 'halted' | 'completed';
/** Public profile. Payout account ids are never part of this shape. */
export interface Profile {
	id: string;
	orcid_id: string | null;
	full_name: string;
	affiliation: string | null;
	bio: string;
	role: UserRole;
}


/** Columns granted on `public.users` for public/session reads. */
export const PROFILE_SELECT_COLUMNS = 'id, orcid_id, full_name, affiliation, bio, role' as const;
