/*
 * seed/demo.ts: builds the demo content for the `demo` dataset.
 *
 *   npm run seed:demo   (writes seed/demo.ndjson and imports it, replacing what's there)
 *
 * Real vs invented:
 *   - Educations: real Techcollege programmes. Descriptions are paraphrased from
 *     each programme's page on techcollege.dk (URL in `source`).
 *   - Locations and activities marked `real` come from Techcollege's own pages
 *     (URL in `source`). Coordinates are approximate (right area, not the exact door).
 *   - Everything marked `invented` is made up for the demo, but follows what
 *     Techcollege says about its stays abroad: about 180 students a year on 2–3
 *     week Erasmus+ placements and about 45 a year on apprenticeships abroad (OPU).
 *     Invented locations have generic names, so no real company is credited
 *     with an exchange it never had.
 *   - Images are AI-generated and say so in their title and author.
 *
 * Dates are written relative to 17 Nov 2026, when the demo was made: most
 * activities are current, some upcoming, a few ended or hidden to show filtering.
 */
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { weeksFromDates } from "../lib/duration.ts";

const here = import.meta.dirname;

/** AI image asset IDs, filled in after the images are generated (seed/images.json). */
const IMAGES: Partial<Record<ImageKey, string>> = JSON.parse(
  readFileSync(join(here, "images.json"), "utf8"),
);

// ---------------------------------------------------------------------------
// Types

/** Paragraphs (strings) and bullet lists (arrays of strings), turned into Portable Text. */
type Paragraphs = (string | string[])[];

/** A document as written to demo.ndjson. */
type SeedDoc = { _id: string; _type: string; [field: string]: unknown };

type ImageKey = keyof typeof IMAGE_TEXT;
type EducationKey = keyof typeof EDUCATIONS;
type LocationKey = keyof typeof LOCATIONS;

type Education = {
  image: ImageKey;
  da: string;
  en: string;
  descDa: string;
  descEn: string;
  source: string;
};

type Location = {
  name: string;
  /** Danish name, then the English one if it's different. */
  city: [da: string, en?: string];
  country: string;
  /** Latitude, longitude. */
  at: [number, number];
  address?: string;
  zipcode?: string;
  source?: string;
};

type Activity = {
  id: string;
  location: LocationKey;
  education: EducationKey;
  titleDa: string;
  titleEn?: string | undefined;
  descDa: Paragraphs;
  descEn?: Paragraphs | undefined;
  start: string;
  stop: string;
  hidden?: boolean | undefined;
  source?: string;
};

type Kind = "erasmus" | "opu" | "school";

type InventedOptions = { noEn?: boolean; hidden?: boolean; source?: string; eux?: boolean };

/** [location, education, kind, start, stop, options] */
type Invented = [LocationKey, EducationKey, Kind, string, string, InventedOptions?];

/** How an invented activity of each kind is written, from its education, city, weeks and students. */
type KindText = {
  titleDa: (edu: Education) => string;
  titleEn: (edu: Education) => string;
  descDa: (edu: Education, city: string, weeks: number | null, n: number) => Paragraphs;
  descEn: (edu: Education, city: string, weeks: number | null, n: number) => Paragraphs;
};

type News = {
  id: string;
  titleDa: string;
  titleEn: string;
  contentDa: Paragraphs;
  contentEn: Paragraphs;
  author: string;
  start: string;
  stop?: string;
  isActive?: boolean;
  image: ImageKey;
  source?: string;
};

// ---------------------------------------------------------------------------
// Helpers

/** A stable _key, so re-running the script doesn't change every key. */
const key = (...parts: (string | number)[]) =>
  createHash("sha1").update(parts.join("|")).digest("hex").slice(0, 12);

/** A translated field. `en` is optional: leaving it out shows the Danish fallback. */
function tr<T>(kind: "String" | "Text" | "RichText", id: string, da: T, en?: T) {
  const row = (language: "da" | "en", value: T) => ({
    _key: key(id, language),
    _type: `internationalizedArray${kind}Value`,
    language,
    value,
  });
  return en === undefined ? [row("da", da)] : [row("da", da), row("en", en)];
}
const trString = (id: string, da: string, en?: string) => tr("String", id, da, en);
const trText = (id: string, da: string, en?: string) => tr("Text", id, da, en);

/** Portable Text from paragraphs (strings) and bullet lists (arrays of strings). */
function blocks(id: string, parts: Paragraphs) {
  const out: Record<string, unknown>[] = [];
  parts.forEach((part, i) => {
    const items = Array.isArray(part) ? part : [part];
    items.forEach((text, j) => {
      out.push({
        _key: key(id, i, j),
        _type: "block",
        style: "normal",
        ...(Array.isArray(part) ? { listItem: "bullet", level: 1 } : {}),
        markDefs: [],
        children: [{ _key: key(id, i, j, "s"), _type: "span", text, marks: [] }],
      });
    });
  });
  return out;
}
const trRich = (id: string, da: Paragraphs, en?: Paragraphs) =>
  tr("RichText", id, blocks(`${id}-da`, da), en === undefined ? undefined : blocks(`${id}-en`, en));

const ref = (_ref: string) => ({ _type: "reference", _ref });

/** A photo pointing at one of the AI images, or nothing if it isn't generated yet. */
function photo(imageKey: ImageKey, id: string) {
  const image = IMAGE_TEXT[imageKey];
  const assetId = IMAGES[imageKey];
  if (!assetId) return undefined;
  return {
    _type: "photo",
    _key: key(id, imageKey),
    asset: ref(assetId),
    title: trString(
      `${id}-${imageKey}-title`,
      `AI-genereret billede: ${image.da}`,
      `AI-generated image: ${image.en}`,
    ),
    author: "AI-genereret (Sanity AI)",
  };
}
const photos = (imageKey: ImageKey, id: string) => {
  const p = photo(imageKey, id);
  return p ? [p] : undefined;
};

// ---------------------------------------------------------------------------
// Images: what each AI image shows. Generated with Sanity AI (generate_image) in the
// demo dataset; their asset IDs are in seed/images.json.

