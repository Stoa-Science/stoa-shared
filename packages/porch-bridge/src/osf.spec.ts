// packages/porch-bridge/src/osf.spec.ts
import { describe, expect, it } from 'vitest';
import { heartbeatEmail } from './mail.ts';
import {
	OSF_HEARTBEAT_SUMMARY,
	buildOsfAuthorizeUrl,
	buildOsfNodeUrl,
	isOsfFileActivityAction,
	normalizeOsfTimestamp,
	osfCredentialsReady,
	osfLogDeliveryId,
	parseOsfFilePage,
	parseOsfLogPage,
	parseOsfNodeDetail,
	parseOsfNodeInput,
	parseOsfNodePage,
	pickLatestOsfActivityLog,
	planOsfWebhook,
	safeOsfRedirect,
	sameOriginUrl
} from './osf.ts';

describe('planOsfWebhook', () => {
	it('turns a simulated file update into a heartbeat that omits the file name', () => {
		const plan = planOsfWebhook({
			event: 'file_updated',
			node_id: 'osfnode1',
			delivery_id: 'delivery-9',
			file: { name: 'private-counts.csv', path: '/private-counts.csv' }
		});
		expect(plan).toEqual({
			action: 'record',
			nodeId: 'osfnode1',
			deliveryId: 'delivery-9',
			summary: OSF_HEARTBEAT_SUMMARY
		});
		if (plan.action === 'record') {
			expect(plan.summary).not.toContain('private-counts');
			expect(plan.summary).not.toContain('.csv');
		}
	});

	it('reads a JSON:API file event without copying the path into the summary', () => {
		const plan = planOsfWebhook({
			data: {
				type: 'files',
				id: 'file1',
				attributes: { name: 'field-notes.txt', materialized_path: '/notes/field-notes.txt', kind: 'file' },
				relationships: { target: { data: { type: 'nodes', id: 'node42' } } }
			},
			meta: { event: 'file_added', delivery_id: 'hook-1' }
		});
		expect(plan).toEqual({
			action: 'record',
			nodeId: 'node42',
			deliveryId: 'hook-1',
			summary: 'System update: active dataset revision logged via OSF'
		});
	});

	it('reads a real OSF v2 JSON:API log event with osf_storage_file_updated and array relationships', () => {
		const plan = planOsfWebhook({
			data: {
				type: 'logs',
				id: '676b1234abcd5678ef901234',
				attributes: {
					action: 'osf_storage_file_updated',
					date: '2026-12-25T20:42:04.054702'
				},
				relationships: {
					node: { data: [{ type: 'nodes', id: 'b9m3k' }] }
				}
			}
		});
		expect(plan).toEqual({
			action: 'record',
			nodeId: 'b9m3k',
			deliveryId: 'osf-log:676b1234abcd5678ef901234',
			summary: OSF_HEARTBEAT_SUMMARY
		});
	});

	it('ignores events that are not file activity', () => {
		expect(planOsfWebhook({ event: 'comment_added', node_id: 'n1' })).toEqual({
			action: 'ignore',
			reason: 'not_activity'
		});
		expect(planOsfWebhook({ event: 'osf_storage_file_removed', node_id: 'n1' })).toEqual({
			action: 'ignore',
			reason: 'not_activity'
		});
		expect(planOsfWebhook({ hello: 'nope' })).toEqual({ action: 'ignore', reason: 'unparsed' });
	});
});

