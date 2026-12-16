# Erasmus+ World Map – Requirements

A digital world map for the Globalisation Department at Techcollege. It will run on a touchscreen outside the department's office, across from the canteen in the N corridor. For now the screen is on a mobile wall in the Media department.

The map shows all of the school's current Erasmus+ activities where they take place. Tapping an activity opens an activity panel with more details, and the user can close it again. All data comes from an API and is managed through a headless CMS (Sanity).

**Resources**

- Design draft (Adobe XD, inspiration only – not binding): <https://xd.adobe.com/view/053b0358-f66d-418c-ac9b-4f3bb7d412ac-5068/>
- Suggested data structure (drawSQL): <https://drawsql.app/teams/webudvikler-team-techcollege/diagrams/verdenskort-til-globaliseringsafdelingen>

---

## Required by the brief

What the assignment itself asks for. The project doesn't meet the brief unless all of this works.

### Frontend

- The frontend is built in React
- A world map shows all of the school's current Erasmus+ activities, where they take place
- Tapping an activity opens an activity panel with more details about it
- The activity panel can be closed again
- A list of current news items
- Information about the school's Globalisation Office and Erasmus+ (the brief suggests an info icon in the top right corner)
- The site states that it was made by a student from the Web Developer programme (Webudvikler)
- All content (activities, news, office info) is fetched from an API, with nothing hardcoded

### CMS & backend

- A CMS is set up and adapted for the project (the brief suggests Contentful)
- More than one user can be given admin access to the CMS
- The Globalisation Office can create, read, update and delete (CRUD) news in the CMS
- The Globalisation Office can create, read, update and delete (CRUD) activities in the CMS
- The Globalisation Office can manage (edit, and show or hide) the Erasmus+ office information in the CMS. The brief says "administrere", and there is one office text, so it's a singleton that can't be created twice or deleted (see [`studio/README.md`](studio/README.md))

### To solve

The brief asks us to think about how to solve these four. How they're solved in detail is under Own requirements.

- **Regular refresh:** the screen reloads or re-fetches data so new content appears without anyone touching it
- **Idle reset:** if a user leaves the screen after opening an activity, the activity panel closes and the map returns to its default view
- **Zoom for shared places:** when several activities share the same place, the user can zoom in or expand a cluster to pick one
  > **One thing to adapt:** supercluster thinks in map zoom levels (0 = whole world, ~16 = street level), the way flat web maps do. With the globe you'll translate the camera's distance from the globe into a zoom level, so it knows how zoomed in the user is. That only takes a small function.
- **Latitude and longitude:** each activity is placed at its real location using latitude and longitude, and coordinates are validated, so missing or invalid values don't crash the map or place markers wrong

---

## Own requirements (MoSCoW)

What this project adds on top of the brief, in priority order.

### Must have

#### 2D / 3D map views

- The map can be shown both as a 3D globe and as a flat 2D map
- The 3D globe is the default view
- A toggle lets the user switch between the globe and the 2D map
- The switch is a smooth animated transition (the globe unfolds into the flat map and back), with no reload or jump
- Activity markers, the activity panel and zoom work the same in both views
- When the map resets after inactivity, it returns to the 3D globe

#### Interactions

Everything is operated by touch. Besides tapping a pin and closing its activity panel, these are the gestures and actions the user must be able to perform:

- **Close the activity panel** by tapping anywhere on the map outside it, as well as with its close button
- **Close the information, settings, accessibility and credits panels** the same way, by tapping the map, as well as with their own buttons. The news drawer stays open
- **Drag** to rotate the globe (3D) or pan the map (2D). The flat map stops at its left and right edges, unless **Endless 2D map** is on (an advanced setting, off by default): then it can be dragged all the way round the earth
- **Pinch** to zoom in and out, in both views, within set zoom limits
  - Fully zoomed out, the flat map fills the screen's width, so every country from east to west shows without panning. On a 16:9 screen the whole world shows, centred, with empty bands above and below. On a screen wider than the map's 2:1, the polar regions are trimmed instead and can be dragged into view
