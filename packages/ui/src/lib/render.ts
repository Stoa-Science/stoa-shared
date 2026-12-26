// packages/ui/src/lib/render.ts

import type { PreviewBlock, PreviewInline } from './preview.ts';

function inlines(value: string): PreviewInline[] {
	const parts: PreviewInline[] = [];
	const pattern = /\*\*(.+?)\*\*|\*(.+?)\*/g;
	let last = 0;
	for (const match of value.matchAll(pattern)) {
		const index = match.index ?? 0;
		if (index > last) parts.push({ kind: 'text', text: value.slice(last, index) });
		if (match[1] != null) parts.push({ kind: 'strong', text: match[1] });
		else if (match[2] != null) parts.push({ kind: 'em', text: match[2] });
		last = index + match[0].length;
	}
	if (last < value.length) parts.push({ kind: 'text', text: value.slice(last) });
	return parts;
}

/**
 * Turn a manuscript into preview blocks.
 * Fenced code stays text. The preview never interprets tags or runs code.
 */
export function renderManuscript(source: string): PreviewBlock[] {
	const lines = source.replaceAll('\r\n', '\n').split('\n');
	const blocks: PreviewBlock[] = [];
	let inCode = false;
	let code: string[] = [];
	let paragraph: string[] = [];

	const flushParagraph = () => {
		if (paragraph.length === 0) return;
		blocks.push({ type: 'paragraph', inlines: inlines(paragraph.join(' ')) });
		paragraph = [];
	};

	for (const line of lines) {
		if (line.startsWith('```')) {
			if (inCode) {
				blocks.push({ type: 'code', text: code.join('\n') });
				code = [];
				inCode = false;
			} else {
				flushParagraph();
				inCode = true;
			}
			continue;
		}
		if (inCode) {
			code.push(line);
			continue;
		}
		const heading = /^(#{1,3})\s+(.*)$/.exec(line);
		if (heading) {
			flushParagraph();
			const marks = heading[1].length;
			const level = marks === 1 ? 1 : marks === 2 ? 2 : 3;
			blocks.push({ type: 'heading', level, inlines: inlines(heading[2]) });
			continue;
		}
		if (line.trim() === '') {
			flushParagraph();
			continue;
		}
		paragraph.push(line.trim());
	}

	if (inCode) blocks.push({ type: 'code', text: code.join('\n') });
	flushParagraph();
	return blocks;
}
