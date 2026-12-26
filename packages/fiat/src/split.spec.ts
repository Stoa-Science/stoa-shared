// packages/fiat/src/split.spec.ts
import { describe, expect, it } from 'vitest';
import {
	USDC_BASE,
	cardChargeCents,
	formatPlainDollarsFromCents,
	formatStoredUsd,
	formatUsdFromBase,
	formatUsdFromCents,
	parseGiftDollars,
	splitFieldPoolUsdcBase,
	splitUsdcBase
} from './split.ts';

describe('@stoa/fiat split and formatting math', () => {
	it('splits project gifts 90/5/5 with integer dust routed to treasury', () => {
		expect(splitUsdcBase(100n * USDC_BASE)).toEqual({
			project: 90n * USDC_BASE,
			discipline: 5n * USDC_BASE,
			treasury: 5n * USDC_BASE
		});

		for (const amount of [0n, 1n, 7n, 333n, 99_999n, 123_456_789n]) {
			const split = splitUsdcBase(amount);
			expect(split.project + split.discipline + split.treasury).toBe(amount);
			expect(split.treasury).toBeGreaterThanOrEqual(split.discipline);
		}
		expect(() => splitUsdcBase(-1n)).toThrow('negative amount');
	});

	it('splits direct field pool gifts 95/5 with exact conservation', () => {
		expect(splitFieldPoolUsdcBase(100n * USDC_BASE)).toEqual({
			pool: 95n * USDC_BASE,
			treasury: 5n * USDC_BASE
		});

		for (const amount of [0n, 1n, 19n, 10_001n, 987_654_321n]) {
			const split = splitFieldPoolUsdcBase(amount);
			expect(split.pool + split.treasury).toBe(amount);
		}
		expect(() => splitFieldPoolUsdcBase(-1n)).toThrow('negative amount');
	});

	it('parses dollar gift strings up to two decimals and $99,999.99', () => {
		expect(parseGiftDollars('25')).toBe(25n * USDC_BASE);
		expect(parseGiftDollars(' 12.5 ')).toBe(12_500_000n);
		expect(parseGiftDollars('0.01')).toBe(10_000n);
		expect(parseGiftDollars('99999.99')).toBe(99_999_990_000n);

		expect(parseGiftDollars('0')).toBeNull();
		expect(parseGiftDollars('0.00')).toBeNull();
		expect(parseGiftDollars('-10')).toBeNull();
		expect(parseGiftDollars('10.123')).toBeNull();
		expect(parseGiftDollars('100000')).toBeNull();
		expect(parseGiftDollars('1e2')).toBeNull();
		expect(parseGiftDollars('')).toBeNull();
	});

	it('computes card charge cents with optional 2.9% fee coverage rounded up', () => {
		const hundred = 100n * USDC_BASE;
		expect(cardChargeCents(hundred, false)).toBe(10_000n);
		const covered = cardChargeCents(hundred, true);
		expect(covered).toBe(10_299n);
		// Net after 2.9% fee remains at least the intended gift cents.
		expect((covered * 971n) / 1_000n).toBeGreaterThanOrEqual(10_000n);
	});

	it('formats base units, cents, and stored USD strings consistently', () => {
		expect(formatUsdFromBase(25n * USDC_BASE)).toBe('$25.00');
		expect(formatUsdFromBase(1_234_500n)).toBe('$1.2345');
		expect(formatUsdFromBase(-500_000n)).toBe('-$0.50');

		expect(formatPlainDollarsFromCents(10_299n)).toBe('102.99');
		expect(formatPlainDollarsFromCents(-5n)).toBe('-0.05');
		expect(formatUsdFromCents(10_299n)).toBe('$102.99');
		expect(formatUsdFromCents(-5n)).toBe('-$0.05');

		expect(formatStoredUsd('1250.5')).toBe('$1,250.50');
		expect(formatStoredUsd(42)).toBe('$42.00');
		expect(formatStoredUsd('not-a-number')).toBe('$0.00');
	});
});
