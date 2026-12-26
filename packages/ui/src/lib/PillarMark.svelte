<!-- packages/ui/src/lib/PillarMark.svelte -->
<script lang="ts">
	interface Props {
		class?: string;
	}

	let { class: className = '' }: Props = $props();
</script>

<!-- The public mark: two short columns and a taller center column. -->
<svg class={className} viewBox="0 0 28 40" fill="currentColor" aria-hidden="true">
	<rect x="0" y="10" width="6" height="20" rx="2" opacity="0.45" />
	<rect x="11" y="0" width="6" height="40" rx="2" />
	<rect x="22" y="10" width="6" height="20" rx="2" opacity="0.45" />
</svg>