const IMAGE_TEXT = {
  car: { da: "elev ved en elbil på et værksted", en: "student at an electric car in a workshop" },
  salon: {
    da: "frisørelev klipper en kunde i en salon",
    en: "hairdressing student cutting a client’s hair in a salon",
  },
  welding: {
    da: "smedelærling svejser en stålkonstruktion",
    en: "apprentice smith welding a steel structure",
  },
  cnc: { da: "elev ved en CNC-fræser", en: "student at a CNC milling machine" },
  electric: {
    da: "elektrikerelev monterer en eltavle",
    en: "electrician student installing a distribution board",
  },
  brick: { da: "murerelev muren en væg op", en: "bricklaying student building a wall" },
  carpentry: { da: "tømrerelev monterer et tagspær", en: "carpentry student fitting a roof truss" },
  cad: {
    da: "teknisk designer arbejder med en 3D-model",
    en: "technical designer working on a 3D model",
  },
  kitchen: {
    da: "kokkeelev anretter en tallerken i et restaurantkøkken",
    en: "chef student plating a dish in a restaurant kitchen",
  },
  web: {
    da: "webudviklerelever koder sammen ved bærbare computere",
    en: "web development students coding together on laptops",
  },
  graphic: {
    da: "mediegrafikerelev arbejder med layout på en skærm",
    en: "media graphic design student working on a layout",
  },
  server: {
    da: "datateknikerelev arbejder i et serverrum",
    en: "IT technician student working in a server room",
  },
  travel: {
    da: "elever med rygsække ved et verdenskort på en skolegang",
    en: "students with backpacks at a world map in a school corridor",
  },
} satisfies Record<string, { da: string; en: string }>;

// ---------------------------------------------------------------------------
// Educations (real). Source: each programme page on techcollege.dk.

const EDUCATIONS = {
  personvognstekniker: {
    image: "car",
    da: "Personvognstekniker",
    en: "Automotive technician",
    descDa:
      "Du arbejder med mekanik og ny teknologi i personbiler: fejlfinding og reparation af motorer, bremser, styretøj og el-systemer. Arbejdet veksler mellem værkstedsopgaver og computerbaseret fejlfinding.",
    descEn:
      "You work with mechanics and modern technology in passenger cars: diagnosing and repairing engines, brakes, steering and electrical systems. The work alternates between workshop tasks and computer-based diagnostics.",
    source: "https://techcollege.dk/erhvervsuddannelser/personvognstekniker/",
  },
  frisor: {
    image: "salon",
    da: "Frisør og barber",
    en: "Hairdresser and barber",
    descDa:
      "Du arbejder kreativt og fagligt med hår og kunder i en salon: klipning, kemiske behandlinger, styling og rådgivning. Uddannelsen har to specialer, frisør og barber.",
    descEn:
      "You work creatively and professionally with hair and clients in a salon: cutting, chemical treatments, styling and advice. The programme has two specialisations, hairdresser and barber.",
    source: "https://techcollege.dk/erhvervsuddannelser/frisoer-og-barber/",
  },
  smed: {
    image: "welding",
    da: "Smed",
    en: "Smith",
    descDa:
      "Du arbejder med metal og konstruktioner: sammenføjning, svejsning, skæring og bearbejdning, også med CNC-styrede maskiner og svejserobotter, til byggeri, industri og energisektoren.",
    descEn:
      "You work with metal and structures: joining, welding, cutting and machining, including CNC machines and welding robots, for construction, industry and the energy sector.",
    source: "https://techcollege.dk/erhvervsuddannelser/smed/",
  },
  industritekniker: {
    image: "cnc",
    da: "Industritekniker",
    en: "Industrial technician",
    descDa:
      "Du programmerer og styrer avancerede maskiner, arbejder med tegninger og måleteknik og fremstiller dele i metal og plast. Uddannelsen omfatter CNC-bearbejdning, CAD/CAM og automation.",
    descEn:
      "You program and operate advanced machines, work with drawings and measurement, and produce parts in metal and plastic. The programme covers CNC machining, CAD/CAM and automation.",
    source: "https://techcollege.dk/erhvervsuddannelser/industritekniker/",
  },
  elektriker: {
    image: "electric",
    da: "Elektriker",
    en: "Electrician",
    descDa:
      "Du installerer, vedligeholder og dokumenterer elektriske anlæg i boliger og industri, fra lys og netværk til robotter og computerstyrede systemer.",
    descEn:
      "You install, maintain and document electrical systems in homes and industry, from lighting and networks to robots and computer-controlled systems.",
    source: "https://techcollege.dk/erhvervsuddannelser/elektriker/",
  },
  murer: {
    image: "brick",
    da: "Murer",
    en: "Bricklayer",
    descDa:
      "Du bygger og renoverer vægge, gulve, facader og badeværelser i mursten, fliser, mørtel og beton. Uddannelsen veksler mellem skolens murerhal og en murerarbejdsplads.",
    descEn:
      "You build and renovate walls, floors, facades and bathrooms in brick, tiles, mortar and concrete. The programme alternates between the school’s bricklaying hall and a workplace.",
    source: "https://techcollege.dk/erhvervsuddannelser/murer/",
  },
  tomrer: {
    image: "carpentry",
    da: "Tømrer",
    en: "Carpenter",
    descDa:
      "Du bygger, monterer og tilpasser konstruktioner i træ, fx tagkonstruktioner, gulve, facader og trapper. Du lærer også tegning i AutoCAD og beregninger.",
    descEn:
      "You build, assemble and fit wooden structures such as roof frames, floors, facades and stairs. You also learn drawing in AutoCAD and calculations.",
    source: "https://techcollege.dk/erhvervsuddannelser/toemrer/",
  },
  tekniskDesigner: {
    image: "cad",
    da: "Teknisk designer",
    en: "Technical designer",
    descDa:
      "Du udarbejder tekniske tegninger, modeller og beregninger i 2D og 3D CAD til produktion og byggeri. Uddannelsen har to specialer: bygge og anlæg samt industriel produktion.",
    descEn:
      "You prepare technical drawings, models and calculations in 2D and 3D CAD for production and construction. The programme has two specialisations: building and civil works, and industrial production.",
    source: "https://techcollege.dk/erhvervsuddannelser/teknisk-designer/",
  },
  gastronom: {
    image: "kitchen",
    da: "Gastronom",
    en: "Gastronome (chef)",
    descDa:
      "Du arbejder med råvarer, tilberedning, anretning og gæsteservice i professionelle køkkener. Du kan vælge specialet kok, smørrebrød og catering eller gastronomassistent.",
    descEn:
      "You work with ingredients, preparation, plating and guest service in professional kitchens. You can specialise as a chef, in smørrebrød and catering, or as a kitchen assistant.",
    source: "https://techcollege.dk/erhvervsuddannelser/gastronom/",
  },
  webudvikler: {
    image: "web",
    da: "Webudvikler",
    en: "Web developer",
    descDa:
      "Du lærer at programmere hjemmesider og webbaserede løsninger med bl.a. HTML, CSS, JavaScript og React. På hovedforløbet kan du komme i praktik i Danmark eller udlandet og deltage i Erasmus+-projekter.",
    descEn:
      "You learn to program websites and web-based solutions with HTML, CSS, JavaScript and React, among others. In the main programme you can do an internship in Denmark or abroad and take part in Erasmus+ projects.",
    source: "https://techcollege.dk/erhvervsuddannelser/webudvikler/",
  },
  mediegrafiker: {
    image: "graphic",
    da: "Mediegrafiker",
    en: "Media graphic designer",
    descDa:
      "Du udvikler grafisk design og layout til trykte og digitale medier og arbejder med typografi, farver og målgrupper i bl.a. InDesign, Photoshop og Illustrator.",
    descEn:
      "You develop graphic design and layout for print and digital media, working with typography, colour and target audiences in tools such as InDesign, Photoshop and Illustrator.",
    source: "https://techcollege.dk/erhvervsuddannelser/mediegrafiker/",
  },
  datatekniker: {
    image: "server",
    da: "Datatekniker og it-supporter",
    en: "IT technician and IT supporter",
    descDa:
      "Du arbejder med it-systemer, netværk, servere og support, fra installation og fejlfinding til drift og sikkerhed. Uddannelsen har tre retninger, bl.a. et speciale i cybersikkerhed.",
    descEn:
      "You work with IT systems, networks, servers and support, from installation and troubleshooting to operations and security. The programme has three tracks, including one in cybersecurity.",
    source: "https://techcollege.dk/erhvervsuddannelser/datatekniker-og-it-supporter/",
  },
} satisfies Record<string, Education>;

