/*
 * LanguageToggle: the DA/EN slider, alone in the top-left corner. Both languages
 * show side by side, and a knob slides under the one on screen; a tap anywhere on
 * it switches to the other. Its label names the language it switches to, in that
 * language ("Switch to English"), so a visitor who doesn't read the current
 * language still finds it.
 *
 * The choice is remembered across reloads (languageStore.ts).
 */

import styled from "styled-components";

import { useLanguageStore } from "../hooks/store/languageStore";
import { useLanguage } from "../hooks/useLanguage";
import { SCREEN_MARGIN_PX } from "../lib/placement";
import type { Language } from "../sanity/languages";
import {
  LANGUAGE_KNOB_INSET_PX as KNOB_INSET_PX,
  LANGUAGE_OPTION_WIDTH_PX as OPTION_WIDTH_PX,
  ROUND_BUTTON_SIZE_PX,
} from "./panelStyles";

/** The two sides of the slider, left to right. */
const OPTIONS: { language: Language; short: string }[] = [
  { language: "da", short: "DA" },
  { language: "en", short: "EN" },
];

export function LanguageToggle() {
  const { language, t } = useLanguage();
  const toggleLanguage = useLanguageStore((s) => s.toggleLanguage);
  const { language: other, label } = t.otherLanguage;

  return (
    <Slider type="button" lang={other} aria-label={label} onClick={toggleLanguage}>
      <Knob $onRight={language === OPTIONS[1].language} aria-hidden="true" />
      {OPTIONS.map((option) => (
        <Option key={option.language} $active={option.language === language} aria-hidden="true">
          {option.short}
        </Option>
      ))}
    </Slider>
  );
}

const Slider = styled.button`
  position: fixed;
  top: ${SCREEN_MARGIN_PX}px;
  left: ${SCREEN_MARGIN_PX}px;
  display: flex;
  height: ${ROUND_BUTTON_SIZE_PX}px;
  padding: 0 ${KNOB_INSET_PX}px;
  border: 1px solid ${({ theme }) => theme.colors.glassBorder};
  border-radius: 999px;
  background-color: ${({ theme }) => theme.colors.glass};
  backdrop-filter: blur(8px);
  font-size: 15px;
  font-weight: 700;
  letter-spacing: 0.04em;
  transition: transform 0.1s ease-out;

  /* The same press-in as the round buttons. */
  &:active {
    transform: scale(0.95);
  }
`;

/** The white pill under the language on screen. */
const Knob = styled.span<{ $onRight: boolean }>`
  position: absolute;
  top: ${KNOB_INSET_PX - 1}px;
  bottom: ${KNOB_INSET_PX - 1}px;
  left: ${KNOB_INSET_PX}px;
  width: ${OPTION_WIDTH_PX}px;
  border-radius: 999px;
  background-color: ${({ theme }) => theme.colors.text};
  transform: translateX(${({ $onRight }) => ($onRight ? OPTION_WIDTH_PX : 0)}px);
  transition: transform 0.2s ease-out;

  @media (prefers-reduced-motion: reduce) {
    transition: none;
  }
`;

const Option = styled.span<{ $active: boolean }>`
  position: relative;
  display: grid;
  place-items: center;
  width: ${OPTION_WIDTH_PX}px;
  color: ${({ theme, $active }) => ($active ? theme.colors.background : theme.colors.textMuted)};
  transition: color 0.2s ease-out;
`;
