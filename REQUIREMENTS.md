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
- **Drag** to rotate the globe (3D) or pan the map (2D). The flat map stops at its left and right edges, unless **Endless 2D map** is on (an advanced setting, off by default): then it can be dragged all the way round the earth
- **Pinch** to zoom in and out, in both views, within set zoom limits
  - Fully zoomed out, the flat map fills the screen's width, so every country from east to west shows without panning. On a 16:9 screen the whole world shows, centred, with empty bands above and below. On a screen wider than the map's 2:1, the polar regions are trimmed instead and can be dragged into view
- **Flick** the globe or map and it glides to a stop instead of stopping dead
- **Zoom-aware dragging:** the further you zoom in, the slower the globe rotates per swipe, so the ground stays under the finger instead of jumping across continents
- **Tap the 2D / 3D toggle** to switch between the globe and the flat map, or drag its knob across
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

- Info about Erasmus+ opens from an info icon in the top right corner, with the 2D/3D toggle (a map icon for 2D, an earth icon for 3D) just left of it
- **Danish and English:** a DA/EN slider alone in the top left corner switches the whole screen, interface and content, between Danish (the default) and English. It shows both, with a knob under the current one; tap the other one or drag the knob across. The choice is remembered across reloads, and the idle reset doesn't change it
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
- **Labels:** country and city names. A country's name stands in the middle of the country. Where the country's own pins cover that spot, it's written under one of its pins or clusters instead (never under a cluster that holds several countries), until the city names take over under the pins
- **Stars:** a starry background behind the globe
- **Sun and moon** (3D only): behind the globe where they really are right now, the moon in its real phase. They're drawn about five times too big, as at their real size they'd be 12 pixels wide. Eclipses aren't shown: they're rare in school hours, and the discs' size would show false ones, so the new moon fades out near the sun instead
- **Map style:** the look of the map, e.g. satellite, night lights or simple

There are two **docks**, one centred on each side edge and mirroring each other. The pins, borders, coastlines, labels, stars, sun, moon and latitude/longitude lines each have an on/off switch in the right dock, the map's layers. The left dock holds the idle spin's switch, with room for more switches that aren't layers. Each dock is folded into a plain icon on its edge (layers on the right, move on the left), so the screen stays calm: a tap opens the dock in the icon's place. Both can be open at once, so switches in both can be used; a touch on either dock or icon leaves them open, and a touch anywhere else folds both back (as do Escape, the idle reset and 30 seconds left alone, though never while a finger is held on one or a mouse rests over one). The panels on a dock's side cover it, and opening one closes that dock. A dock is a column of icons that magnifies the icon under the finger like the macOS Dock, with its neighbours a little smaller; the icons stay against the screen's edge and grow towards the middle. Each switch has one icon, and its tile shows the current state, like the iPhone's Control Center: dark with a white icon when on, grey with a dimmed icon when off. Magnifying only changes an icon's size, never its colours. The name beside the magnified icon, on the side towards the middle of the screen, says what a tap does. A layer fades in over 0.2 seconds and out over 0.15, starting right at the tap (the idle spin starts and stops without a fade), and with "Reduce motion" on in the settings it cuts. On the flat map the stars, sun, moon and spin switches are left out, as there is nothing for them to act on, so the left dock and its icon are gone there. Which switches belong in the dock and which in the settings panel is still to be decided.

An **accessibility button** sits next to the settings gear, so people who need it find it straight away: a visitor at the public screen can't reach the system's own accessibility settings. Its panel has **Reduce motion**, so nothing on the screen moves unless a finger moves it. There's no idle spin (its switch in the dock is disabled, and its label says to turn "Reduce motion" off), the map doesn't glide after a flick or fly to a place but jumps there, the 2D/3D switch is a cut with a short fade, layers come and go without fading, the dock doesn't magnify, buttons dim instead of pressing in, and photos don't snap into place. It starts at the system's own reduced-motion setting, so it's off by default where the system doesn't ask for it, and the switch can override that either way. Like the other settings it stays on over a reload and the idle reset, until someone switches it off.

