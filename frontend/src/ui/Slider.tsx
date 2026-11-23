/*
 * Slider: a two-sided pill switch, shared by the DA/EN slider (LanguageToggle) and
 * the 2D/3D slider (ViewToggle). Both options show side by side, and a white knob
 * slides under the one that's on; a tap anywhere on it switches to the other.
 *
 * The option texts are hidden from screen readers: the caller's `label` names what
 * a tap switches to instead. The caller places it on screen through `className`
 * (wrap it with styled()).
 */

import styled from "styled-components";

import {
  SLIDER_KNOB_INSET_PX as KNOB_INSET_PX,
  SLIDER_OPTION_WIDTH_PX as OPTION_WIDTH_PX,
  ROUND_BUTTON_SIZE_PX,
} from "./panelStyles";

interface SliderProps {
  /** The two sides' texts, left to right. */
  options: [string, string];
  /** Whether the right-hand option is the one that's on. */
  onRight: boolean;
  /** What a tap switches to, for screen readers and the browser checks. */
  label: string;
  /** The label's language, when it isn't the page's (the language slider's). */
  lang?: string;
  onToggle: () => void;
  className?: string;
}

export function Slider({ options, onRight, label, lang, onToggle, className }: SliderProps) {
  return (
    <Track type="button" className={className} lang={lang} aria-label={label} onClick={onToggle}>
      <Knob $onRight={onRight} aria-hidden="true" />
      {options.map((text, i) => (
        <Option key={text} $active={(i === 1) === onRight} aria-hidden="true">
          {text}
        </Option>
      ))}
    </Track>
  );
}

const Track = styled.button`
  /* Holds the knob; the caller's position: fixed replaces it. */
  position: relative;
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

/** The white pill under the option that's on. */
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
