<!-- packages/ui/src/lib/StatusBadge.svelte -->
<script lang="ts">
	import type { ProjectStatus } from '@stoa/types';

	interface Props {
		status: ProjectStatus;
		label: string;
	}

	let { status, label }: Props = $props();

	const tone: Record<ProjectStatus, string> = {
		draft: 'badge-ghost',
		active: 'badge-primary',
		paused: 'badge-warning',
		open_foundation: 'badge-accent',
		halted: 'badge-error',
		completed: 'badge-neutral'
	};
</script>

<span class="badge {tone[status]} badge-outline" data-testid="status-{status}">{label}</span>