### CMS & backend

- The content model is based on the suggested drawSQL data structure

---

## Extra ideas

Techniques from the [Three.js Journey lessons](https://threejs-journey.com/lessons) and the [geospatial Three.js article](https://www.intelligentgraphicandcode.com/development/threejs-interfaces/geospatial) that fit this project. They're not required, and each one gets a short plan before it's built.

- **Loading screen** (lesson 47, Intro and loading progress): a short themed loading screen that fades into the map once the textures and lines have loaded (about 10 MB), so the stars and globe don't pop in one by one. It shows after every reload, including the nightly one
- **Performance check** (lesson 46, Performance tips, and the geospatial article): measure draw calls, GPU time and memory on the real touchscreen (the specs readout in debug mode, with the profile build: see [`frontend/README.md`](frontend/README.md)) and fix what's slow. Each pin is its own mesh today, so one fix is drawing all pins in one call with an `InstancedMesh`, hiding a pin by scaling it to zero instead of rebuilding the mesh. That's only worth it if the number of locations grows a lot
- **Arc direction** (geospatial article): the exchange arcs under Map layers show which way the exchange goes, with a dash pattern or small dots moving from Techcollege out to the partner. They stand still when the screen asks for reduced motion
- **Slow spin when idle** (geospatial article, built): 30 seconds after the last touch on the screen, the globe turns slowly west to east at a steady speed (one turn every two minutes) to draw people in, and stops dead at the next touch. Switching it on in the dock starts it at once. The dock's switches work on their own: touching them doesn't count as a touch, so they don't stop the spin. It starts from wherever the visitor left the globe, keeps that latitude, and stays where it got to when it stops. It waits on the flat map, while a location is expanded and while anything flies or glides, and it stands still with reduced motion. The dock's earth-lock switch turns it off. Once the idle reset is wired up, the spin should start after it, so the globe turns from Aalborg
- **Ocean glint and clouds** (lesson 38, Earth, and the three.js [TSL Earth example](https://threejs.org/examples/webgpu_tsl_earth.html) built on it): one extra texture holds both a water mask and the cloud cover, in separate colour channels. The example's version is Solar System Scope data like our day and night maps, so it goes in the README credits the same way. Being a third map texture, it's also the point to switch all map textures to compressed KTX2, to keep GPU memory down on the always-on screen
  - **Ocean glint:** the sun reflects off the oceans on the day side of the globe, at the real sun's position. It fades out as the globe unfolds, like the atmosphere
  - **Clouds:** a guide for the cloud layer under Map layers. The example paints the clouds onto the map instead of a separate shell above it, which is cheaper and keeps working on the flat map. The clouds are one fixed picture, not live weather, and they cover countries, so they get an on/off switch in the dock or the settings panel
- **Tuning sliders** (lesson 57, Debug): live sliders for the atmosphere, night and twilight values (e.g. with Leva), in debug mode only, to tune the look without editing code
- **Read more** (needs a talk with the Globalisation Office first): a "Read more" link at the bottom of the info box, with lucide's `ExternalLink` icon, to the activity's own page on techcollege.dk. Activities without their own page, like the invented demo ones, would point to the International page ([DA](https://techcollege.dk/international/) / [EN](https://en.techcollege.dk/international/)), which has the Erasmus+ section. It needs a link field on activities, which isn't in the drawSQL diagram. On the touchscreen a plain link leads away from the map with no way back, so we lean towards a QR code that people scan with their phone. Which one is right depends on the Office: should the screen hold the full information about each activity, or only a short version that points to techcollege.dk for the rest?
- **Glow on lights** (lessons 45 and 63, Post-processing): a slight bloom on the city lights and pins, only if the performance check shows the screen has power to spare, and without changing the theme colours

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