describe('OSF v2 timestamps, URLs, and log polling helpers', () => {
	it('normalizes naive UTC microsecond OSF timestamps and rejects invalid calendar dates', () => {
		expect(normalizeOsfTimestamp('2026-12-25T20:42:04.054702')).toBe('2026-12-25T20:42:04.054Z');
		expect(normalizeOsfTimestamp('2026-10-01T00:00:00Z')).toBe('2026-10-01T00:00:00.000Z');
		expect(normalizeOsfTimestamp('2026-10-01T02:00:00+02:00')).toBe('2026-10-01T00:00:00.000Z');
		expect(normalizeOsfTimestamp('2026-02-30T10:00:00')).toBeNull();
		expect(normalizeOsfTimestamp('not-a-date')).toBeNull();
		expect(normalizeOsfTimestamp(null)).toBeNull();
	});

	it('parses public OSF node IDs and URLs while rejecting non-OSF or reserved paths', () => {
		expect(parseOsfNodeInput('b9m3k')).toBe('b9m3k');
		expect(parseOsfNodeInput('https://osf.io/b9m3k/')).toBe('b9m3k');
		expect(parseOsfNodeInput('https://www.osf.io/b9m3k/files/osfstorage')).toBe('b9m3k');
		expect(parseOsfNodeInput('osf.io/b9m3k/overview')).toBe('b9m3k');
		expect(parseOsfNodeInput('https://api.osf.io/v2/nodes/b9m3k/')).toBe('b9m3k');
		expect(parseOsfNodeInput('https://osf.io/settings/applications/')).toBeNull();
		expect(parseOsfNodeInput('https://osf.io/settings/developer-apps')).toBeNull();
		expect(parseOsfNodeInput('https://evil.example/b9m3k')).toBeNull();
		expect(parseOsfNodeInput('https://osf.io.evil.example/b9m3k')).toBeNull();
		expect(parseOsfNodeInput('http://osf.io/b9m3k')).toBeNull();
		expect(parseOsfNodeInput('../secret')).toBeNull();
		expect(parseOsfNodeInput('ab')).toBeNull();
	});

	it('builds canonical OSF project URLs safely', () => {
		expect(buildOsfNodeUrl('b9m3k')).toBe('https://osf.io/b9m3k/');
		expect(buildOsfNodeUrl('../evil')).toBeNull();
		expect(buildOsfNodeUrl('javascript:alert(1)')).toBeNull();
		expect(buildOsfNodeUrl('')).toBeNull();
	});

	it('parses OSF node details, log pages, and picks the newest file activity log regardless of order', async () => {
		expect(
			parseOsfNodeDetail({
				data: { id: 'b9m3k', attributes: { title: 'Open Watershed &amp; Field Study', public: true } }
			})
		).toEqual({ id: 'b9m3k', title: 'Open Watershed & Field Study', isPublic: true });
		expect(
			parseOsfNodeDetail({
				data: { id: 'priv1', attributes: { title: 'Private Lab Notes', public: false } }
			})
		).toEqual({ id: 'priv1', title: 'Private Lab Notes', isPublic: false });

		expect(isOsfFileActivityAction('osf_storage_file_added')).toBe(true);
		expect(isOsfFileActivityAction('github_file_updated')).toBe(true);
		expect(isOsfFileActivityAction('project_created')).toBe(false);

		const page = parseOsfLogPage({
			data: [
				{
					id: 'log-old',
					attributes: {
						action: 'osf_storage_file_added',
						date: '2026-12-01T10:00:00.123456'
					}
				},
				{
					id: 'log-comment',
					attributes: {
						action: 'comment_added',
						date: '2026-12-26T12:00:00.000000'
					}
				},
				{
					id: 'log-newest',
					attributes: {
						action: 'osf_storage_file_updated',
						date: '2026-12-25T20:42:04.054702'
					}
				},
				{
					id: 'log-bad-date',
					attributes: {
						action: 'osf_storage_file_added',
						date: 'invalid'
					}
				}
			],
			links: { next: null }
		});
		expect(page.items).toHaveLength(3);

		const picked = pickLatestOsfActivityLog(page.items, '2026-12-20T00:00:00Z');
		expect(picked?.id).toBe('log-newest');
		expect(picked?.occurredAt).toBe('2026-12-25T20:42:04.054Z');

		expect(pickLatestOsfActivityLog(page.items, '2026-12-25T20:42:04.054Z')).toBeNull();
		expect(pickLatestOsfActivityLog(page.items, 'not-a-timestamp')).toBeNull();

		expect(await osfLogDeliveryId('log-newest')).toBe('osf-log:log-newest');
		const longDelivery = await osfLogDeliveryId('x'.repeat(250));
		expect(longDelivery.startsWith('osf-log:')).toBe(true);
		expect(longDelivery.length).toBeLessThanOrEqual(200);
	});
});

