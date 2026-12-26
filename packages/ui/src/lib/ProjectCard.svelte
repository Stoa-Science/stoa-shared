<!-- packages/ui/src/lib/ProjectCard.svelte -->
<script lang="ts">
	import type { ProjectStatus } from '@stoa/types';
	import StatusBadge from './StatusBadge.svelte';

	interface Props {
		href: string;
		title: string;
		summary: string;
		fieldLabel: string;
		status: ProjectStatus;
		statusLabel: string;
		ownerName: string;
		licenseLabel?: string;
		languageLabel?: string;
		lineageLabel?: string;
	}

	let {
		href,
		title,
		summary,
		fieldLabel,
		status,
		statusLabel,
		ownerName,
		licenseLabel,
		languageLabel,
		lineageLabel
	}: Props = $props();
</script>

<a
	{href}
	class="flex h-full flex-col gap-3 rounded-box border border-base-300 bg-base-100 p-5 no-underline transition-colors hover:border-primary focus-visible:outline-primary"
	data-testid="project-card"
>
	<div class="flex items-start justify-between gap-3">
		<p class="text-xs font-semibold tracking-wide text-secondary uppercase">{fieldLabel}</p>
		<StatusBadge {status} label={statusLabel} />
	</div>
	<h2 class="font-display text-2xl leading-tight">{title}</h2>
	<p class="line-clamp-4 flex-1 text-base-content/80">{summary}</p>
	<div class="flex flex-wrap items-center justify-between gap-2 text-sm">
		<p>{ownerName}</p>
		{#if licenseLabel || languageLabel || lineageLabel}
			<div class="flex flex-wrap gap-1.5">
				{#if lineageLabel}
					<span class="badge badge-outline badge-sm badge-secondary" data-testid="card-lineage"
						>{lineageLabel}</span
					>
				{/if}
				{#if licenseLabel}
					<span class="badge badge-outline badge-sm" data-testid="card-license">{licenseLabel}</span
					>
				{/if}
				{#if languageLabel}
					<span class="badge badge-ghost badge-sm" data-testid="card-language">{languageLabel}</span
					>
				{/if}
			</div>
		{/if}
	</div>
</a>
