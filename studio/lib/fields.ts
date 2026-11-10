/*
 * fields.ts: fields and preview helpers that several document types share.
 *
 * Each document type words its own title and help text, so those stay arguments.
 * The field names, types and behaviour are fixed here, so the frontend's queries
 * can rely on them being the same everywhere.
 */

import { defineArrayMember, defineField } from "sanity";

/** The show/hide switch. On by default; off hides the document without deleting it. */
export function isActiveField(title: string, description: string) {
  return defineField({
    name: "isActive",
    title,
    description,
    type: "boolean",
    initialValue: true,
  });
}

/** A grid of photos (see photo.ts). */
export function imagesField() {
  return defineField({
    name: "images",
    title: "Billeder",
    type: "array",
    of: [defineArrayMember({ type: "photo" })],
    options: { layout: "grid" },
  });
}

/**
 * A list preview's subtitle: "Skjult" first when the document is switched off,
 * then the given parts, skipping empty ones, joined with " · ".
 */
export function previewSubtitle(isActive: boolean | undefined, ...parts: (string | undefined)[]) {
  return [isActive === false ? "Skjult" : undefined, ...parts].filter(Boolean).join(" · ");
}
