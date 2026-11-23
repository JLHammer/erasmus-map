/*
 * LanguageToggle: the DA/EN slider (Slider.tsx), alone in the top-left corner. Its
 * label names the language it switches to, in that language ("Switch to English"),
 * so a visitor who doesn't read the current language still finds it.
 *
 * The choice is remembered across reloads (languageStore.ts).
 */

import styled from "styled-components";

import { useLanguageStore } from "../hooks/store/languageStore";
import { useLanguage } from "../hooks/useLanguage";
import { SCREEN_MARGIN_PX } from "../lib/placement";
import { Slider } from "./Slider";

export function LanguageToggle() {
  const { language, t } = useLanguage();
  const toggleLanguage = useLanguageStore((s) => s.toggleLanguage);
  const { language: other, label } = t.otherLanguage;

  return (
    <Placed
      options={["DA", "EN"]}
      onRight={language === "en"}
      label={label}
      lang={other}
      onToggle={toggleLanguage}
    />
  );
}

const Placed = styled(Slider)`
  position: fixed;
  top: ${SCREEN_MARGIN_PX}px;
  left: ${SCREEN_MARGIN_PX}px;
`;