- **Tap the + and − zoom buttons** (bottom centre) to zoom one step in or out, or hold one down to zoom smoothly until you let go, for anyone who can't pinch (WCAG 2.5.1, Pointer Gestures). A button greys out at its zoom limit
- **Reset the zoom** with the button between − and +: the map glides back to the default zoom over the spot it shows (with "Reduce motion" on it jumps there). It greys out at the default zoom, and like the other zoom buttons it doesn't stop the idle spin
- **Flick** the globe or map and it glides to a stop instead of stopping dead
- **Zoom-aware dragging:** the further you zoom in, the slower the globe rotates per swipe, so the ground stays under the finger instead of jumping across continents
- **Tap the 2D / 3D toggle** to switch between the globe and the flat map, or drag its knob across
- **Tap to open** the news list and the information about the Globalisation Office and Erasmus+
- Drag and pinch only move the map, never the page: the browser's own page zoom, scrolling, text selection and long-press menu are disabled

#### CMS & backend

- The CMS is Sanity (Sanity Studio)
- Content models for **activities**, **news** and **Erasmus+ office information**
- Content model for **locations**, including coordinates (latitude and longitude), from the drawSQL structure
- Content model for **educations**, from the drawSQL structure
- The Globalisation Office can create, read, update and delete (CRUD) locations in the CMS
- The Globalisation Office can create, read, update and delete (CRUD) educations in the CMS

#### Delivery

- The project is handed in as a link to my own GitHub repository

### Should have

#### Frontend

