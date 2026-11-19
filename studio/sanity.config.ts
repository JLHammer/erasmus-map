import { visionTool } from "@sanity/vision";
import { defineConfig, type WorkspaceOptions } from "sanity";
import { internationalizedArray } from "sanity-plugin-internationalized-array";
import { structureTool } from "sanity/structure";

import { DEFAULT_LANGUAGE, LANGUAGES } from "./lib/languages";
import { schemaTypes } from "./schemaTypes";
import { SINGLETON_ACTIONS, SINGLETON_TYPES, structure } from "./structure";

/** Settings shared by both workspaces. Each workspace adds its own name, title, path and dataset. */
const shared = {
  projectId: "bzdy5w94",

  plugins: [
    structureTool({ structure }),
    visionTool(),
    internationalizedArray({
      languages: LANGUAGES,
      // Every translated field starts with a Danish row, which can't be removed.
      defaultLanguages: [DEFAULT_LANGUAGE],
      fieldTypes: ["string", "text", "richText"],
    }),
  ],

  schema: {
    types: schemaTypes,
    // Singletons can't be created from the "Create new" menu.
    templates: (templates) =>
      templates.filter(({ schemaType }) => !SINGLETON_TYPES.has(schemaType)),
  },

  document: {
    actions: (actions, { schemaType }) =>
      SINGLETON_TYPES.has(schemaType)
        ? actions.filter(({ action }) => action && SINGLETON_ACTIONS.has(action))
        : actions,
  },
} satisfies Partial<WorkspaceOptions>;

export default defineConfig([
  {
    ...shared,
    name: "default",
    title: "erasmus-map",
    basePath: "/production",
    dataset: "production",
  },
  // Demo content for showing the map to others: real Techcollege activities plus invented ones.
  { ...shared, name: "demo", title: "erasmus-map (demo)", basePath: "/demo", dataset: "demo" },
]);
