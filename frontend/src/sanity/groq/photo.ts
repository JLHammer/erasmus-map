import { translated } from "../languages";

/**
 * A photo's fields, as the panels show it: the image with its crop and hotspot, its
 * caption in the screen's language, and its photographer. Shared by the activities',
 * the news' and the information's queries, so every photo comes the same way.
 */
export const PHOTO_FIELDS = `
  asset,
  hotspot,
  crop,
  "title": ${translated("title")},
  author
`;