// ---------------------------------------------------------------------------
// Locations. [name, cityDa, cityEn, country, lat, lng, real?, extra]

const PSYCARE =
  "https://en.techcollege.dk/international/international-activities/psycare-erasmusplus-ka2-partnership-2025-2027/";
const GREENMEC =
  "https://en.techcollege.dk/international/completed-international-activities/greenmec-erasmusplus-ka2-small-scale-partnership-2025-2026/";
const ABROAD_NEWS =
  "https://techcollege.dk/pressemeddelser/elever-og-laerlinge-i-udlandet-skal-femdobles/";
const WORLDSKILLS =
  "https://techcollege.dk/pressemeddelser/fra-dm-guld-til-vm-casper-andersen-fra-techcollege-skal-dyste-mod-verdens-bedste/";
const INTERNATIONAL = "https://en.techcollege.dk/international/";

const LOCATIONS = {
  // Real: partners named on techcollege.dk
  godalen: {
    name: "Godalen videregående skole",
    city: ["Stavanger"],
    country: "NO",
    at: [58.9531, 5.7559],
    address: "Østre Ring 55",
    zipcode: "4015",
    source: PSYCARE,
  },
  auralArt: {
    name: "Aural Art Productions Nilsen",
    city: ["Stavanger"],
    country: "NO",
    at: [58.9688, 5.7465],
    address: "Kvitsøygata 25",
    zipcode: "4014",
    source: PSYCARE,
  },
  kristianstad: {
    name: "Högskolan Kristianstad",
    city: ["Kristianstad"],
    country: "SE",
    at: [56.0136, 14.1455],
    address: "Elmetorpsvägen 15",
    zipcode: "291 39",
    source: PSYCARE,
  },
  revolution: {
    name: "Revolution Hair & Beauty (A&E Loizou)",
    city: ["Pafos", "Paphos"],
    country: "CY",
    at: [34.7722, 32.4297],
    address: "Alexandrou Ypsilanti 46",
    zipcode: "8020",
    source: PSYCARE,
  },
  turiba: {
    name: "Turiba University",
    city: ["Riga"],
    country: "LV",
    at: [56.9284, 24.0738],
    address: "Graudu iela 68",
    zipcode: "1058",
    source: PSYCARE,
  },
  elPalo: {
    name: "IES El Palo",
    city: ["Málaga"],
    country: "ES",
    at: [36.7238, -4.3586],
    zipcode: "29018",
    source: PSYCARE,
  },
  ushynsky: {
    name: "K.D. Ushynsky Sydukrainske Nationale Pædagogiske Universitet",
    city: ["Odessa", "Odesa"],
    country: "UA",
    at: [46.4787, 30.732],
    address: "Staroportofrankivska 26",
    zipcode: "65020",
    source: PSYCARE,
  },
  prakticumHelsinki: {
    name: "Yrkesinstitutet Prakticum",
    city: ["Helsinki"],
    country: "FI",
    at: [60.201, 24.954],
    address: "Jan-Magnus Janssons plats 5",
    zipcode: "00560",
    source: GREENMEC,
  },
  prakticumBorga: {
    name: "Yrkesinstitutet Prakticum, Borgå",
    city: ["Borgå", "Porvoo"],
    country: "FI",
    at: [60.394, 25.662],
    source: GREENMEC,
  },
  csWind: {
    name: "CS Wind Offshore",
    city: ["Mo i Rana"],
    country: "NO",
    at: [66.32, 14.144],
    source: ABROAD_NEWS,
  },
  worldskills: {
    name: "WorldSkills 2026, National Exhibition and Convention Center",
    city: ["Shanghai"],
    country: "CN",
    at: [31.1931, 121.3006],
    source: WORLDSKILLS,
  },

  // Invented: generic hosts in real cities
  bcnCars: {
    name: "Bilværksted i Barcelona",
    city: ["Barcelona"],
    country: "ES",
    at: [41.4036, 2.1744],
  },
  bcnRestaurant: {
    name: "Restaurant i Barcelona",
    city: ["Barcelona"],
    country: "ES",
    at: [41.3851, 2.1734],
  },
  bcnSalon: {
    name: "Frisørsalon i Barcelona",
    city: ["Barcelona"],
    country: "ES",
    at: [41.3917, 2.1649],
  },
  valencia: {
    name: "Erhvervsskole i Valencia",
    city: ["Valencia"],
    country: "ES",
    at: [39.4699, -0.3763],
  },
  sevilla: {
    name: "Hotel i Sevilla",
    city: ["Sevilla", "Seville"],
    country: "ES",
    at: [37.3891, -5.9845],
  },
  lisbon: {
    name: "Webbureau i Lissabon",
    city: ["Lissabon", "Lisbon"],
    country: "PT",
    at: [38.7223, -9.1393],
  },
  porto: { name: "Byggefirma i Porto", city: ["Porto"], country: "PT", at: [41.1579, -8.6291] },
  bologna: {
    name: "Maskinfabrik ved Bologna",
    city: ["Bologna"],
    country: "IT",
    at: [44.4949, 11.3426],
  },
  firenze: {
    name: "Restaurant i Firenze",
    city: ["Firenze", "Florence"],
    country: "IT",
    at: [43.7696, 11.2558],
  },
  bordeaux: {
    name: "Tømrerfirma i Bordeaux",
    city: ["Bordeaux"],
    country: "FR",
    at: [44.8378, -0.5792],
  },
  lyon: {
    name: "Trykkeri og designbureau i Lyon",
    city: ["Lyon"],
    country: "FR",
    at: [45.764, 4.8357],
  },
  hamburg: {
    name: "Ingeniørfirma i Hamborg",
    city: ["Hamborg", "Hamburg"],
    country: "DE",
    at: [53.5511, 9.9937],
  },
  berlin: { name: "Webbureau i Berlin", city: ["Berlin"], country: "DE", at: [52.52, 13.405] },
  munich: {
    name: "Bilværksted i München",
    city: ["München", "Munich"],
    country: "DE",
    at: [48.1351, 11.582],
  },
  amsterdam: {
    name: "Designbureau i Amsterdam",
    city: ["Amsterdam"],
    country: "NL",
    at: [52.3676, 4.9041],
  },
  utrecht: {
    name: "Elinstallatør i Utrecht",
    city: ["Utrecht"],
    country: "NL",
    at: [52.0907, 5.1214],
  },
  rotterdam: {
    name: "Skibsværft i Rotterdam",
    city: ["Rotterdam"],
    country: "NL",
    at: [51.9244, 4.4777],
  },
  gent: {
    name: "Erhvervsskole i Gent",
    city: ["Gent", "Ghent"],
    country: "BE",
    at: [51.0543, 3.7174],
  },
  dublin: {
    name: "It-virksomhed i Dublin",
    city: ["Dublin"],
    country: "IE",
    at: [53.3498, -6.2603],
  },
  malta: {
    name: "Hotel i St. Julian’s",
    city: ["St. Julian’s"],
    country: "MT",
    at: [35.9183, 14.4897],
  },
  reykjavik: {
    name: "Byggefirma i Reykjavík",
    city: ["Reykjavík"],
    country: "IS",
    at: [64.1466, -21.9426],
  },
  goteborg: {
    name: "Restaurant i Göteborg",
    city: ["Göteborg", "Gothenburg"],
    country: "SE",
    at: [57.7089, 11.9746],
  },
  bergen: { name: "Byggefirma i Bergen", city: ["Bergen"], country: "NO", at: [60.3913, 5.3221] },
  christchurch: {
    name: "Tømrerfirma i Christchurch",
    city: ["Christchurch"],
    country: "NZ",
    at: [-43.5321, 172.6362],
  },
} satisfies Record<string, Location>;

