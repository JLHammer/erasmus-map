import { activity } from "./activity";
import { education } from "./education";
import { information } from "./information";
import { location } from "./location";
import { news } from "./news";
import { photo } from "./photo";
import { richText } from "./richText";

// The document types come first, in the order Studio lists them below the divider
// (structure.ts puts the information singleton above it).
export const schemaTypes = [activity, location, education, news, information, photo, richText];
