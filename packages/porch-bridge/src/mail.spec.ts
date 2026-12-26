// packages/porch-bridge/src/mail.spec.ts
import { describe, expect, it } from 'vitest';
import { heartbeatEmail } from './mail.ts';

describe('heartbeatEmail', () => {
	it('formats subject and plain-text confirmation links for a normal title', () => {
		const mail = heartbeatEmail({
			projectTitle: 'Coastal Kelp Survey',
			activeUrl: 'https://porch.example.org/heartbeat/confirm?token=abc&choice=active',
			pausedUrl: 'https://porch.example.org/heartbeat/confirm?token=abc&choice=paused'
		});

		expect(mail.subject).toBe('Is "Coastal Kelp Survey" still active?');
		expect(mail.text).toContain('Stoa is checking in on "Coastal Kelp Survey".');
		expect(mail.text).toContain(
			'The work is active: https://porch.example.org/heartbeat/confirm?token=abc&choice=active'
		);
		expect(mail.text).toContain(
			'The work is paused: https://porch.example.org/heartbeat/confirm?token=abc&choice=paused'
		);
	});

	it('strips CRLF header-injection characters and clamps long project titles to 200 characters', () => {
		const injected = `Study\r\nBcc: leak@example.org\n${'x'.repeat(250)}`;
		const mail = heartbeatEmail({
			projectTitle: injected,
			activeUrl: 'https://porch.example.org/a',
			pausedUrl: 'https://porch.example.org/p'
		});

		expect(mail.subject).not.toMatch(/[\r\n]/);
		const quoted = /^Is "(.*)" still active\?$/.exec(mail.subject)?.[1];
		expect(quoted).toBeDefined();
		expect(quoted?.length).toBe(200);
		expect(quoted?.startsWith('Study  Bcc: leak@example.org ')).toBe(true);
	});

	it('falls back to "your project" when the title is blank or whitespace', () => {
		const mail = heartbeatEmail({
			projectTitle: '  \r\n\t  ',
			activeUrl: 'https://porch.example.org/a',
			pausedUrl: 'https://porch.example.org/p'
		});

		expect(mail.subject).toBe('Is "your project" still active?');
		expect(mail.text).toContain('Stoa is checking in on "your project".');
	});
});