// ---------------------------------------------------------------------------
// Real activities, written by hand from the sources.

const psycareRole: Partial<Record<LocationKey, [da: string, en: string]>> = {
  godalen: ["koordinerer projektet", "coordinates the project"],
  auralArt: ["producerer projektets materiale", "produces the project’s material"],
  kristianstad: [
    "bidrager med forskning og er vært for et partnermøde",
    "contributes research and hosts a partner meeting",
  ],
  revolution: ["er vært for projektets udviklermøde", "hosts the project’s developer meeting"],
  turiba: ["er universitetspartner i projektet", "is a university partner in the project"],
  elPalo: [
    "er erhvervsskolepartner og vært for et partnermøde",
    "is a vocational school partner and hosts a partner meeting",
  ],
  ushynsky: ["er universitetspartner i projektet", "is a university partner in the project"],
};

const REAL_ACTIVITIES: Activity[] = [
  ...(Object.entries(psycareRole) as [LocationKey, [string, string]][]).map(
    ([loc, [roleDa, roleEn]]): Activity => ({
      id: `psycare-${loc}`,
      location: loc,
      education: "frisor",
      titleDa: `Psycare: frisørfaget og svære samtaler`,
      titleEn: `Psycare: hairdressing and difficult conversations`,
      descDa: [
        `Psycare er et Erasmus+-partnerskab med 8 partnere i 7 lande. Sammen udvikler de et undervisningsmodul til frisøruddannelser om at håndtere kunders svære personlige emner i stolen.`,
        `${LOCATIONS[loc].name} ${roleDa}. Techcollege afprøver modulet i en dansk sammenhæng og oversætter det til dansk.`,
      ],
      descEn: [
        `Psycare is an Erasmus+ partnership with 8 partners in 7 countries. Together they are developing a training module for hairdressing programmes on handling clients’ difficult personal topics in the chair.`,
        `${LOCATIONS[loc].name} ${roleEn}. Techcollege tests the module in a Danish context and translates it into Danish.`,
      ],
      start: "2025-09-01",
      stop: "2027-08-31",
      source: PSYCARE,
    }),
  ),
  {
    id: "greenmec-helsinki",
    location: "prakticumHelsinki",
    education: "personvognstekniker",
    titleDa: "GreenMec: service på elbiler",
    titleEn: "GreenMec: servicing electric cars",
    descDa: [
      "Et Erasmus+-partnerskab mellem Techcollege’s bilmekanikeruddannelser og Yrkesinstitutet Prakticum i Helsinki. Skolerne sammenlignede, hvordan de underviser i service og reparation af elbiler, og fandt fælles digitale undervisningselementer.",
      "Lærerne mødtes to gange i Aalborg og to gange i Helsinki og Borgå.",
    ],
    descEn: [
      "An Erasmus+ partnership between Techcollege’s automotive programmes and Yrkesinstitutet Prakticum in Helsinki. The schools compared how they teach servicing and repair of electric cars and found shared digital teaching elements.",
      "The teachers met twice in Aalborg and twice in Helsinki and Porvoo.",
    ],
    start: "2025-01-01",
    stop: "2026-06-30",
    source: GREENMEC,
  },
  {
    id: "greenmec-borga",
    location: "prakticumBorga",
    education: "personvognstekniker",
    titleDa: "GreenMec: fælles kursus i elbiler",
    titleEn: "GreenMec: joint course on electric cars",
    descDa: [
      "Danske og finske bilmekanikerelever fulgte et fælles 4-dages introduktionskursus i service på elbiler. Kurset blev afprøvet én gang i Aalborg og én gang i Borgå, med omkring 15 elever pr. udveksling.",
    ],
    descEn: [
      "Danish and Finnish automotive students took a joint 4-day introduction course on servicing electric cars. The course was piloted once in Aalborg and once in Porvoo, with about 15 students per exchange.",
    ],
    start: "2025-01-01",
    stop: "2026-06-30",
    source: GREENMEC,
  },
  {
    id: "opu-cs-wind",
    location: "csWind",
    education: "smed",
    titleDa: "Smedelærlinge i oplæring i Norge",
    titleEn: "Apprentice smiths training in Norway",
    descDa: [
      'To smedelærlinge fra Techcollege var i oplæring hos CS Wind Offshore i Mo i Rana gennem ordningen Oplæring i udlandet (OPU). Deres ophold blev fulgt i TV 2-serien "Verden som læreplads".',
    ],
    descEn: [
      'Two apprentice smiths from Techcollege trained at CS Wind Offshore in Mo i Rana through the Apprenticeship Abroad scheme (OPU). Their stay was followed in the TV 2 series "Verden som læreplads".',
    ],
    // The article (7 Apr 2026) doesn't give dates. These are assumed, ending before it.
    start: "2026-01-05",
    stop: "2026-03-27",
    source: ABROAD_NEWS,
  },
  {
    id: "worldskills-shanghai",
    location: "worldskills",
    education: "industritekniker",
    titleDa: "WorldSkills 2026: CNC-fræsning",
    titleEn: "WorldSkills 2026: CNC milling",
    descDa: [
      "En industriteknikerelev fra Techcollege vandt DM i Skills 2026 i CNC-fræsning og dystede derefter for Danmark ved WorldSkills i Shanghai. En faglærer fra Techcollege var med som Danmarks ekspert og dommer.",
      "WorldSkills holdes hvert andet år med omkring 1.400 deltagere fra over 70 lande og regioner.",
    ],
    descEn: [
      "An industrial technician student from Techcollege won the Danish Skills championship 2026 in CNC milling and then competed for Denmark at WorldSkills in Shanghai. A Techcollege teacher went along as Denmark’s expert and judge.",
      "WorldSkills is held every two years with about 1,400 participants from more than 70 countries and regions.",
    ],
    start: "2026-09-22",
    stop: "2026-09-27",
    source: WORLDSKILLS,
  },
];

