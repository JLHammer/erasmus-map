/*
 * LanguageToggle: the DA/EN toggle (Toggle.tsx) in the top-left corner, just right
 * of the news button, sliding out with it beside the news drawer (lib/overlay/newsDrawer.ts).
 *
 * The choice is remembered across reloads (languageStore.ts).
 */

import styled from "styled-components";

import { useNews } from "../hooks/queries/useNews";
import { useLanguageStore } from "../hooks/store/languageStore";
import { useLanguage } from "../hooks/useLanguage";
import { besideNewsDrawer } from "../lib/overlay/newsDrawer";
import { LANGUAGE_TOGGLE_LEFT_PX, SCREEN_MARGIN_PX } from "../lib/overlay/placement";
import { LANGUAGES } from "../sanity/languages";
import { Toggle } from "./Toggle";

export function LanguageToggle() {
  const { language, t } = useLanguage();
  const toggleLanguage = useLanguageStore((s) => s.toggleLanguage);
  const { language: other, label } = t.otherLanguage;
  // Only once the news is known to be empty, so it doesn't jump while it loads.
  const { data: news } = useNews();
  const inCorner = news?.length === 0;

  return (
    <Placed
      $inCorner={inCorner}
      options={[LANGUAGES[0].toUpperCase(), LANGUAGES[1].toUpperCase()]}
      onRight={language === LANGUAGES[1]}
      label={label}
      lang={other}
      onToggle={toggleLanguage}
    />
  );
}

const Placed = styled(Toggle)<{ $inCorner: boolean }>`
  position: fixed;
  top: ${SCREEN_MARGIN_PX}px;
  left: ${({ $inCorner }) =>
    $inCorner ? `${SCREEN_MARGIN_PX}px` : besideNewsDrawer(LANGUAGE_TOGGLE_LEFT_PX)};
`;
