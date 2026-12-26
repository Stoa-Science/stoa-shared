// packages/ui/src/lib/preview.ts

/** A text run in the manuscript preview. Rendered as text, never as HTML. */
export interface PreviewInline {
  kind: "text" | "strong" | "em";
  text: string;
}

/** One block of the static manuscript preview. */
export type PreviewBlock =
  | { type: "heading"; level: 1 | 2 | 3; inlines: PreviewInline[] }
  | { type: "paragraph"; inlines: PreviewInline[] }
  | { type: "code"; text: string };
