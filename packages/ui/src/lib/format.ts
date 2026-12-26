// packages/ui/src/lib/format.ts

/** Human-readable dataset file size shared by the web and desktop workspaces. */
export function formatDatasetSize(bytes: number): string {
	if (!Number.isFinite(bytes) || bytes < 0) return '0 B';
	if (bytes >= 1_000_000) return `${(bytes / 1_000_000).toFixed(1)} MB`;
	if (bytes >= 1_000) return `${(bytes / 1_000).toFixed(1)} KB`;
	return `${Math.trunc(bytes)} B`;
}