// ---------------------------------------------------------------------------
// Invented activities. [location, education, kind, start, stop, options]
// kind: 'erasmus' (2–3 week placement), 'opu' (apprenticeship abroad), 'school' (stay at a partner school)

const INVENTED: Invented[] = [
  // The hub: a partner school with many programmes at once (tests the chip list)
  ["valencia", "webudvikler", "school", "2026-11-09", "2026-11-27"],
  ["valencia", "mediegrafiker", "school", "2026-11-09", "2026-11-27"],
  ["valencia", "datatekniker", "school", "2026-11-16", "2026-12-04"],
  ["valencia", "elektriker", "school", "2026-11-02", "2026-11-20"],
  ["valencia", "smed", "school", "2026-11-16", "2026-12-04"],
  ["valencia", "gastronom", "school", "2026-11-09", "2026-11-20", { noEn: true }],
  ["valencia", "frisor", "school", "2026-11-16", "2026-11-27"],
  ["valencia", "personvognstekniker", "school", "2026-11-02", "2026-11-20"],
  ["valencia", "tomrer", "school", "2027-01-11", "2027-01-29"],
  ["valencia", "murer", "school", "2027-02-01", "2027-02-19"],

  // Barcelona: three hosts close together (tests clustering)
  ["bcnCars", "personvognstekniker", "erasmus", "2026-11-09", "2026-11-27"],
  ["bcnCars", "personvognstekniker", "opu", "2026-09-28", "2026-12-18"],
  ["bcnCars", "industritekniker", "erasmus", "2027-02-22", "2027-03-12"],
  ["bcnRestaurant", "gastronom", "erasmus", "2026-11-02", "2026-11-20"],
  ["bcnRestaurant", "gastronom", "opu", "2026-10-05", "2026-12-23"],
  ["bcnRestaurant", "gastronom", "erasmus", "2027-03-01", "2027-03-19", { noEn: true }],
  ["bcnRestaurant", "gastronom", "erasmus", "2026-10-05", "2026-10-23"], // ended
  ["bcnSalon", "frisor", "erasmus", "2026-11-16", "2026-12-04"],
  ["bcnSalon", "frisor", "erasmus", "2027-01-18", "2027-02-05"],

  ["sevilla", "gastronom", "erasmus", "2026-11-09", "2026-11-27"],
  ["lisbon", "webudvikler", "erasmus", "2026-11-02", "2026-11-20"],
  ["lisbon", "mediegrafiker", "erasmus", "2027-01-25", "2027-02-12", { noEn: true }],
  ["porto", "murer", "erasmus", "2026-11-16", "2026-12-04"],
  ["bologna", "industritekniker", "erasmus", "2026-11-09", "2026-11-27"],
  ["bologna", "smed", "erasmus", "2026-11-09", "2026-11-27"],
  ["bologna", "industritekniker", "opu", "2027-02-01", "2027-04-23"],
  ["firenze", "gastronom", "erasmus", "2026-11-16", "2026-12-04", { noEn: true }],
  ["bordeaux", "tomrer", "erasmus", "2026-11-02", "2026-11-20"],
  ["bordeaux", "tomrer", "opu", "2026-09-07", "2026-11-27"],
  ["lyon", "mediegrafiker", "erasmus", "2026-11-09", "2026-11-27"],

  // Germany: a technical designer, as in one of Techcollege's own examples
  ["hamburg", "tekniskDesigner", "erasmus", "2026-11-09", "2026-11-27", { source: INTERNATIONAL }],
  ["hamburg", "tekniskDesigner", "opu", "2026-10-05", "2026-12-18"],
  ["hamburg", "tekniskDesigner", "erasmus", "2027-03-08", "2027-03-26"],
  ["berlin", "webudvikler", "erasmus", "2026-11-16", "2026-12-04"],
  ["berlin", "webudvikler", "erasmus", "2026-11-02", "2026-11-20", { hidden: true }],
  ["munich", "personvognstekniker", "erasmus", "2026-11-02", "2026-11-20"],

  ["amsterdam", "mediegrafiker", "erasmus", "2026-11-02", "2026-11-20"],
  ["amsterdam", "webudvikler", "erasmus", "2027-02-08", "2027-02-26"],
  ["utrecht", "elektriker", "erasmus", "2026-11-09", "2026-11-27"],
  ["utrecht", "elektriker", "opu", "2026-10-12", "2026-12-18", { noEn: true }],
  ["utrecht", "elektriker", "erasmus", "2026-09-28", "2026-10-16"], // ended
  ["rotterdam", "smed", "erasmus", "2026-11-16", "2026-12-04"],
  ["rotterdam", "smed", "opu", "2027-01-04", "2027-03-26"],
  ["gent", "datatekniker", "school", "2026-11-09", "2026-11-27"],
  ["gent", "elektriker", "school", "2026-11-09", "2026-11-27", { hidden: true }],
  ["dublin", "datatekniker", "erasmus", "2026-11-02", "2026-11-20"],
  ["dublin", "webudvikler", "erasmus", "2027-04-05", "2027-04-23"],
  ["malta", "gastronom", "erasmus", "2026-11-16", "2026-12-04"],
  ["reykjavik", "tomrer", "erasmus", "2026-11-09", "2026-11-27", { noEn: true }],

  // Sweden: a chef student, as in one of Techcollege's own examples
  ["goteborg", "gastronom", "erasmus", "2026-11-02", "2026-11-20", { source: INTERNATIONAL }],
  ["goteborg", "gastronom", "erasmus", "2026-09-14", "2026-10-02"], // ended

  // Norway: EUX students in electrical, bricklaying and carpentry companies, as in the
  // April 2026 article. The article names no city, so Bergen is invented.
  [
    "bergen",
    "elektriker",
    "erasmus",
    "2026-11-02",
    "2026-11-20",
    { source: ABROAD_NEWS, eux: true },
  ],
  ["bergen", "murer", "erasmus", "2026-11-02", "2026-11-20", { source: ABROAD_NEWS, eux: true }],
  ["bergen", "tomrer", "erasmus", "2026-11-02", "2026-11-20", { source: ABROAD_NEWS, eux: true }],
  ["bergen", "tomrer", "erasmus", "2026-08-31", "2026-09-18"], // ended

  // New Zealand: a carpentry apprentice, as in one of Techcollege's own examples
  ["christchurch", "tomrer", "opu", "2026-09-07", "2026-12-04", { source: INTERNATIONAL }],

  // More upcoming ones
  ["munich", "personvognstekniker", "opu", "2027-01-04", "2027-03-26"],
  ["porto", "tomrer", "erasmus", "2027-04-12", "2027-04-30"],
  ["sevilla", "gastronom", "opu", "2027-02-01", "2027-04-23"],
];

