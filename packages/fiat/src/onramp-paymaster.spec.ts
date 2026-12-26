// packages/fiat/src/onramp-paymaster.spec.ts
import { describe, expect, it } from 'vitest';
import { readFacadeStatus } from './facade.ts';
import {
	isAllowedHttpEndpoint,
	onrampConfigured,
	preflightOnramp,
	startFieldPoolOnramp,
	startOnramp
} from './onramp.ts';
import {
	ENTRY_POINT_V06,
	ENTRY_POINT_V07,
	isRefusedPaymasterUrl,
	paymasterChainId,
	paymasterConfigured,
	paymasterEntryPoint,
	sponsorUserOperation
} from './paymaster.ts';

const SENDER = '0x1111111111111111111111111111111111111111';
const PAYMASTER_ADDR = '0x2222222222222222222222222222222222222222';

describe('onramp and facade guards', () => {
	it('refuses live Stripe keys and mainnet networks', () => {
		expect(isAllowedHttpEndpoint('https://api.stripe.com/v1/checkout/sessions')).toBe(true);
		expect(isAllowedHttpEndpoint('http://127.0.0.1:8787/hook')).toBe(true);
		expect(isAllowedHttpEndpoint('http://api.stripe.com/v1')).toBe(false);
		expect(isAllowedHttpEndpoint('https://user:pass@api.stripe.com/v1')).toBe(false);

		expect(preflightOnramp({ ONRAMP_PROVIDER: 'stripe', ONRAMP_API_KEY: 'sk_live_blocked' })).toBe(
			'test_mode_only'
		);
		expect(
			preflightOnramp({
				ONRAMP_PROVIDER: 'coinbase',
				ONRAMP_API_KEY: 'cb_key',
				ONRAMP_NETWORK: 'base'
			})
		).toBe('refused');
		expect(onrampConfigured({})).toBe(false);
	});

	it('creates Stripe test checkout sessions for projects and field pools', async () => {
		const env = {
			ONRAMP_PROVIDER: 'stripe',
			ONRAMP_API_KEY: 'sk_test_onramp_key',
			ONRAMP_SUCCESS_URL: 'https://porch.example.org/thanks',
			ONRAMP_CANCEL_URL: 'https://porch.example.org/cancel'
		};
		const bodies: URLSearchParams[] = [];
		const fetchStub: typeof fetch = async (_input, init) => {
			bodies.push(new URLSearchParams(String(init?.body ?? '')));
			return new Response(
				JSON.stringify({ id: 'cs_test_session01', url: 'https://checkout.stripe.com/c/pay/test' }),
				{ status: 200 }
			);
		};

		const projectResult = await startOnramp(
			env,
			{ projectId: 'proj-1', amountUsd: '100', coverProcessingFee: true },
			fetchStub
		);
		expect(projectResult).toEqual({
			status: 'ready',
			provider: 'stripe',
			reference: 'cs_test_session01',
			redirectUrl: 'https://checkout.stripe.com/c/pay/test'
		});
		expect(bodies[0]?.get('line_items[0][price_data][unit_amount]')).toBe('10299');
		expect(bodies[0]?.get('metadata[project_share_base]')).toBe('90000000');

		const poolResult = await startFieldPoolOnramp(
			env,
			{ fieldId: 'field-1', subfieldId: 'sub-1', amountUsd: '50', coverProcessingFee: false },
			fetchStub
		);
		expect(poolResult.status).toBe('ready');
		expect(bodies[1]?.get('metadata[gift_kind]')).toBe('field_pool');
		expect(bodies[1]?.get('metadata[pool_share_base]')).toBe('47500000');
		expect(bodies[1]?.get('metadata[subfield_id]')).toBe('sub-1');

		expect(
			await startOnramp(env, { projectId: 'proj-1', amountUsd: '0', coverProcessingFee: false })
		).toEqual({ status: 'invalid_amount' });
	});

	it('requires a destination address for Coinbase field pool onramp', async () => {
		const env = {
			ONRAMP_PROVIDER: 'coinbase',
			ONRAMP_API_KEY: 'cb_test_key',
			ONRAMP_NETWORK: 'base-sepolia',
			ONRAMP_API_URL: 'https://onramp.example.org/sessions'
		};
		expect(
			await startFieldPoolOnramp(env, {
				fieldId: 'field-1',
				amountUsd: '20',
				coverProcessingFee: false
			})
		).toEqual({ status: 'not_set_up' });
	});
});

