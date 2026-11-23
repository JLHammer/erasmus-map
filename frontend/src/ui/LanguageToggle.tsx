/*
 * LanguageToggle: the DA/EN slider (Slider.tsx) in the top-left corner, just right
 * of the news button. When there's no news, and so no news button, it moves into
 * the corner. Its label names the language it switches to, in that language
 * ("Switch to English"), so a visitor who doesn't read the current language still
 * finds it.
 *
 * The choice is remembered across reloads (languageStore.ts).
 */

import styled from "styled-components";

import { useNews } from "../hooks/queries/useNews";
import { useLanguageStore } from "../hooks/store/languageStore";
import { useLanguage } from "../hooks/useLanguage";
import { SCREEN_MARGIN_PX } from "../lib/placement";
import { LANGUAGE_TOGGLE_LEFT_PX } from "./panelStyles";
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
  left: ${({ $inCorner }) => ($inCorner ? SCREEN_MARGIN_PX : LANGUAGE_TOGGLE_LEFT_PX)}px;
`;