const KIND: Record<Kind, KindText> = {
  erasmus: {
    titleDa: (edu) => `${edu.da}: Erasmus+-praktik`,
    titleEn: (edu) => `${edu.en}: Erasmus+ placement`,
    descDa: (edu, city, weeks, n) => [
      `${n} elever fra uddannelsen til ${edu.da.toLowerCase()} er i ${weeks} ugers Erasmus+-praktik i ${city}.`,
      "Eleverne arbejder side om side med lokale kolleger og bor sammen under opholdet. Rejse og ophold er støttet af Erasmus+.",
    ],
    descEn: (edu, city, weeks, n) => [
      `${n} students from the ${edu.en.toLowerCase()} programme are on a ${weeks}-week Erasmus+ placement in ${city}.`,
      "The students work alongside local colleagues and live together during the stay. Travel and accommodation are funded by Erasmus+.",
    ],
  },
  opu: {
    titleDa: (edu) => `${edu.da}: læreplads i udlandet`,
    titleEn: (edu) => `${edu.en}: apprenticeship abroad`,
    descDa: (edu, city, weeks) => [
      `En elev fra uddannelsen til ${edu.da.toLowerCase()} tager ${weeks} uger af sin oplæring i udlandet (OPU) i ${city}.`,
      "Opholdet tæller som en del af uddannelsesaftalen, og eleven får løn under hele forløbet.",
    ],
    descEn: (edu, city, weeks) => [
      `An apprentice from the ${edu.en.toLowerCase()} programme is spending ${weeks} weeks of their training abroad (OPU) in ${city}.`,
      "The stay counts as part of the apprenticeship, and the apprentice is paid throughout.",
    ],
  },
  school: {
    titleDa: (edu) => `${edu.da}: skoleophold`,
    titleEn: (edu) => `${edu.en}: school stay`,
    descDa: (edu, city, weeks, n) => [
      `${n} elever fra uddannelsen til ${edu.da.toLowerCase()} følger undervisningen på en partnerskole i ${city} i ${weeks} uger sammen med lokale elever.`,
      "Holdene arbejder på fælles projekter og besøger virksomheder i byen.",
    ],
    descEn: (edu, city, weeks, n) => [
      `${n} students from the ${edu.en.toLowerCase()} programme are joining classes at a partner school in ${city} for ${weeks} weeks alongside local students.`,
      "The groups work on shared projects and visit companies in the city.",
    ],
  },
};

// ---------------------------------------------------------------------------
// News. Real ones paraphrase Techcollege's articles and project pages.

