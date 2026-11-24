# Erasmus+ World Map – Requirements (MoSCoW)

A digital world map for the Globalisation Department at Techcollege. It will run on a touchscreen outside the department's office, across from the canteen in the N corridor. For now the screen is on a mobile wall in the Media department.

The map shows all of the school's current Erasmus+ activities where they take place. Tapping an activity opens an info box with more details, and the user can close it again. All data comes from an API and is managed through a headless CMS (Sanity).

**Resources**

- Design draft (Adobe XD, inspiration only – not binding): <https://xd.adobe.com/view/053b0358-f66d-418c-ac9b-4f3bb7d412ac-5068/>
- Suggested data structure (drawSQL): <https://drawsql.app/teams/webudvikler-team-techcollege/diagrams/verdenskort-til-globaliseringsafdelingen>

---

## Must have

### Frontend

- The frontend is built in React
- A world map shows all current Erasmus+ activities
- Each activity is placed at its real location using latitude and longitude
- Tapping an activity opens an info box with more details about it
- The info box can be closed again
- A list of current news items
- Information about the school's Globalisation Office and Erasmus+
- The site states that it was made by a student from the Web Developer programme (Webudvikler)
- All content (activities, news, office info) is fetched from an API, with nothing hardcoded

### 2D / 3D map views

- The map can be shown both as a 3D globe and as a flat 2D map
- The 3D globe is the default view
- A toggle lets the user switch between the globe and the 2D map
- The switch is a smooth animated transition (the globe unfolds into the flat map and back), with no reload or jump
- Activity markers, the info box and zoom work the same in both views
- When the map resets after inactivity, it returns to the 3D globe

### Interactions

Everything is operated by touch. These are the gestures and actions the user must be able to perform:

- **Tap a pin** to open the info box for that location
- **Close the info box** by tapping its close button or anywhere on the map outside it
- **Drag** to rotate the globe (3D) or pan the map (2D)
- **Pinch** to zoom in and out, in both views, within set zoom limits
  - Fully zoomed out, the flat map fills the screen's width, so every country from east to west shows without panning. On a 16:9 screen the whole world shows, centred, with empty bands above and below. On a screen wider than the map's 2:1, the polar regions are trimmed instead and can be dragged into view
- **Flick** the globe or map and it glides to a stop instead of stopping dead
- **Zoom-aware dragging:** the further you zoom in, the slower the globe rotates per swipe, so the ground stays under the finger instead of jumping across continents
- **Tap the 2D / 3D toggle** to switch between the globe and the flat map
- **Tap to open** the news list and the information about the Globalisation Office and Erasmus+
- Drag and pinch only move the map, never the page: the browser's own page zoom, scrolling, text selection and long-press menu are disabled

### CMS & backend

- A Sanity CMS (Sanity Studio) is set up and adapted for the project
- Content model for **activities**
- Content model for **locations**, including coordinates (latitude and longitude)
- Content model for **educations**
- Content model for **news**
- Content model for **Erasmus+ office information**
- The Globalisation Office can create, read, update and delete (CRUD) activities in the CMS
- The Globalisation Office can create, read, update and delete (CRUD) locations in the CMS
- The Globalisation Office can create, read, update and delete (CRUD) educations in the CMS
- The Globalisation Office can create, read, update and delete (CRUD) news in the CMS
- The Globalisation Office can create, read, update and delete (CRUD) Erasmus+ office information in the CMS
- More than one user can be given admin access to the CMS

### Delivery

- The project is handed in as a link to my own GitHub repository

---

## Should have

### Frontend

- Info about Erasmus+ opens from an info icon in the top right corner, with the 2D/3D toggle just left of it
- **Danish and English:** a DA/EN slider alone in the top left corner switches the whole screen, interface and content, between Danish (the default) and English. It shows both, with a knob under the current one. The choice is remembered across reloads, and the idle reset doesn't change it
- **Regular refresh:** the screen reloads or re-fetches data on an interval so new content appears without anyone touching it
- **Idle reset:** if nobody touches the screen for a while after an activity has been opened, the info box closes and the map returns to its default view
- **Zoom / clustering:** when several activities share the same place, the user can zoom in or expand a cluster to pick one
  > **One thing to adapt:** supercluster thinks in map zoom levels (0 = whole world, ~16 = street level), the way flat web maps do. With the globe you'll translate the camera's distance from the globe into a zoom level, so it knows how zoomed in the user is. That only takes a small function.
- Coordinates are validated, so missing or invalid values don't crash the map or place markers wrong

### Map layers

Visual layers on top of the globe / map:

- **Location pins:** pins for every location with activities
- **Country borders:** lines between countries
- **Coastlines:** the outline of land against sea
- **Day/night cycle:** darkness on the night side of the Earth, with city lights
- **Clouds:** a cloud layer just above the surface
- **Atmosphere:** a soft glow around the edge of the globe (3D only)
- **Exchange arcs:** curved lines from Techcollege to each partner location
- **Labels:** country and city names
- **Stars:** a starry background behind the globe
- **Map style:** the look of the map, e.g. satellite, night lights or simple

The pins, borders, coastlines, labels, stars and latitude/longitude lines each have an on/off switch in the **dock**. It's folded into a plain layers icon in the middle of the bottom edge, so the screen stays calm: a tap opens the dock in the icon's place, and a touch anywhere outside it folds it back (as do Escape, the idle reset and 30 seconds left alone, though never while a finger is held on it or a mouse rests over it). The dock is a row of icons that magnifies the icon under the finger like the macOS Dock, with its neighbours a little smaller. Each icon shows the current state, like the iPhone's Control Center: a solid dark tile with the plain icon when on, a see-through tile with the dimmed, crossed-out (or locked) icon when off. The name above the magnified icon says what a tap does. On the flat map the stars and spin switches are left out, as there is nothing for them to act on. Which switches belong in the dock and which in the settings panel is still to be decided.

### CMS & backend

- The content model is based on the suggested drawSQL data structure

---

## Decisions

Settled questions about content and behaviour.

- **Upcoming activities:** activities with a start date in the future show on the map, marked "Upcoming". Only activities whose stop date has passed are left out.
- **Duration:** activities keep `duration_in_weeks`, as in the drawSQL data structure.
- **Follow the drawSQL diagram:** every table and column from the diagram exists in Sanity. Differences are only in how Sanity stores things: `id` is `_id`, foreign keys are references, latitude and longitude are one geopoint, the image join tables are arrays of images on the document, the uploaded file replaces `filename`, and text fields hold a Danish and an English version.
- **Address and zipcode:** in the location schema, as in the diagram, but optional. The info box doesn't show them.
- **Image title:** the image's `title` is also used as its alt text.
- **Inline images:** images stay arrays of photos on each document, not a separate image document type. Reusing a photo means entering its title and author again. Location and education stay references, because many activities share them and the map groups pins by location.
- **Sanity is the backend:** no custom backend or login system. Sanity's Content Lake is the API and database, Studio is the admin, and users are Sanity project members invited in sanity.io/manage. The map reads the public dataset without a token.
  - **Roles:** the Free plan only has Administrator and Viewer, so office editors are Administrators.
  - **Handover:** the project moves to a Sanity organization the school controls, with at least one school Administrator.
  - **School sign-off:** the school's IT/GDPR contact approves Sanity and a data processing agreement (databehandleraftale), and photos of students need consent.
  - **Backups:** `npx sanity dataset export` saves documents and images to a file.
- **Flat map edges:** pins don't fade at the screen edges on the flat map. Only the globe's horizon fades them.
