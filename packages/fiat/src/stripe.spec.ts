// packages/fiat/src/stripe.spec.ts
import { describe, expect, it } from 'vitest';
import {
	connectReturnUrls,
	createAccountOnboardingLink,
	createExpressAccount,
	createExpressLoginLink,
	isStripeConnectAccountId,
	preflightStripeConnect,
	readConnectAccountStatus,
	stripeConnectConfigured
} from './stripeConnect.ts';
import { handleStripeCheckout, memoryCheckoutStore } from './stripeCheckout.ts';
import { handleStripePayout, memoryPayoutStore } from './stripePayout.ts';
import { signStripePayload, verifyStripeSignature } from './stripeSignature.ts';

const WEBHOOK_SECRET = 'whsec_test_secret';
const NOW = 1_800_000_000;
const PAYOUT_UUID = '11111111-1111-4111-8111-111111111111';

describe('Stripe webhook signature verification', () => {
	it('verifies valid signatures and rejects tampered, stale, or malformed headers', async () => {
		const body = '{"id":"evt_1","type":"payout.paid"}';
		const header = await signStripePayload(WEBHOOK_SECRET, body, NOW);

		expect(await verifyStripeSignature(WEBHOOK_SECRET, body, header, NOW + 60)).toBe(true);
		expect(await verifyStripeSignature(WEBHOOK_SECRET, body, `${header},v1=${'0'.repeat(64)}`, NOW)).toBe(true);
		expect(await verifyStripeSignature(WEBHOOK_SECRET, `${body} `, header, NOW)).toBe(false);
		expect(await verifyStripeSignature(WEBHOOK_SECRET, body, header, NOW + 301)).toBe(false);
		expect(await verifyStripeSignature(WEBHOOK_SECRET, body, header, NOW - 301)).toBe(false);
		expect(await verifyStripeSignature('', body, header, NOW)).toBe(false);
		expect(await verifyStripeSignature(WEBHOOK_SECRET, body, 't=abc,v1=deadbeef', NOW)).toBe(false);
	});
});

describe('handleStripePayout', () => {
	it('returns 503 when unset and 400 on invalid signature or live mode', async () => {
		const store = memoryPayoutStore({ [PAYOUT_UUID]: { status: 'processing' } });
		expect(
			await handleStripePayout({
				rawBody: '{}',
				signatureHeader: null,
				webhookSecret: null,
				nowSeconds: NOW,
				store
			})
		).toEqual({ status: 503, body: { status: 'not_set_up' } });

		const liveBody = JSON.stringify({ id: 'evt_live', type: 'payout.paid', livemode: true });
		const liveSig = await signStripePayload(WEBHOOK_SECRET, liveBody, NOW);
		expect(
			await handleStripePayout({
				rawBody: liveBody,
				signatureHeader: liveSig,
				webhookSecret: WEBHOOK_SECRET,
				nowSeconds: NOW,
				store
			})
		).toEqual({ status: 400, body: { status: 'live_mode_rejected' } });
	});

	it('applies payout.paid idempotently and returns 422 for missing payouts', async () => {
		const store = memoryPayoutStore({ [PAYOUT_UUID]: { status: 'processing' } });
		const body = JSON.stringify({
			id: 'evt_payout_1',
			type: 'payout.paid',
			livemode: false,
			data: { object: { id: 'po_test_1', metadata: { stoa_payout_id: PAYOUT_UUID } } }
		});
		const sig = await signStripePayload(WEBHOOK_SECRET, body, NOW);

		expect(
			await handleStripePayout({
				rawBody: body,
				signatureHeader: sig,
				webhookSecret: WEBHOOK_SECRET,
				nowSeconds: NOW,
				store
			})
		).toEqual({ status: 200, body: { status: 'applied' } });
		expect(store.payouts.get(PAYOUT_UUID)).toEqual({ status: 'paid', stripePayoutId: 'po_test_1' });

		expect(
			await handleStripePayout({
				rawBody: body,
				signatureHeader: sig,
				webhookSecret: WEBHOOK_SECRET,
				nowSeconds: NOW,
				store
			})
		).toEqual({ status: 200, body: { status: 'duplicate' } });

		const missingBody = JSON.stringify({
			id: 'evt_missing_1',
			type: 'payout.failed',
			livemode: false,
			data: {
				object: {
					id: 'po_test_2',
					metadata: { stoa_payout_id: '22222222-2222-4222-8222-222222222222' }
				}
			}
		});
		const missingSig = await signStripePayload(WEBHOOK_SECRET, missingBody, NOW);
		expect(
			await handleStripePayout({
				rawBody: missingBody,
				signatureHeader: missingSig,
				webhookSecret: WEBHOOK_SECRET,
				nowSeconds: NOW,
				store
			})
		).toEqual({ status: 422, body: { status: 'missing_payout' } });
	});
});

