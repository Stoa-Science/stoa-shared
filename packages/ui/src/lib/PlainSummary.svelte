<!-- packages/ui/src/lib/PlainSummary.svelte -->
<script lang="ts">
	interface Props {
		heading: string;
		body: string;
		empty: string;
		badgeLabel?: string | null;
		disclosure?: string | null;
		staleNote?: string | null;
		toggleLabel?: string | null;
		ontoggle?: () => void;
	}

	let {
		heading,
		body,
		empty,
		badgeLabel = null,
		disclosure = null,
		staleNote = null,
		toggleLabel = null,
		ontoggle
	}: Props = $props();
</script>

<section
	class="border-accent/50 bg-base-200/70 rounded-box border-l-4 px-5 py-4"
	data-testid="plain-summary"
>
	<div class="flex flex-wrap items-center justify-between gap-2">
		<div class="flex flex-wrap items-center gap-2">
			<h2 class="font-display text-xl">{heading}</h2>
			{#if badgeLabel}
				<span class="badge badge-outline badge-sm" data-testid="summary-translation-badge">
					{badgeLabel}
				</span>
			{/if}
		</div>
		{#if toggleLabel && ontoggle}
			<button
				type="button"
				class="btn btn-ghost btn-xs"
				data-testid="summary-translation-toggle"
				onclick={ontoggle}
			>
				{toggleLabel}
			</button>
		{/if}
	</div>
	{#if disclosure}
		<p class="mt-2 text-xs opacity-75" role="note" data-testid="summary-translation-disclosure">
			{disclosure}
		</p>
	{/if}
	{#if staleNote}
		<p class="mt-1 text-xs text-warning" role="note" data-testid="summary-translation-stale">
			{staleNote}
		</p>
	{/if}
	<p class="mt-2 text-lg leading-relaxed whitespace-pre-wrap">{body.trim() ? body : empty}</p>
</section>
