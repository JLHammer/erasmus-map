/*
 * LanguageToggle: the DA/EN slider (Slider.tsx) in the top-left corner, just right
 * of the news button, sliding out with it beside the news drawer (lib/newsDrawer.ts).
 *
 * The choice is remembered across reloads (languageStore.ts).
 */

import styled from "styled-components";

import { useNews } from "../hooks/queries/useNews";
import { useLanguageStore } from "../hooks/store/languageStore";
import { useLanguage } from "../hooks/useLanguage";
import { SCREEN_MARGIN_PX } from "../lib/placement";
import { besideNewsDrawer, LANGUAGE_TOGGLE_LEFT_PX } from "./panelStyles";
import { Slider } from "./Slider";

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
      options={["DA", "EN"]}
      onRight={language === "en"}
      label={label}
      lang={other}
      onToggle={toggleLanguage}
    />
  );
}

const Placed = styled(Slider)<{ $inCorner: boolean }>`
  position: fixed;
  top: ${SCREEN_MARGIN_PX}px;
  left: ${({ $inCorner }) =>
    $inCorner ? `${SCREEN_MARGIN_PX}px` : besideNewsDrawer(LANGUAGE_TOGGLE_LEFT_PX)};
`;
