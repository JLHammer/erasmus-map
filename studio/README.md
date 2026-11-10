# Erasmus+ World Map – Studio

The Sanity Studio for the Erasmus+ World Map, where editors manage activities, news and office info. See the [root README](../README.md) for the project overview, setup and deployment.

## Scripts

| Command             | What it does                                                                                             |
| ------------------- | -------------------------------------------------------------------------------------------------------- |
| `npm run dev`       | Starts the Studio locally at `http://localhost:3333`                                                     |
| `npm run build`     | Builds the Studio for production                                                                         |
| `npm run deploy`    | Deploys the Studio to Sanity's hosting                                                                   |
| `npm run lint`      | Lints the code with Oxlint                                                                               |
| `npm run typegen`   | Extracts the schema and generates TypeScript types into `frontend/src/sanity/sanity.types.ts`            |
| `npm run seed:demo` | Builds the demo content (`seed/demo.mjs`) and imports it into the `demo` dataset, replacing what's there |
