# Erasmus+ World Map – Studio

The Sanity Studio for the Erasmus+ World Map, where editors manage activities, news and office info. See the [root README](../README.md) for the project overview, setup and deployment.

How editors use it is in the [editor guide](EDITOR_GUIDE.md) (in Danish, for the Globalisation Office). The Studio isn't deployed yet: `npm run deploy` asks for a hostname the first time, and the guide's login address needs filling in then.

## Editors and access

There is no login system of our own: editors are members of the Sanity project, invited at [sanity.io/manage](https://www.sanity.io/manage) → the project → **Members**. Sanity handles the login, and only members can see or change content. The Free plan only has the Administrator and Viewer roles, so editors are Administrators. The map reads the public dataset without a token and can't write.

## Why the office info can't be created or deleted

The text about the Globalisation Office is a singleton: one document with the fixed ID `information`, opened straight from the top of the sidebar. [structure.ts](structure.ts) and [sanity.config.ts](sanity.config.ts) take it out of the "Create new" menu and remove delete, duplicate and unpublish, so there is never zero or more than one of it and the map always knows which text to show. The brief asks for the office info to be managed ("administrere"). Editing covers that, and its "Vis teksten" switch hides it without deleting it.

Locations and educations that an activity still uses can't be deleted either: activities hold strong references to them, so Sanity refuses the delete until the activities are changed or deleted. That keeps every pin on the map pointing at a real place.

## Backups

`npx sanity dataset export production production.tar.gz` saves every document and image to a file. `npx sanity dataset import` restores it.

## Scripts

| Command             | What it does                                                                                             |
| ------------------- | -------------------------------------------------------------------------------------------------------- |
| `npm run dev`       | Starts the Studio locally at `http://localhost:3333`                                                     |
| `npm run build`     | Builds the Studio for production                                                                         |
| `npm run deploy`    | Deploys the Studio to Sanity's hosting                                                                   |
| `npm run lint`      | Lints the code with Oxlint                                                                               |
| `npm run typegen`   | Extracts the schema and generates TypeScript types into `frontend/src/sanity/sanity.types.ts`            |
| `npm run seed:demo` | Builds the demo content (`seed/demo.mjs`) and imports it into the `demo` dataset, replacing what's there |
