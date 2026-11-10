/*
 * structure.ts: Studio's sidebar, and the rules that keep singletons single.
 *
 * A singleton has one document with a fixed ID, so it opens directly from the
 * sidebar instead of from a list. sanity.config.ts also removes singletons from
 * the "Create new" menu and stops them being deleted or duplicated.
 */

import { InfoOutlineIcon } from "@sanity/icons/InfoOutline";
import type { StructureResolver } from "sanity/structure";

import { INFORMATION_TITLE } from "./schemaTypes/information";

export const SINGLETON_TYPES = new Set(["information"]);

/** The only document actions a singleton gets: no delete, duplicate or unpublish. */
export const SINGLETON_ACTIONS = new Set(["publish", "discardChanges", "restore"]);

export const structure: StructureResolver = (S) =>
  S.list()
    .title("Indhold")
    .items([
      S.listItem()
        .title(INFORMATION_TITLE)
        .id("information")
        .icon(InfoOutlineIcon)
        .child(
          S.document().schemaType("information").documentId("information").title(INFORMATION_TITLE),
        ),
      S.divider(),
      ...S.documentTypeListItems().filter((item) => !SINGLETON_TYPES.has(item.getId() ?? "")),
    ]);
