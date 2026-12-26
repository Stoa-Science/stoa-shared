// packages/types/src/index.spec.ts
import { describe, expect, it } from 'vitest';
import {
	PROFILE_SELECT_COLUMNS,
	PROJECT_SELECT_COLUMNS,
	isLanguageCode,
	isProjectLicense,
	isSafeHttpUrl,
	isUuid,
	withoutEscrow
} from './index.ts';

describe('@stoa/types validators and projections', () => {
	it('validates supported open licenses', () => {
		expect(isProjectLicense('cc-by-4.0')).toBe(true);
		expect(isProjectLicense('cc0-1.0')).toBe(true);
		expect(isProjectLicense('CC-BY-4.0')).toBe(false);
		expect(isProjectLicense('mit')).toBe(false);
		expect(isProjectLicense(null)).toBe(false);
	});

	it('validates two-letter lowercase ISO 639-1 language codes', () => {
		expect(isLanguageCode('en')).toBe(true);
		expect(isLanguageCode('es')).toBe(true);
		expect(isLanguageCode('fr')).toBe(true);
		expect(isLanguageCode('EN')).toBe(false);
		expect(isLanguageCode('eng')).toBe(false);
		expect(isLanguageCode('e1')).toBe(false);
		expect(isLanguageCode(undefined)).toBe(false);
	});

	it('validates UUID strings case-insensitively', () => {
		expect(isUuid('11111111-1111-4111-8111-111111111111')).toBe(true);
		expect(isUuid('ABCDEF01-2345-6789-ABCD-EF0123456789')).toBe(true);
		expect(isUuid('not-a-uuid')).toBe(false);
		expect(isUuid('11111111111141118111111111111111')).toBe(false);
		expect(isUuid(42)).toBe(false);
	});

	it('accepts https and loopback http URLs while rejecting credentials and unsafe schemes', () => {
		expect(isSafeHttpUrl('https://stoa.science/explore')).toBe(true);
		expect(isSafeHttpUrl('http://127.0.0.1:5173/auth/callback')).toBe(true);
		expect(isSafeHttpUrl('http://localhost:54321')).toBe(true);
		expect(isSafeHttpUrl('http://[::1]:5173/')).toBe(true);
		expect(isSafeHttpUrl('http://stoa.science')).toBe(false);
		expect(isSafeHttpUrl('https://user:pass@stoa.science')).toBe(false);
		expect(isSafeHttpUrl('javascript:alert(1)')).toBe(false);
		expect(isSafeHttpUrl('file:///etc/passwd')).toBe(false);
		expect(isSafeHttpUrl('')).toBe(false);
		expect(isSafeHttpUrl(null)).toBe(false);
	});

	it('strips escrow and processor fields without mutating the source row', () => {
		const row = {
			id: 'proj-1',
			title: 'Watershed study',
			escrow_balance_usdc: '125.00',
			escrow_contract_address: '0x1111111111111111111111111111111111111111',
			tx_hash: '0xabc',
			stripe_payout_id: 'po_1',
			stripe_event_id: 'evt_1',
			stripe_connect_account_id: 'acct_1234'
		};
		const cleaned = withoutEscrow(row);
		expect(cleaned).toEqual({ id: 'proj-1', title: 'Watershed study' });
		expect(row.escrow_balance_usdc).toBe('125.00');
	});

	it('omits private payout and live escrow columns from public select lists', () => {
		expect(PROFILE_SELECT_COLUMNS).not.toContain('stripe_connect_account_id');
		expect(PROJECT_SELECT_COLUMNS).not.toContain('escrow_balance_usdc');
		expect(PROJECT_SELECT_COLUMNS).not.toContain('escrow_contract_address');
	});
});