const NEWS: News[] = [
  {
    id: "news-femdobles",
    titleDa: "Flere elever og lærlinge skal ud i verden",
    titleEn: "More students and apprentices are going abroad",
    contentDa: [
      "Regeringen vil femdoble antallet af elever og lærlinge, der tager en del af uddannelsen i udlandet, inden 2035. Techcollege er allerede godt i gang: hvert år tager omkring 180 elever på kortere Erasmus+-ophold, og omkring 45 tager en del af oplæringen i udlandet (OPU).",
      "For mange er et Erasmus+-ophold det første skridt mod en længere læreplads i udlandet. For nylig var 20 EUX-elever i praktik hos el-, murer- og tømrervirksomheder i Norge.",
    ],
    contentEn: [
      "The government wants five times as many students and apprentices to take part of their training abroad by 2035. Techcollege is well on its way: each year about 180 students go on short Erasmus+ stays, and about 45 take part of their apprenticeship abroad (OPU).",
      "For many, an Erasmus+ stay is the first step towards a longer apprenticeship abroad. Recently, 20 EUX students did placements with electrical, bricklaying and carpentry companies in Norway.",
    ],
    author: "Techcollege",
    start: "2026-04-07T08:00:00Z",
    image: "brick",
    source: ABROAD_NEWS,
  },
  {
    id: "news-worldskills",
    titleDa: "Fra DM-guld til VM i Shanghai",
    titleEn: "From Danish gold to the world championship in Shanghai",
    contentDa: [
      "En industriteknikerelev fra Techcollege vandt DM i Skills 2026 i CNC-fræsning og er udtaget til Skills-landsholdet. Ved WorldSkills i Shanghai 22.–27. september dyster han mod verdens bedste unge faglærte.",
    ],
    contentEn: [
      "An industrial technician student from Techcollege won the Danish Skills championship 2026 in CNC milling and has been selected for the national Skills team. At WorldSkills in Shanghai on 22–27 September he competes against the world’s best young skilled workers.",
    ],
    author: "Techcollege",
    start: "2026-09-17T08:00:00Z",
    // Stopped after the competition, so it no longer shows (tests the stop date).
    stop: "2026-09-30T22:00:00Z",
    image: "cnc",
    source: WORLDSKILLS,
  },
  {
    id: "news-psycare",
    titleDa: "Frisørelever skal lære at tale om svære emner",
    titleEn: "Hairdressing students learn to handle difficult conversations",
    contentDa: [
      "Kunder fortæller tit frisøren om mere end håret. I Erasmus+-projektet Psycare udvikler 8 partnere fra Norge, Sverige, Danmark, Letland, Spanien, Cypern og Ukraine et undervisningsmodul i, hvordan frisører håndterer kunders svære personlige emner.",
      "Techcollege afprøver modulet på frisøruddannelsen og oversætter det til dansk. Projektet løber fra september 2025 til august 2027.",
    ],
    contentEn: [
      "Clients often tell their hairdresser about more than their hair. In the Erasmus+ project Psycare, 8 partners from Norway, Sweden, Denmark, Latvia, Spain, Cyprus and Ukraine are developing a training module on how hairdressers handle clients’ difficult personal topics.",
      "Techcollege is testing the module in its hairdressing programme and translating it into Danish. The project runs from September 2025 to August 2027.",
    ],
    author: "Techcollege",
    start: "2025-09-01T08:00:00Z",
    image: "salon",
    source: PSYCARE,
  },
  {
    id: "news-greenmec",
    titleDa: "Bilmekanikere fra Aalborg og Helsinki har lært af hinanden",
    titleEn: "Automotive students from Aalborg and Helsinki have learned from each other",
    contentDa: [
      "Erasmus+-partnerskabet GreenMec mellem Techcollege og Yrkesinstitutet Prakticum i Helsinki er afsluttet. Skolerne har sammen udviklet et 4-dages introduktionskursus i service på elbiler, som er afprøvet i både Aalborg og Borgå.",
      "Projektet har også lavet et inspirationskatalog om, hvordan bilmekanikeruddannelsen kan gøres attraktiv for både piger og drenge.",
    ],
    contentEn: [
      "The Erasmus+ partnership GreenMec between Techcollege and Yrkesinstitutet Prakticum in Helsinki has ended. Together the schools developed a 4-day introduction course on servicing electric cars, piloted in both Aalborg and Porvoo.",
      "The project also produced an inspiration catalogue on making automotive training attractive to girls and boys alike.",
    ],
    author: "Techcollege",
    // The project ended 30 Jun 2026. The publish date is assumed.
    start: "2026-07-01T08:00:00Z",
    image: "car",
    source: GREENMEC,
  },
  {
    id: "news-mdvp",
    titleDa: "Unge fra Sydafrika uddanner sig på Techcollege",
    titleEn: "Young South Africans train at Techcollege",
    contentDa: [
      "Gennem Mulilo Danish Vocational Program kommer unge sydafrikanere mellem 18 og 25 år til Aalborg for at uddanne sig i vedligeholdelsesteknologi til energianlæg. Forløbet begynder med en introduktionsuge i Pretoria og fortsætter med fuldtidsundervisning og værkstedstræning på Techcollege.",
    ],
    contentEn: [
      "Through the Mulilo Danish Vocational Program, young South Africans aged 18 to 25 come to Aalborg to train in maintenance technology for energy systems. The programme starts with an introduction week in Pretoria and continues with full-time teaching and workshop training at Techcollege.",
    ],
    author: "Techcollege",
    // The page is undated. The publish date is assumed.
    start: "2026-08-17T08:00:00Z",
    image: "electric",
    source:
      "https://en.techcollege.dk/international/international-activities/mulilo-danish-vocational-program-mdvp-at-techcollege/",
  },
  {
    id: "news-nordfokus",
    titleDa: "NordFokus: en fælles praktikmodel i Norden",
    titleEn: "NordFokus: a shared Nordic internship model",
    contentDa: [
      "I Interreg-projektet NordFokus har Techcollege arbejdet med partnere i Sverige og Norge om at gøre det lettere for elever at tage praktik i et andet nordisk land, gennem en fælles praktikmodel.",
    ],
    contentEn: [
      "In the Interreg project NordFokus, Techcollege worked with partners in Sweden and Norway to make it easier for students to do an internship in another Nordic country, through a shared internship model.",
    ],
    author: "Techcollege",
    start: "2026-02-02T08:00:00Z",
    // Hidden by the office (tests the switch).
    isActive: false,
    image: "web",
    source:
      "https://en.techcollege.dk/international/completed-international-activities/nordfokus-interreg-eks-programme/",
  },
  // Invented
  {
    id: "news-infomoede",
    titleDa: "Informationsmøde: Tag en del af din uddannelse i udlandet",
    titleEn: "Information meeting: take part of your training abroad",
    contentDa: [
      "Globaliseringskontoret holder informationsmøde for elever, der vil på Erasmus+-praktik eller læreplads i udlandet i 2027. Vi fortæller om mulighederne, om tilskud og om, hvordan du søger.",
    ],
    contentEn: [
      "The Globalisation Office is holding an information meeting for students who want an Erasmus+ placement or an apprenticeship abroad in 2027. We’ll cover the options, funding and how to apply.",
    ],
    author: "Globaliseringskontoret",
    // Starts in the future, so it doesn't show yet (tests the start date).
    start: "2026-12-01T08:00:00Z",
    image: "web",
  },
  {
    id: "news-foraar-2027",
    titleDa: "Søg Erasmus+-praktik til foråret 2027",
    titleEn: "Apply for an Erasmus+ placement in spring 2027",
    contentDa: [
      "Der er nu åbent for ansøgninger til Erasmus+-praktik i foråret 2027. Opholdene varer typisk 2–3 uger i en virksomhed i et andet europæisk land. Tal med din kontaktlærer eller kig forbi Globaliseringskontoret.",
    ],
    contentEn: [
      "Applications are now open for Erasmus+ placements in spring 2027. Stays usually last 2–3 weeks in a company in another European country. Talk to your contact teacher or drop by the Globalisation Office.",
    ],
    author: "Globaliseringskontoret",
    start: "2026-11-02T08:00:00Z",
    image: "kitchen",
  },
];

