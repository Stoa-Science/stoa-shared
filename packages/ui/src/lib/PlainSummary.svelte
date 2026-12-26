<!-- packages/ui/src/lib/PlainSummary.svelte -->
<script lang="ts">
	interface Props {
		heading: string;
		body: string;
		empty: string;
	}

	let { heading, body, empty }: Props = $props();
</script>

<section class="border-accent/50 bg-base-200/70 rounded-box border-l-4 px-5 py-4" data-testid="plain-summary">
	<h2 class="font-display text-xl">{heading}</h2>
	<p class="mt-2 text-lg leading-relaxed whitespace-pre-wrap">{body.trim() ? body : empty}</p>
</section>