- Info about Erasmus+ opens from an info icon in the top right corner, as the brief suggests, with the 2D/3D toggle (a map icon for 2D, an earth icon for 3D) just left of it
- **Danish and English:** a DA/EN toggle alone in the top left corner switches the whole screen, interface and content, between Danish (the default) and English. It shows both, with a knob under the current one; tap the other one or drag the knob across. The choice is remembered across reloads, and the idle reset doesn't change it
- **Idle reset in detail** (the brief's idle reset): it comes three minutes after the last touch, once, and puts the panels back as the screen starts: the news list open, every other panel and both docks closed, and nothing expanded. The globe doesn't fly home: it stays over the spot where the visitor left it, back at the default zoom. From the flat map it folds back into the globe over the same spot. The sky calendar closes and the sky goes back to the real time. The idle spin is switched back on if a visitor switched it off, and carries on from there. It waits while an open dock closes by itself. It's always on in production; the debug panel can pause it while developing
- **Nightly reload** (part of the brief's regular refresh): the page reloads once a night at 04:00, as soon as nobody has touched the screen for three minutes, and only when the server answers
- **Map status:** when the map has no pins, one line centred over it, just below the corner buttons, says why: "Kunne ikke hente indholdet. Prøver igen…" when the activities can't be loaded (from the first failed try, and also while the browser is offline), or "Ingen aktiviteter lige nu" when there are none. It goes away by itself once activities load: content that never loaded is tried again every 30 seconds, and as soon as the browser is back online. A failed refresh after they've loaded says nothing, as the last activities stay on the map. Screen readers announce it; touches go through it to the map

#### Map layers

Visual layers on top of the globe / map:

- **Location pins:** pins for every location with activities
- **Country borders:** lines between countries
- **Coastlines:** the outline of land against sea
- **Day/night cycle:** darkness on the night side of the Earth, with city lights
- **Clouds:** clouds painted onto the map's surface, so they're always under the pins, names and lines and never cover them. They're one fixed picture, not today's weather
- **Atmosphere:** a soft glow around the edge of the globe (3D only)
- **Exchange arcs:** curved lines from Techcollege to each partner location
- **Labels:** country and city names. A country's name stands in the middle of the country. Where the country's own pins cover that spot, it's written under one of its pins or clusters instead (never under a cluster that holds several countries), until the city names take over under the pins
- **Stars:** a starry background behind the globe
- **Scale bar:** an atlas-style ruler, off by default. Its four blocks are filled and hollow by turns, labelled with bare numbers at 0, the middle and the end ("0 250 500"), with "km" once at the ruler's end, and it shows the longest round length (1, 2 or 5 × 10ⁿ km) that fits in 140 pixels (80 on a screen narrower than 1600 pixels, so even at its longest it keeps clear of the zoom pill with the news drawer open). Lying flat, a grip comes first, then the ruler with "km" after its end, and after a divider its flip and reset buttons at the end, like the zoom pill's; the bar is as long as its ruler, so its buttons move along with the ruler's end as the map zooms. Standing upright, the grip is on top, the ruler runs up from 0 to "km" above its top end, with the numbers beside it, so the bar stays thin, and the two buttons sit side by side at the bottom; the bar is as tall as its ruler and grows upwards, so its buttons stay put there too. When the ruler is too short for three labels, lying flat or upright, the middle one is left out. It starts lying flat just right of the © button, and its flip button stands it upright in its own corner above the © button, and back. A visitor can drag it anywhere on the screen (it stays inside the margins); away from its corner the flip turns it about the flip button, which stays under the finger. The reset button puts it back in the corner for the way it lies, with a short glide, and is dimmed while it's there. The idle reset, switching it off and a reload lay it flat in its first corner. On the globe it measures at the screen centre, wherever it is: further out the ground is seen at an angle, with no one scale. On the flat map, lying flat, it measures east–west at the latitude it lies on: the map stretches longitude more the further north, so dragged north the same km take up more of the screen. Upright it measures north–south, which the flat map doesn't stretch, so it's the same everywhere: flipping it shows the difference. It's in km only: even zoomed all the way in, far north on the flat map, it covers about 10 km, so metres are never needed. Its labels are the body size on the kiosk's wide screen. In its corner it slides out beside the news drawer, and the names make room for it wherever it is. It's part of the map, drawn under every other control and panel. A touch or a drag on it stays on it, as on a button: it doesn't drag the map or stop the idle spin. The mouse wheel or a trackpad pinch over it still zooms the map, as beside it, for development on a desktop.
- **Sun and moon** (3D only): behind the globe where they really are right now, the moon in its real phase. They're drawn about five times too big, as at their real size they'd be 12 pixels wide. Eclipses aren't shown: they're rare in school hours, and the discs' size would show false ones, so the new moon fades out near the sun instead

There are two **docks**, one centred on each side edge and mirroring each other, with an on/off switch for each of the map's layers. The left dock, "The map", holds what people drew onto the earth: the pins, names, borders, coastlines, latitude/longitude lines and the scale bar. The right dock, "Sky and nature", holds what nature and the clock decide: the clouds, climate zones, sun-time lines, sun, moon and stars. Each dock is folded into a plain icon on its edge (layers on the left, a sun behind a cloud on the right), so the screen stays calm: a tap opens the dock in the icon's place. Both can be open at once, so switches in both can be used; a touch on either dock or icon leaves them open, and a touch anywhere else folds both back (as do Escape, the idle reset and 30 seconds left alone, though never while a finger is held on one or a mouse rests over one). The panels on a dock's side cover it, and opening one closes that dock. A dock is a column of icons that magnifies the icon under the finger like the macOS Dock, with its neighbours a little smaller; the icons stay against the screen's edge and grow towards the middle. Each switch has one icon, and its tile shows the current state, like the iPhone's Control Center: dark with a white icon when on, grey with a dimmed icon when off. Magnifying only changes an icon's size, never its colours. The name beside the magnified icon, on the side towards the middle of the screen, says what a tap does. A layer fades in over 0.2 seconds and out over 0.15, starting right at the tap (the idle spin starts and stops without a fade), and with "Reduce motion" on in the settings it cuts. On the flat map the stars, sun and moon switches are left out, as there is nothing for them to act on. Which switches belong in the dock and which in the settings panel is still to be decided.

An **accessibility button** sits next to the settings gear, so people who need it find it straight away: a visitor at the public screen can't reach the system's own accessibility settings. Its panel has **Reduce motion**, so nothing on the screen moves unless a finger moves it. There's no idle spin (its button in the zoom pill is disabled, and a tap on it says to turn "Reduce motion" off), the map doesn't glide after a flick or fly to a place but jumps there, the 2D/3D switch is a cut with a short fade, layers come and go without fading, the dock doesn't magnify, buttons dim instead of pressing in, and photos don't snap into place. It starts at the system's own reduced-motion setting, so it's off by default where the system doesn't ask for it, and the switch can override that either way. Like the other settings it stays on over a reload and the idle reset, until someone switches it off.

#### CMS & backend

- The content model is based on the suggested drawSQL data structure

### Could have: extra ideas

Techniques from the [Three.js Journey lessons](https://threejs-journey.com/lessons) and the [geospatial Three.js article](https://www.intelligentgraphicandcode.com/development/threejs-interfaces/geospatial), and ideas from [God's Eye View](https://godseyeview.ai/), that fit this project. They're not required, and each one gets a short plan before it's built.

- **Loading screen** (lesson 47, Intro and loading progress): a short themed loading screen that fades into the map once the textures and lines have loaded (about 10 MB), so the stars and globe don't pop in one by one. It shows after every reload, including the nightly one
- **Performance check** (lesson 46, Performance tips, and the geospatial article): measure draw calls, GPU time and memory on the real touchscreen (the specs readout in debug mode, with the profile build: see [`frontend/README.md`](frontend/README.md)) and fix what's slow. Each pin is its own mesh today, so one fix is drawing all pins in one call with an `InstancedMesh`, hiding a pin by scaling it to zero instead of rebuilding the mesh. That's only worth it if the number of locations grows a lot
- **Arc direction** (geospatial article, God's Eye View): the exchange arcs under Map layers show which way the exchange goes, with a dash pattern, small dots or a bright head with a fading tail moving from Techcollege out to the partner. To keep the screen calm, it could move on the selected activity's arc only. They stand still when "Reduce motion" is on in the settings
- **Slow spin when idle** (geospatial article, built): 10 seconds after the last touch on the map itself, the globe turns slowly west to east at a steady speed (one turn every two minutes) to draw people in, and stops dead at the next touch on the map. Its switch is a button at the end of the zoom pill, on the globe only: the earth with a lock while it spins, the spin's own icon while it doesn't, with what a tap does shown above it under a mouse or at keyboard focus. It follows whether the globe turns right now, not the setting, so in the wait after a touch on the map it offers to turn the Earth, and one tap does. Switching it on starts it at once, and a tap on it while a location is expanded collapses it and starts the spin. Only the map stops it: buttons, toggles, the zoom buttons, the docks, the sky calendar and the panels never do (though they still count as use for the idle reset). Nor does a touch that closes something: the one that folds the docks or the sky calendar away (a tap anywhere outside them while one is open), or a tap on the map that closes the information, settings, accessibility or credits panel. The next touch on the map stops it, unless that first touch drags or pinches the map. Letting go of the 2D/3D toggle on the other view switches the view, and the map unfolds from where the globe had turned to; back on the globe it carries on straight away. It starts from wherever the visitor left the globe and stays where it got to when it stops. Over the first 10 seconds its latitude eases to where the sun passes just above the globe on every turn, from about 43° N in December to 3° S in June: from Aalborg's latitude the sun and moon are never on the screen. The globe stays upright and turns straight sideways. It waits on the flat map, while a location is expanded and while anything flies or glides, and it stands still with "Reduce motion" on in the settings. The spin button turns it off. When the idle reset has something to put back, the spin carries on from Aalborg after it
- **Clock** (built): a digital clock at the top centre, above the globe, always on show, with the real time in large figures and the short weekday and date beside it ("14.32 tors. d. 3. dec." in Danish, "14:32 Thu 3 Dec" in English, following the DA/EN toggle). It turns over on the minute, without seconds or animation, and always shows the real time, never the sky calendar's; only the date beside it changes to the sky's while a moment is picked. It's the sky calendar's button too: a tap on it opens the calendar
- **Sky calendar** (built): the clock at the top centre, above the globe, unfolds into a month of days, a time-of-day slider from 00:00 to 24:00 in quarter hours, and a "Now" button beside them. The sun, moon, stars, day and night and the idle spin's latitude then show the picked moment, and time runs on from it at the normal speed, so visitors can see midsummer, midwinter or a full moon without waiting for them. While the sky isn't at the real time, the clock's button shows the picked date in place of today's; the clock itself keeps the real time, and the picked time of day shows on the calendar's slider. "Now" puts the sky back to the real time and is greyed out while it already shows it. Only the sky moves: the activities, the news and the timers keep the real time. The calendar follows the DA/EN toggle, closes on its button, Escape or a touch outside it, and the idle reset closes it and puts the sky back to now
- **Sun-time lines** (built): a layer in the right dock, off by default, with a line for every hour of local sun time: 12:00 where the sun is at its highest right now, and an hour later every 15° east. It's the time the sun itself tells, not anyone's clock time, so it follows no countries, borders or summer time and has nothing political in it (real clock times belong to the "Local time" idea). The lines follow the sun's real position, equation of time included, so they move with the sky calendar too. They move 15° an hour, too slowly to see, so "Reduce motion" leaves them be. The noon line is drawn stronger, and each line has its hour beside it ("13.00" in Danish, "13:00" in English, as the sky calendar writes times), in a row that follows a line of latitude, so it curves with the globe while the hours themselves stay level. On the globe the row crosses the middle of the view a little under the screen's middle, where the lines are spread out and people look, and on the flat map it's a strip along the bottom, like a printed world map's. As the map unfolds, the row slides down and straightens out. An hour shows as soon as its line comes over the horizon at the row, and only there, so none jumps in from the top or bottom as the globe turns. The hours make room for the buttons, panels and pins, and the names make room for them. Near the globe's edge, where the lines bunch up, the hours that don't fit are left out. Near a pole, where all the lines meet, the row moves towards the equator until the hours have room, so looking down on a pole they make a ring round it. The zones between the lines aren't colour coded: day and night already show the sun's angle, and fills would cover the map. Faint stripes on every other hour could come later if the lines turn out hard to follow on the screen
- **Guided tour when idle** (God's Eye View): when nobody has used the screen for a while, the globe flies to a few of the current activities in turn and shows each one's title, city and dates for a moment, so people passing by see what the map is about without touching it. Any touch stops it. It comes after the idle reset, and how it shares the idle time with the slow spin is to be decided. With "Reduce motion" on there's no tour
- **Activity list with a filter** (God's Eye View): a list of all current activities that can be narrowed down to one education, so a student can find their own without hunting for pins. A tap on one flies the map to its pin and opens its activity panel (with "Reduce motion" on it jumps there), and the filter hides the other pins. It could also give keyboard users a way to the activities, as no pin can be focused today. It needs no new fields, as every activity has an education. Where it lives on the screen is to be decided
- **Local time** (God's Eye View): the activity panel shows what time it is at the activity's location right now, which ties in with the day and night sides of the map. The time zone is looked up from the location's coordinates, without an outside service, so the CMS needs no new field
- **Ocean glint and clouds** (lesson 38, Earth, and the three.js [TSL Earth example](https://threejs.org/examples/webgpu_tsl_earth.html) built on it): one extra texture holds a water mask, the cloud cover and the height of the land, in separate colour channels. The example's version is Solar System Scope data like our day and night maps, so it goes in the README credits the same way. Being a third map texture, it's also the point to switch all map textures to compressed KTX2, to keep GPU memory down on the always-on screen. The extra texture holds numbers, not colours, so it's loaded and converted as linear instead of sRGB, and 4096×2048 is enough for it
  - **Ocean glint:** the sun reflects off the oceans on the day side of the globe, at the real sun's position. It fades out as the globe unfolds, like the atmosphere, and doesn't shine through clouds. Its brightness is capped, so it doesn't turn into a flat white spot. The mask is the surface's roughness (the green channel), dark on water and bright on land, as the ocean brightness slider already uses it
  - **Clouds** (built): the cloud layer under Map layers, from the texture's blue channel (its red holds the height, its green the roughness). As in the example, the clouds are painted onto the map instead of a separate shell above it, which is cheaper, keeps working on the flat map, and keeps them under the pins, names and lines: nothing a visitor taps or reads is ever covered by a cloud. The clouds are one fixed picture, not live weather, and nothing moves them. They have an on/off switch in the right dock, on by default, which fades like the other layers. The credits say they're a fixed picture too, so nobody takes them for today's weather. A threshold leaves out the thinnest clouds and the rest stay partly see-through (55% at the thickest), so the countries show. They thin out to a quarter on the night side, so they don't cover the city lights, fade out as the map is zoomed in close, where people want to read a place, and are a little lighter on the flat map. The look is set in `frontend/src/lib/map/clouds.ts`. The texture is still a JPEG: the switch to KTX2 is left for its own step
  - **Mountain relief:** the height shades the mountains near the line between day and night, where the sun is low, so ranges like the Alps and Andes stand out. It needs extra texture lookups for every pixel, so it goes through the performance check before it stays
- **Climate zones** (built): a layer in the right dock, off by default, that colours the map by latitude, hot at the equator and cold at the poles, so the tropics, the temperate belts and the polar regions show at a glance. It colours the map rather than painting over it: each spot keeps its brightness and takes its zone's hue, so land and sea stay readable and the night side stays dark, with the colour halved there so the city lights stay clear. The zones meet at the tropics and the polar circles in a narrow blend, and those four lines are drawn faintly while the layer is on. Each zone is named on the map in italic capitals tinted towards its colour, so the names don't read as countries. Inside each zone the colour follows the season at the sky calendar's time: in June the hottest red sits on the Tropic of Cancer and the northern belts are warmer, in December the other way round, while the borders stay put. It shows the sun's share of the year, not measured temperatures. The look is set in `frontend/src/lib/map/heatmap.ts` (the setting is still called `heatmap`)
- **Sunrise behind the globe** (lesson 38, Earth, inspired by its lens flares): the atmosphere's halo brightens where the sun is close behind the globe's edge, like a sunrise seen from orbit. The halo already knows the sun's direction, so it costs almost nothing, and the idle spin shows it on every turn
- **Warm twilight on the ground** (lesson 38, Earth): a faint orange tint along the line between day and night, on the globe and the flat map. Today the dusk colour only shows in the haze at the globe's edge and in the halo. It stays weak, so the map is easy to read
- **Tuning sliders** (lesson 57, Debug): live sliders for the atmosphere, night and twilight values (e.g. with Leva), in debug mode only, to tune the look without editing code
- **Read more** (needs a talk with the Globalisation Office first): a "Read more" link at the bottom of the activity panel, with lucide's `ExternalLink` icon, to the activity's own page on techcollege.dk. Activities without their own page, like the invented demo ones, would point to the International page ([DA](https://techcollege.dk/international/) / [EN](https://en.techcollege.dk/international/)), which has the Erasmus+ section. It needs a link field on activities, which isn't in the drawSQL diagram. On the touchscreen a plain link leads away from the map with no way back, so we lean towards a QR code that people scan with their phone. The code could also open the same activity on this map instead (God's Eye View shares its views as links), which needs no link field but an address for each activity and a layout that works on a phone. Which one is right depends on the Office: should the screen hold the full information about each activity, or only a short version that points to techcollege.dk for the rest?
- **Links to a place** (website only): the address follows what's open, e.g. `?location=…` for an expanded place and its activity, so a website visitor can share a link to an activity, and a refresh opens the same place again. A link opened from outside flies the map there. The kiosk has no address bar and starts clean after every reload, so it ignores them
- **Map scale as a ratio:** a "1 : 5.000.000" above the scale bar. A ratio depends on how big the screen physically is, which the browser can't tell, so on the kiosk TV a guessed ratio could be 2 to 3 times off. It could come once the TV is known, from one constant for the screen's width in mm, which would need changing if the TV is ever swapped. The km ruler needs none of this: it's drawn in the map's own pixels, so it's right on any screen
- **Glow on lights** (lessons 45 and 63, Post-processing): a slight bloom on the city lights and pins, only if the performance check shows the screen has power to spare, and without changing the theme colours

---

## Decisions

Settled questions about content and behaviour.

- **Upcoming activities:** activities with a start date in the future show on the map, marked "Upcoming". Only activities whose stop date has passed are left out.
- **Duration:** activities keep `duration_in_weeks`, as in the drawSQL data structure.
- **Follow the drawSQL diagram:** every table and column from the diagram exists in Sanity. Differences are only in how Sanity stores things: `id` is `_id`, foreign keys are references, latitude and longitude are one geopoint, the image join tables are arrays of images on the document, the uploaded file replaces `filename`, and text fields hold a Danish and an English version.
- **Address and zipcode:** in the location schema, as in the diagram, but optional. The activity panel doesn't show them.
- **Image title:** the image's `title` is also used as its alt text.
- **Inline images:** images stay arrays of photos on each document, not a separate image document type. Reusing a photo means entering its title and author again. Location and education stay references, because many activities share them and the map groups pins by location.
- **Sanity is the backend:** no custom backend or login system. Sanity's Content Lake is the API and database, Studio is the admin, and users are Sanity project members invited in sanity.io/manage. The map reads the public dataset without a token.
  - **Roles:** the Free plan only has Administrator and Viewer, so office editors are Administrators.
  - **Handover:** the project moves to a Sanity organization the school controls, with at least one school Administrator.
  - **School sign-off:** the school's IT/GDPR contact approves Sanity and a data processing agreement (databehandleraftale), and photos of students need consent.
  - **Backups:** `npx sanity dataset export` saves documents and images to a file.
- **Flat map edges:** pins don't fade at the screen edges on the flat map. Only the globe's horizon fades them.
- **One map style:** the map is the satellite picture, with no choice of styles. A style picker is one more control few passers-by would use, a "night lights" style would contradict the real day and night, and a "simple" flat style would clash with the realistic sky. Map guides recommend a muted map under pins, so the satellite picture can be dimmed instead, keeping its own colours (no black-and-white earth): the settings panel's **Map brightness** slider (from 50 % to 100 %) dims it on the day and the night side, and the city lights stay as they are. It starts at today's look (100 %), is kept over a reload like the other settings, and the settings' reset puts it back. Below it, an **Ocean brightness** slider (from 20 % to 100 %) dims the sea alone, so the land stands out; the clouds over the sea stay white. The sea is told apart by the land mask in the roughness texture's green channel, so big lakes like the Caspian dim with it. It also starts at 100 %.