describe('ERC-7677 paymaster client', () => {
	it('refuses mainnet chain IDs and mainnet RPC URLs', () => {
		expect(paymasterChainId({})).toBe(84532);
		expect(paymasterChainId({ PAYMASTER_CHAIN_ID: 'abc' })).toBeNull();
		expect(paymasterEntryPoint({})).toEqual({ address: ENTRY_POINT_V06, version: '0.6' });
		expect(paymasterEntryPoint({ PAYMASTER_ENTRY_POINT: ENTRY_POINT_V07 })).toEqual({
			address: ENTRY_POINT_V07,
			version: '0.7'
		});
		expect(paymasterEntryPoint({ PAYMASTER_ENTRY_POINT: SENDER })).toBeNull();

		expect(isRefusedPaymasterUrl('https://api.developer.coinbase.com/rpc/v1/base/key')).toBe(true);
		expect(isRefusedPaymasterUrl('https://mainnet.example.org/rpc')).toBe(true);
		expect(
			isRefusedPaymasterUrl('https://api.developer.coinbase.com/rpc/v1/base-sepolia/key')
		).toBe(false);

		expect(
			paymasterConfigured({
				PAYMASTER_URL: 'https://api.developer.coinbase.com/rpc/v1/base-sepolia/key',
				PAYMASTER_CHAIN_ID: '8453'
			})
		).toBe(false);
		expect(
			paymasterConfigured({
				PAYMASTER_URL: 'https://api.developer.coinbase.com/rpc/v1/base-sepolia/key',
				PAYMASTER_CHAIN_ID: '84532'
			})
		).toBe(true);
	});

	it('sponsors EntryPoint v0.6 and v0.7 operations and blocks invalid userOps', async () => {
		const envV06 = {
			PAYMASTER_URL: 'https://api.developer.coinbase.com/rpc/v1/base-sepolia/key',
			PAYMASTER_CHAIN_ID: '84532'
		};

		let called = false;
		const refusedFetch: typeof fetch = async () => {
			called = true;
			return new Response('{}', { status: 200 });
		};
		expect(
			await sponsorUserOperation(
				{ ...envV06, PAYMASTER_CHAIN_ID: '8453' },
				{ sender: SENDER },
				refusedFetch
			)
		).toEqual({ status: 'refused' });
		expect(called).toBe(false);

		expect(
			await sponsorUserOperation(envV06, { sender: 'not-an-address' }, refusedFetch)
		).toEqual({ status: 'invalid_payload' });
		expect(
			await sponsorUserOperation(envV06, { sender: SENDER, callData: '0x123' }, refusedFetch)
		).toEqual({ status: 'invalid_payload' });

		const v06PaymasterAndData = `0x${'ab'.repeat(24)}`;
		const v06Fetch: typeof fetch = async () =>
			new Response(JSON.stringify({ jsonrpc: '2.0', id: 1, result: { paymasterAndData: v06PaymasterAndData } }), {
				status: 200
			});
		expect(
			await sponsorUserOperation(envV06, { sender: SENDER, callData: '0x1234' }, v06Fetch)
		).toEqual({
			status: 'ready',
			mode: 'final',
			entryPoint: ENTRY_POINT_V06,
			entryPointVersion: '0.6',
			paymasterAndData: v06PaymasterAndData
		});

		const v07Fetch: typeof fetch = async (_url, init) => {
			const payload = JSON.parse(String(init?.body ?? '{}')) as { method: string; params: unknown[] };
			expect(payload.method).toBe('pm_getPaymasterStubData');
			expect(payload.params[3]).toEqual({ policyId: 'pol_1' });
			return new Response(
				JSON.stringify({
					jsonrpc: '2.0',
					id: 1,
					result: {
						paymaster: PAYMASTER_ADDR,
						paymasterData: '0xabcd',
						paymasterVerificationGasLimit: '0x5208'
					}
				}),
				{ status: 200 }
			);
		};
		expect(
			await sponsorUserOperation(
				{ ...envV06, PAYMASTER_ENTRY_POINT: ENTRY_POINT_V07, PAYMASTER_POLICY_ID: 'pol_1' },
				{ sender: SENDER },
				v07Fetch,
				{ mode: 'stub' }
			)
		).toEqual({
			status: 'ready',
			mode: 'stub',
			entryPoint: ENTRY_POINT_V07,
			entryPointVersion: '0.7',
			paymaster: PAYMASTER_ADDR,
			paymasterData: '0xabcd',
			paymasterVerificationGasLimit: '0x5208'
		});
	});

	it('reports public facade readiness without leaking credentials or URLs', () => {
		const status = readFacadeStatus({
			ONRAMP_PROVIDER: 'stripe',
			ONRAMP_API_KEY: 'sk_test_facade',
			ONRAMP_SUCCESS_URL: 'https://porch.example.org/ok',
			ONRAMP_CANCEL_URL: 'https://porch.example.org/cancel',
			PAYMASTER_URL: 'https://api.developer.coinbase.com/rpc/v1/base-sepolia/key'
		});
		expect(status).toEqual({ onramp: 'ready', paymaster: 'ready' });
		expect(Object.keys(status).sort()).toEqual(['onramp', 'paymaster']);
	});
});
