// packages/ui/src/lib/helpers.spec.ts
import { describe, expect, it, vi } from 'vitest';
import { PROFILE_SELECT_COLUMNS as TYPES_PROFILE_COLUMNS } from '../../../types/src/index.ts';
import { focus } from './focus.ts';
import { formatDatasetSize } from './format.ts';
import { renderManuscript } from './render.ts';
import { PROFILE_SELECT_COLUMNS as UI_PROFILE_COLUMNS } from './types.ts';

describe('@stoa/ui helpers', () => {
	it('renders headings, inline emphasis, paragraphs, and fenced code as safe text blocks', () => {
		const source = [
			'# Study Title',
			'## Methods',
			'### Notes',
			'',
			'Measured **salinity** and *pH* daily',
			'with <script>alert(1)</script> left as plain text.',
			'',
			'```r',
			'mean(c(1, 2, 3))',
			'```',
			'',
			'```python',
			'print("unclosed fence")'
		].join('\r\n');

		expect(renderManuscript(source)).toEqual([
			{ type: 'heading', level: 1, inlines: [{ kind: 'text', text: 'Study Title' }] },
			{ type: 'heading', level: 2, inlines: [{ kind: 'text', text: 'Methods' }] },
			{ type: 'heading', level: 3, inlines: [{ kind: 'text', text: 'Notes' }] },
			{
				type: 'paragraph',
				inlines: [
					{ kind: 'text', text: 'Measured ' },
					{ kind: 'strong', text: 'salinity' },
					{ kind: 'text', text: ' and ' },
					{ kind: 'em', text: 'pH' },
					{ kind: 'text', text: ' daily with <script>alert(1)</script> left as plain text.' }
				]
			},
			{ type: 'code', text: 'mean(c(1, 2, 3))' },
			{ type: 'code', text: 'print("unclosed fence")' }
		]);
	});

	it('formats dataset sizes and clamps invalid inputs to 0 B', () => {
		expect(formatDatasetSize(-5)).toBe('0 B');
		expect(formatDatasetSize(Number.NaN)).toBe('0 B');
		expect(formatDatasetSize(Number.POSITIVE_INFINITY)).toBe('0 B');
		expect(formatDatasetSize(0)).toBe('0 B');
		expect(formatDatasetSize(512.9)).toBe('512 B');
		expect(formatDatasetSize(1_500)).toBe('1.5 KB');
		expect(formatDatasetSize(2_500_000)).toBe('2.5 MB');
	});

	it('defers focus to a timer and cancels it on destroy', () => {
		vi.useFakeTimers();
		try {
			const focusedNode = { focus: vi.fn() } as unknown as HTMLElement;
			const action = focus(focusedNode);
			expect(focusedNode.focus).not.toHaveBeenCalled();
			vi.runAllTimers();
			expect(focusedNode.focus).toHaveBeenCalledTimes(1);
			action.destroy();

			const destroyedNode = { focus: vi.fn() } as unknown as HTMLElement;
			const cancelled = focus(destroyedNode);
			cancelled.destroy();
			vi.runAllTimers();
			expect(destroyedNode.focus).not.toHaveBeenCalled();
		} finally {
			vi.useRealTimers();
		}
	});

	it('keeps vendored UI profile columns in sync with @stoa/types', () => {
		expect(UI_PROFILE_COLUMNS).toBe(TYPES_PROFILE_COLUMNS);
		expect(UI_PROFILE_COLUMNS).not.toContain('stripe_connect_account_id');
	});
});