describe('handleStripeCheckout', () => {
	it('rejects live sessions and settles paid test sessions for projects and field pools', async () => {
		const store = memoryCheckoutStore({
			cs_test_proj0001: { kind: 'project', status: 'pending' },
			cs_test_pool0001: { kind: 'field_pool', status: 'pending' }
		});

		const liveSessionBody = JSON.stringify({
			id: 'evt_cs_live',
			type: 'checkout.session.completed',
			livemode: false,
			data: { object: { id: 'cs_live_12345678', payment_status: 'paid' } }
		});
		const liveSig = await signStripePayload(WEBHOOK_SECRET, liveSessionBody, NOW);
		expect(
			await handleStripeCheckout({
				rawBody: liveSessionBody,
				signatureHeader: liveSig,
				webhookSecret: WEBHOOK_SECRET,
				nowSeconds: NOW,
				store
			})
		).toEqual({ status: 400, body: { status: 'live_mode_rejected' } });

		const paidBody = JSON.stringify({
			id: 'evt_cs_paid',
			type: 'checkout.session.completed',
			livemode: false,
			data: {
				object: {
					id: 'cs_test_proj0001',
					payment_status: 'paid',
					metadata: { project_id: PAYOUT_UUID }
				}
			}
		});
		const paidSig = await signStripePayload(WEBHOOK_SECRET, paidBody, NOW);
		expect(
			await handleStripeCheckout({
				rawBody: paidBody,
				signatureHeader: paidSig,
				webhookSecret: WEBHOOK_SECRET,
				nowSeconds: NOW,
				store
			})
		).toEqual({ status: 200, body: { status: 'applied' } });
		expect(store.gifts.get('cs_test_proj0001')?.status).toBe('escrowed');

		const expiredBody = JSON.stringify({
			id: 'evt_cs_expired',
			type: 'checkout.session.expired',
			livemode: false,
			data: {
				object: {
					id: 'cs_test_pool0001',
					payment_status: 'unpaid',
					metadata: { gift_kind: 'field_pool' }
				}
			}
		});
		const expiredSig = await signStripePayload(WEBHOOK_SECRET, expiredBody, NOW);
		expect(
			await handleStripeCheckout({
				rawBody: expiredBody,
				signatureHeader: expiredSig,
				webhookSecret: WEBHOOK_SECRET,
				nowSeconds: NOW,
				store
			})
		).toEqual({ status: 200, body: { status: 'applied' } });
		expect(store.gifts.get('cs_test_pool0001')?.status).toBe('refunded');
	});
});

describe('Stripe Connect Express helpers', () => {
	const testEnv = {
		ONRAMP_PROVIDER: 'stripe',
		ONRAMP_API_KEY: 'sk_test_connect_key',
		PUBLIC_PORCH_URL: 'https://porch.example.org/workspace'
	};

	it('validates account ids, enforces test keys, and derives porch return URLs', () => {
		expect(isStripeConnectAccountId('acct_12345678')).toBe(true);
		expect(isStripeConnectAccountId('acct_1')).toBe(false);
		expect(isStripeConnectAccountId('bad')).toBe(false);

		expect(preflightStripeConnect({ STRIPE_CONNECT_API_KEY: 'sk_live_nope' })).toBe(
			'test_mode_only'
		);
		expect(preflightStripeConnect({ STRIPE_CONNECT_API_KEY: 'rk_live_nope' })).toBe(
			'test_mode_only'
		);
		expect(stripeConnectConfigured(testEnv)).toBe(true);
		expect(connectReturnUrls(testEnv)).toEqual({
			returnUrl: 'https://porch.example.org/dashboard?payouts=return',
			refreshUrl: 'https://porch.example.org/dashboard?payouts=refresh'
		});
	});

	it('creates Express accounts with an idempotency key and reads status and links', async () => {
		const seenHeaders: string[] = [];
		const fetchStub: typeof fetch = async (input, init) => {
			const url = typeof input === 'string' ? input : input.toString();
			const headers = new Headers(init?.headers);
			if (headers.has('idempotency-key')) {
				seenHeaders.push(headers.get('idempotency-key') ?? '');
			}
			if (url.endsWith('/accounts')) {
				return new Response(JSON.stringify({ id: 'acct_test1234' }), { status: 200 });
			}
			if (url.endsWith('/accounts/acct_test1234')) {
				return new Response(
					JSON.stringify({
						payouts_enabled: true,
						details_submitted: true,
						capabilities: { transfers: 'active' },
						requirements: { currently_due: [], past_due: [], errors: [] }
					}),
					{ status: 200 }
				);
			}
			if (url.endsWith('/account_links')) {
				return new Response(JSON.stringify({ url: 'https://connect.stripe.com/setup/test' }), {
					status: 200
				});
			}
			if (url.endsWith('/accounts/acct_test1234/login_links')) {
				return new Response(JSON.stringify({ url: 'https://connect.stripe.com/express/test' }), {
					status: 200
				});
			}
			return new Response('not found', { status: 404 });
		};

		expect(await createExpressAccount(testEnv, { userId: 'user-9' }, fetchStub)).toEqual({
			status: 'ready',
			accountId: 'acct_test1234'
		});
		expect(seenHeaders).toEqual(['stoa-connect-v1-user-9']);

		expect(await readConnectAccountStatus(testEnv, 'acct_test1234', fetchStub)).toEqual({
			status: 'ready'
		});
		expect(
			await createAccountOnboardingLink(testEnv, { accountId: 'acct_test1234' }, fetchStub)
		).toEqual({
			status: 'ready',
			redirectUrl: 'https://connect.stripe.com/setup/test'
		});
		expect(
			await createExpressLoginLink(testEnv, { accountId: 'acct_test1234' }, fetchStub)
		).toEqual({
			status: 'ready',
			redirectUrl: 'https://connect.stripe.com/express/test'
		});

		const pendingFetch: typeof fetch = async () =>
			new Response(
				JSON.stringify({
					payouts_enabled: true,
					details_submitted: true,
					capabilities: { transfers: 'pending' },
					requirements: { currently_due: ['external_account'] }
				}),
				{ status: 200 }
			);
		expect(await readConnectAccountStatus(testEnv, 'acct_test1234', pendingFetch)).toEqual({
			status: 'pending',
			detailsSubmitted: true
		});
	});
});
