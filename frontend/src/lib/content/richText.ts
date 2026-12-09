/*
 * richText.ts: rich text (Portable Text) as plain text, e.g. for a short excerpt.
 */

/** Just the shape read here, so any Portable Text fits, whatever its styles. */
interface TextBlock {
  _type: string;
  children?: readonly { text?: string }[];
}

/** The text of every text block, one block after another with a space between. */
export function plainText(blocks: readonly TextBlock[] | null | undefined) {
  return (blocks ?? [])
    .filter((block) => block._type === "block")
    .map((block) => (block.children ?? []).map((span) => span.text ?? "").join(""))
    .filter((text) => text.trim() !== "")
    .join(" ");
}
