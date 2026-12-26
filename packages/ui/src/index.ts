// packages/ui/src/index.ts

export { default as Shell } from "./lib/Shell.svelte";
export { default as PillarMark } from "./lib/PillarMark.svelte";
export { default as ProjectCard } from "./lib/ProjectCard.svelte";
export { default as StatusBadge } from "./lib/StatusBadge.svelte";
export { default as PlainSummary } from "./lib/PlainSummary.svelte";
export { default as ManuscriptEditor } from "./lib/ManuscriptEditor.svelte";
export type { PreviewBlock, PreviewInline } from "./lib/preview.ts";
export { renderManuscript } from "./lib/render.ts";
export { focus } from "./lib/focus.ts";
export { formatDatasetSize } from "./lib/format.ts";
export {
	SharedAuthStore,
	type AuthSessionLike,
	type SignInProvider,
	type StoaOAuthProvider,
	type SupabaseAuthLike
} from "./lib/auth.svelte.ts";
