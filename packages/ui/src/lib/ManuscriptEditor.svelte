<!-- packages/ui/src/lib/ManuscriptEditor.svelte -->
<script lang="ts">
	import type { PreviewBlock, PreviewInline } from './preview.ts';

	interface DatasetItem {
		name: string;
		sizeLabel: string;
	}

	interface Props {
		value: string;
		blocks: PreviewBlock[];
		editorLabel: string;
		previewLabel: string;
		datasetLabel: string;
		datasetHelp: string;
		attachLabel: string;
		datasets: DatasetItem[];
		onchange: (value: string) => void;
		onattach?: (file: File) => void;
		onrequestattach?: () => void;
	}

	let {
		value,
		blocks,
		editorLabel,
		previewLabel,
		datasetLabel,
		datasetHelp,
		attachLabel,
		datasets,
		onchange,
		onattach,
		onrequestattach
	}: Props = $props();

	function chooseFile(event: Event) {
		const input = event.currentTarget as HTMLInputElement;
		const file = input.files?.[0];
		if (file) onattach?.(file);
		input.value = '';
	}
</script>

<div class="grid gap-6 lg:grid-cols-2" data-testid="manuscript-editor">
	<label class="flex flex-col gap-2">
		<span class="font-semibold">{editorLabel}</span>
		<textarea
			class="textarea textarea-bordered min-h-80 font-mono text-sm"
			data-testid="manuscript-input"
			{value}
			oninput={(event) => onchange(event.currentTarget.value)}
		></textarea>
	</label>

	<section class="border-base-300 rounded-box min-h-80 border p-4" aria-label={previewLabel}>
		<p class="mb-3 text-sm font-semibold tracking-wide uppercase">{previewLabel}</p>
		<div class="prose max-w-none" data-testid="manuscript-preview">
			{#each blocks as block, index (index)}
				{#if block.type === 'heading'}
					{#if block.level === 1}
						<h2 class="font-display text-2xl">{@render inlines(block.inlines)}</h2>
					{:else if block.level === 2}
						<h3 class="font-display text-xl">{@render inlines(block.inlines)}</h3>
					{:else}
						<h4 class="font-display text-lg">{@render inlines(block.inlines)}</h4>
					{/if}
				{:else if block.type === 'paragraph'}
					<p>{@render inlines(block.inlines)}</p>
				{:else}
					<pre class="bg-base-200 overflow-x-auto rounded-box p-3 text-sm"><code>{block.text}</code></pre>
				{/if}
			{/each}
		</div>
	</section>

	<section class="border-base-300 rounded-box lg:col-span-2 border p-4" data-testid="dataset-drawer">
		<div class="flex flex-wrap items-center justify-between gap-3">
			<h2 class="font-display text-xl">{datasetLabel}</h2>
			{#if onrequestattach}
				<button class="btn btn-outline btn-sm" type="button" onclick={onrequestattach}>
					{attachLabel}
				</button>
			{:else}
				<label class="btn btn-outline btn-sm">
					{attachLabel}
					<input class="sr-only" type="file" data-testid="dataset-input" onchange={chooseFile} />
				</label>
			{/if}
		</div>
		<p class="text-base-content/70 mt-2 text-sm">{datasetHelp}</p>
		{#if datasets.length > 0}
			<ul class="mt-4 space-y-2">
				{#each datasets as dataset (dataset.name)}
					<li class="flex justify-between gap-3 text-sm">
						<span>{dataset.name}</span>
						<span>{dataset.sizeLabel}</span>
					</li>
				{/each}
			</ul>
		{/if}
	</section>
</div>

{#snippet inlines(parts: PreviewInline[])}
	{#each parts as part, index (index)}
		{#if part.kind === 'strong'}<strong>{part.text}</strong>{:else if part.kind === 'em'}<em>{part.text}</em>{:else}{part.text}{/if}
	{/each}
{/snippet}
