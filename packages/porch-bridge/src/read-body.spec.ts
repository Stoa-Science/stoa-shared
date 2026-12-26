// packages/porch-bridge/src/read-body.spec.ts
import { describe, expect, it } from 'vitest';
import {
	declaredBodyWithinCap,
	readBoundedStream,
	readRawBodyBounded
} from './read_body.ts';

function chunks(parts: string[]): ReadableStream<Uint8Array> {
	const encoder = new TextEncoder();
	return new ReadableStream({
		start(controller) {
			for (const part of parts) controller.enqueue(encoder.encode(part));
			controller.close();
		}
	});
}

describe('bounded body reads', () => {
	it('rejects a declared length over the cap and a non-decimal length', () => {
		expect(declaredBodyWithinCap(null, 8)).toBe(true);
		expect(declaredBodyWithinCap('8', 8)).toBe(true);
		expect(declaredBodyWithinCap('9', 8)).toBe(false);
		expect(declaredBodyWithinCap('1e2', 1000)).toBe(false);
	});

	it('stops a stream with no content length once the next chunk would pass the cap', async () => {
		const snowman = '☃';
		expect(new TextEncoder().encode(snowman).byteLength).toBe(3);
		const over = await readBoundedStream(chunks([snowman, snowman]), 4);
		expect(over).toBeNull();
		const kept = await readBoundedStream(chunks([snowman]), 3);
		expect(new TextDecoder().decode(kept ?? new Uint8Array())).toBe(snowman);
	});

	it('reads a request body up to the cap while streaming', async () => {
		const small = new Request('http://127.0.0.1/hook', {
			method: 'POST',
			body: chunks(['{"ok":true}']),
			duplex: 'half'
		} as RequestInit);
		expect(await readRawBodyBounded(small, 32)).toBe('{"ok":true}');

		const large = new Request('http://127.0.0.1/hook', {
			method: 'POST',
			body: chunks(['0123456789', 'abcdefghij']),
			duplex: 'half'
		} as RequestInit);
		expect(await readRawBodyBounded(large, 12)).toBeNull();
	});
});
