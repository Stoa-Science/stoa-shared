<!-- packages/ui/src/lib/Shell.svelte -->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import PillarMark from './PillarMark.svelte';

	interface NavItem {
		href: string;
		label: string;
		testId: string;
		current: boolean;
	}

	interface Props {
		brand: string;
		homeHref: string;
		navLabel: string;
		skipLabel: string;
		items: NavItem[];
		privacyHref: string;
		privacyLabel: string;
		termsHref: string;
		termsLabel: string;
		signedIn: boolean;
		headerExtra?: Snippet;
		footerExtra?: Snippet;
		children: Snippet;
	}

	let {
		brand,
		homeHref,
		navLabel,
		skipLabel,
		items,
		privacyHref,
		privacyLabel,
		termsHref,
		termsLabel,
		signedIn,
		headerExtra,
		footerExtra,
		children
	}: Props = $props();

	const legalTarget = $derived(signedIn ? undefined : '_blank');
	const legalRel = $derived(signedIn ? undefined : 'noreferrer');
</script>

<a
	href="#content"
	class="bg-primary text-primary-content sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-20 focus:px-3 focus:py-2"
>
	{skipLabel}
</a>

<div class="bg-base-100 text-base-content min-h-screen">
	<header class="border-base-300 bg-base-100/90 sticky top-0 z-10 border-b backdrop-blur">
		<div class="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-3">
			<a
				href={homeHref}
				class="font-display flex items-center gap-2 text-2xl tracking-[-0.05em] no-underline"
				data-testid="brand"
			>
				<PillarMark class="h-6 w-4" />
				{brand}
			</a>
			<nav class="flex items-center gap-2" aria-label={navLabel}>
				{#each items as item (item.href)}
					<a
						href={item.href}
						class="btn btn-ghost btn-sm"
						aria-current={item.current ? 'page' : undefined}
						data-testid={item.testId}
					>
						{item.label}
					</a>
				{/each}
				{@render headerExtra?.()}
			</nav>
		</div>
	</header>

	<main id="content" class="mx-auto max-w-6xl px-5 py-10">
		{@render children()}
	</main>

	<footer class="text-base-content/45 mx-auto flex max-w-6xl flex-wrap items-center gap-4 px-5 py-8 text-sm">
		<a href={privacyHref} target={legalTarget} rel={legalRel} data-testid="footer-privacy">{privacyLabel}</a>
		<a href={termsHref} target={legalTarget} rel={legalRel} data-testid="footer-terms">{termsLabel}</a>
		{@render footerExtra?.()}
	</footer>
</div>
