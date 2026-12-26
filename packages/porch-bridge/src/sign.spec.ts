// packages/porch-bridge/src/sign.spec.ts
import { describe, expect, it } from 'vitest';
import {
	heartbeatRecordMessage,
	hmacHex,
	issueHeartbeatToken,
	readHeartbeatToken,
	sha256Hex,
	signWebhookBody,
	verifyWebhookBody
} from './sign.ts';

const secret = 'test-heartbeat-secret';
const projectId = '11111111-1111-4111-8111-111111111111';

describe('heartbeat tokens', () => {
	it('round-trips a signed single-use token and hides the secret', async () => {
		const claims = { projectId, nonce: 'ab'.repeat(16), expiresAt: 1_900_000_000 };
		const token = await issueHeartbeatToken(secret, claims);
		expect(token).not.toContain(secret);
		expect(await readHeartbeatToken(secret, token)).toEqual(claims);
		expect(await readHeartbeatToken('other-secret', token)).toBeNull();
		const hash = await sha256Hex(token);
		expect(hash).toMatch(/^[0-9a-f]{64}$/);
		expect(hash).not.toBe(token);
	});

	it('rejects a token whose signature was edited', async () => {
		const token = await issueHeartbeatToken(secret, {
			projectId,
			nonce: 'cd'.repeat(16),
			expiresAt: 1_900_000_000
		});
		const flipped = `${token.slice(0, -1)}${token.endsWith('a') ? 'b' : 'a'}`;
		expect(await readHeartbeatToken(secret, flipped)).toBeNull();
	});

	it('signs the stored heartbeat record', async () => {
		const message = heartbeatRecordMessage({
			projectId,
			source: 'osf',
			summary: 'System update: active dataset revision logged via OSF',
			nonce: 'ef'.repeat(16)
		});
		const signature = await hmacHex(secret, message);
		expect(signature).toHaveLength(64);
		expect(await hmacHex(secret, message)).toBe(signature);
		expect(await hmacHex(secret, `${message}\n`)).not.toBe(signature);
	});
});

describe('webhook signatures', () => {
	it('accepts the hex signature of the raw body', async () => {
		const raw = '{"event":"file_updated","node_id":"abc12"}';
		const header = await signWebhookBody(secret, raw);
		expect(await verifyWebhookBody(secret, raw, header)).toBe(true);
		expect(await verifyWebhookBody(secret, raw, header.toUpperCase())).toBe(true);
		expect(await verifyWebhookBody(secret, `${raw} `, header)).toBe(false);
		expect(await verifyWebhookBody('', raw, header)).toBe(false);
		expect(await verifyWebhookBody(secret, raw, null)).toBe(false);
	});
});