// ---------------------------------------------------------------------------
// Build the documents

const docs: SeedDoc[] = [];

for (const [id, edu] of Object.entries<Education>(EDUCATIONS)) {
  docs.push({
    _id: `education-${id}`,
    _type: "education",
    name: trString(`education-${id}-name`, edu.da, edu.en),
    description: trText(`education-${id}-desc`, edu.descDa, edu.descEn),
  });
}

for (const [id, loc] of Object.entries<Location>(LOCATIONS)) {
  const [cityDa, cityEn] = loc.city;
  docs.push({
    _id: `location-${id}`,
    _type: "location",
    name: loc.name,
    ...(loc.address ? { address: loc.address } : {}),
    ...(loc.zipcode ? { zipcode: loc.zipcode } : {}),
    // Only add English when the city has a different English name.
    city: trString(`location-${id}-city`, cityDa, cityEn),
    country: loc.country,
    position: { _type: "geopoint", lat: loc.at[0], lng: loc.at[1] },
  });
}

const activityDoc = ({
  id,
  location,
  education,
  titleDa,
  titleEn,
  descDa,
  descEn,
  start,
  stop,
  hidden,
  withWeeks,
}: Activity & { withWeeks: boolean }): SeedDoc => ({
  _id: `activity-${id}`,
  _type: "activity",
  title: trString(`activity-${id}-title`, titleDa, titleEn),
  description: trRich(`activity-${id}-desc`, descDa, descEn),
  startDate: start,
  stopDate: stop,
  ...(withWeeks ? { durationInWeeks: weeksFromDates(start, stop) } : {}),
  education: ref(`education-${education}`),
  location: ref(`location-${location}`),
  images: photos(EDUCATIONS[education].image, `activity-${id}`),
  isActive: !hidden,
});

REAL_ACTIVITIES.forEach((a) => docs.push(activityDoc({ ...a, withWeeks: true })));

INVENTED.forEach(([location, education, kind, start, stop, opts = {}], i) => {
  const edu: Education = EDUCATIONS[education];
  const [cityDa, cityEn = cityDa]: Location["city"] = LOCATIONS[location].city;
  const weeks = weeksFromDates(start, stop);
  const n = 3 + (i % 6); // 3–8 students on a group stay
  const k = KIND[kind];
  const eux = opts.eux ? " (EUX)" : "";
  docs.push(
    activityDoc({
      id: `${location}-${education}-${kind}-${start}`,
      location,
      education,
      titleDa: k.titleDa(edu) + eux,
      titleEn: opts.noEn ? undefined : k.titleEn(edu) + eux,
      descDa: k.descDa(edu, cityDa, weeks, n),
      descEn: opts.noEn ? undefined : k.descEn(edu, cityEn, weeks, n),
      start,
      stop,
      hidden: opts.hidden,
      // Leave the duration out on every third one, so the frontend calculates it.
      withWeeks: i % 3 !== 0,
    }),
  );
});

for (const n of NEWS) {
  docs.push({
    _id: n.id,
    _type: "news",
    title: trString(`${n.id}-title`, n.titleDa, n.titleEn),
    content: trRich(`${n.id}-content`, n.contentDa, n.contentEn),
    author: n.author,
    startDate: n.start,
    ...(n.stop ? { stopDate: n.stop } : {}),
    images: photos(n.image, n.id),
    isActive: n.isActive ?? true,
  });
}

// The information singleton. Facts from https://en.techcollege.dk/international/
// and the April 2026 article; contact details from techcollege.dk/kontakt.
docs.push({
  _id: "information",
  _type: "information",
  content: trRich(
    "information-content",
    [
      "Globaliseringskontoret hjælper elever og lærlinge på Techcollege med at tage en del af deres uddannelse i udlandet. Hvert år tager omkring 180 elever på Erasmus+-ophold, og omkring 45 tager en del af oplæringen i udlandet.",
      "Du kan komme ud på flere måder:",
      [
        "Praktik i Europa (Erasmus+): 2–3 uger i en virksomhed i et andet europæisk land.",
        "Oplæring i udlandet (OPU): en del af din læretid hos en virksomhed i udlandet.",
        "Udstationering: 1–3 måneder hos en udenlandsk virksomhed gennem din læreplads.",
        "Efter svendeprøven: ulønnet Erasmus+-praktik inden for 12 måneder.",
      ],
      "Erasmus+ og AUB kan give tilskud til rejse og ophold. Kig forbi Globaliseringskontoret på Øster Uttrup Vej 1 (N-gangen), eller skriv til mail@techcollege.dk.",
    ],
    [
      "The Globalisation Office helps Techcollege students and apprentices take part of their training abroad. Each year about 180 students go on Erasmus+ stays, and about 45 take part of their apprenticeship abroad.",
      "There are several ways to go:",
      [
        "Internship in Europe (Erasmus+): 2–3 weeks in a company in another European country.",
        "Apprenticeship abroad (OPU): part of your apprenticeship with a company abroad.",
        "Secondment: 1–3 months with a foreign company through your apprenticeship.",
        "After your journeyman’s exam: an unpaid Erasmus+ internship within 12 months.",
      ],
      "Erasmus+ and AUB can fund travel and accommodation. Drop by the Globalisation Office at Øster Uttrup Vej 1 (corridor N), or write to mail@techcollege.dk.",
    ],
  ),
  image: photo("travel", "information"),
  isActive: true,
});

// Drop undefined fields (e.g. images before they're generated).
const clean = (doc: SeedDoc): SeedDoc => JSON.parse(JSON.stringify(doc));
writeFileSync(
  join(here, "demo.ndjson"),
  docs.map((d) => JSON.stringify(clean(d))).join("\n") + "\n",
);

const count = (type: string) => docs.filter((d) => d._type === type).length;
console.log(
  `Wrote seed/demo.ndjson: ${count("education")} educations, ${count("location")} locations, ` +
    `${count("activity")} activities, ${count("news")} news, ${count("information")} information. ` +
    `${Object.keys(IMAGES).length}/${Object.keys(IMAGE_TEXT).length} images linked.`,
);