describe('OSF OAuth helpers', () => {
	it('stays unconfigured until both client id and secret are present', () => {
		expect(osfCredentialsReady('', 'secret')).toBe(false);
		expect(osfCredentialsReady('id', '  ')).toBe(false);
		expect(osfCredentialsReady('id', 'secret')).toBe(true);
	});

	it('builds an authorize URL and rejects a redirect that leaves the porch', () => {
		const redirect = 'http://127.0.0.1:5173/osf/callback';
		expect(safeOsfRedirect(redirect)).toBe(redirect);
		expect(safeOsfRedirect('https://example.test/steal')).toBeNull();
		expect(safeOsfRedirect('http://example.test/osf/callback')).toBeNull();
		expect(safeOsfRedirect('https://example.test/osf/callback?leak=1')).toBeNull();
		expect(
			safeOsfRedirect('https://example.test/osf/callback', 'https://staging.example.test')
		).toBeNull();
		expect(
			safeOsfRedirect('https://staging.example.test/osf/callback', 'https://staging.example.test')
		).toBe('https://staging.example.test/osf/callback');
		expect(sameOriginUrl('https://api.osf.io/v2/nodes/n1/', 'https://api.osf.io/v2')).toBe(
			'https://api.osf.io/v2/nodes/n1/'
		);
		expect(sameOriginUrl('https://evil.example/v2/nodes/', 'https://api.osf.io/v2')).toBeNull();
		const url = new URL(
			buildOsfAuthorizeUrl({
				authBase: 'https://accounts.osf.io/oauth2',
				clientId: 'client',
				redirectUri: redirect,
				state: 'state-1',
				scope: 'osf.full_read'
			})
		);
		expect(url.origin + url.pathname).toBe('https://accounts.osf.io/oauth2/authorize');
		expect(url.searchParams.get('client_id')).toBe('client');
		expect(url.searchParams.get('redirect_uri')).toBe(redirect);
		expect(url.searchParams.get('response_type')).toBe('code');
	});

	it('parses node and file pages with naive UTC microsecond dates', () => {
		expect(
			parseOsfNodePage({
				data: [{ id: 'n1', attributes: { title: 'Quiet field season' } }],
				links: { next: null }
			}).items
		).toEqual([{ id: 'n1', title: 'Quiet field season' }]);

		const files = parseOsfFilePage({
			data: [
				{
					id: 'f1',
					attributes: {
						name: 'counts.csv',
						kind: 'file',
						size: 12,
						materialized_path: '/counts.csv',
						date_modified: '2026-11-01T00:00:00.123456'
					}
				},
				{
					id: 'folder1',
					attributes: { name: 'raw', kind: 'folder' },
					relationships: { files: { links: { related: { href: 'https://api.osf.io/v2/files/folder1/' } } } }
				}
			]
		});
		expect(files.items[0]).toMatchObject({
			id: 'f1',
			kind: 'file',
			sizeBytes: 12,
			path: '/counts.csv',
			modifiedAt: '2026-11-01T00:00:00.123Z'
		});
		expect(files.items[1]).toMatchObject({
			id: 'folder1',
			kind: 'folder',
			childrenUrl: 'https://api.osf.io/v2/files/folder1/'
		});
	});
});

describe('heartbeatEmail', () => {
	it('asks a plain question and includes both confirmation links', () => {
		const mail = heartbeatEmail({
			projectTitle: 'Quiet field season',
			activeUrl: 'http://127.0.0.1:5173/heartbeat/confirm?token=abc&choice=active',
			pausedUrl: 'http://127.0.0.1:5173/heartbeat/confirm?token=abc&choice=paused'
		});
		expect(mail.subject).toBe('Is "Quiet field season" still active?');
		expect(mail.text).toContain('You do not need to sign in');
		expect(mail.text).toContain('choice=active');
		expect(mail.text).toContain('choice=paused');
		expect(mail.text).not.toContain('commit');
	});

	it('strips CR/LF header injection characters and falls back on blank titles', () => {
		const injected = heartbeatEmail({
			projectTitle: 'Study\r\nBcc: evil@example.org',
			activeUrl: 'https://stoa.science/heartbeat/confirm?choice=active',
			pausedUrl: 'https://stoa.science/heartbeat/confirm?choice=paused'
		});
		expect(injected.subject).not.toMatch(/[\r\n]/);
		expect(injected.subject).toBe('Is "Study  Bcc: evil@example.org" still active?');

		const blank = heartbeatEmail({
			projectTitle: '   \r\n  ',
			activeUrl: 'https://stoa.science/heartbeat/confirm?choice=active',
			pausedUrl: 'https://stoa.science/heartbeat/confirm?choice=paused'
		});
		expect(blank.subject).toBe('Is "your project" still active?');
	});
});
