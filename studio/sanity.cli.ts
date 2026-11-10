import { defineCliConfig } from "sanity/cli";

export default defineCliConfig({
  api: {
    projectId: "bzdy5w94",
    dataset: "production",
  },
  deployment: {
    /**
     * Enable auto-updates for studios.
     * Learn more at https://www.sanity.io/docs/studio/latest-version-of-sanity#k47faf43faf56
     */
    autoUpdates: true,
  },
  /**
   * Sanity TypeGen: `npm run typegen` extracts the schema and generates
   * TypeScript types for the schemas and the GROQ queries used in frontend/.
   */
  typegen: {
    path: "../frontend/src/**/*.{ts,tsx}",
    schema: "schema.json",
    generates: "../frontend/src/sanity/sanity.types.ts",
    overloadClientMethods: true,
  },
});
