/*
 * SettingsPanel: switches and sliders for everything in lib/settings.ts, opened from
 * the gear in the bottom-right corner. It fills the right-hand side, from below the
 * 2D/3D slider and the info button down to the gear, as the news fills the left.
 *
 * It has two pages, drawn from the SETTINGS list (the switches placed in the dock,
 * ui/Dock.tsx, aren't in it):
 * - The main page: the plain on/off settings, a row to the Advanced page, and
 *   "Reset to defaults", which puts every setting back, the advanced ones and the
 *   dock's too.
 * - Advanced: the finer tuning (settings with `advanced: true`), with a back button
 *   in the top-left corner like a news item's.
 * Each setting gets the control for its kind (a switch, a slider, or a row of
 * choices), grouped under headings in the order of the list. It always opens on the
 * main page, as closing it (or the idle reset) unmounts the pages.
 *
 * Changes apply at once, so the effect can be watched on the map, and the map stays
 * as it is while the panel is open. They're saved, so they stay over a reload and
 * the idle reset until someone resets them.
 *
 * Its headings and labels are in i18n/strings.ts, in Danish and English, and the
 * values are shown in the language's locale ("20 %" in Danish, "20%" in English).
 * Like the other panels it counts touches, so background refetches wait while it's used.
 */

import { useId, useState, type PointerEvent } from "react";
import { ChevronRight } from "lucide-react";
import styled, { css } from "styled-components";

import { useMapStore } from "../hooks/store/mapStore";
import { useSettingsStore } from "../hooks/store/settingsStore";
import { useLanguage } from "../hooks/useLanguage";
import { SCREEN_MARGIN_PX } from "../lib/placement";
import {
  formatSettingValue,
  settingGroups,
  SETTINGS,
  snapToSlider,
  type KeyOfKind,
  type SettingKey,
} from "../lib/settings";
import { BackButton, CloseButton, Content, Panel, Scroller, Title } from "./Panel";
import { DOCKED_PANEL_BOTTOM_PX, DOCKED_PANEL_TOP_PX } from "./panelStyles";

/** For the settings button's aria-controls. */
export const SETTINGS_PANEL_ID = "settings-panel";

const MAIN_GROUPS = settingGroups("main");
const ADVANCED_GROUPS = settingGroups("advanced");

const close = () => useMapStore.getState().setSettingsOpen(false);
const reset = () => useSettingsStore.getState().resetSettings();
const handlePointerDown = (event: PointerEvent) =>
  useMapStore.getState().touchStart(event.timeStamp);
const handlePointerUp = (event: PointerEvent) => useMapStore.getState().touchEnd(event.timeStamp);

export function SettingsPanel() {
  const settingsOpen = useMapStore((s) => s.settingsOpen);
  // Mounted only while open, so the page starts at the main one each time.
  return settingsOpen ? <SettingsPages /> : null;
}

function SettingsPages() {
  const [advanced, setAdvanced] = useState(false);
  const { t } = useLanguage();
  const titleId = useId();

  return (
    <Box
      as="aside"
      id={SETTINGS_PANEL_ID}
      aria-labelledby={titleId}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
    >
      {advanced && <BackButton onClick={() => setAdvanced(false)} />}
      <CloseButton onClick={close} />
      {/* Keyed, so each page starts scrolled to the top. */}
      <Scroller key={advanced ? "advanced" : "main"}>
        {advanced ? (
          <Content $clearCloseButton>
            <AdvancedTitle id={titleId}>{t.advancedTitle}</AdvancedTitle>
            <Groups groups={ADVANCED_GROUPS} />
          </Content>
        ) : (
          <Content $clearCloseButton>
            <Title id={titleId}>{t.settings}</Title>
            <Groups groups={MAIN_GROUPS} />
            <AdvancedRow type="button" onClick={() => setAdvanced(true)}>
              <span>{t.advancedSettings}</span>
              <ChevronRight size={22} strokeWidth={2.5} absoluteStrokeWidth aria-hidden="true" />
            </AdvancedRow>
            <ResetButton type="button" onClick={reset}>
              {t.resetSettings}
            </ResetButton>
          </Content>
        )}
      </Scroller>
    </Box>
  );
}

function Groups({ groups }: { groups: ReturnType<typeof settingGroups> }) {
  const { t } = useLanguage();
  return groups.map(({ group, keys }) => (
    <Group key={group}>
      <GroupTitle>{t.settingGroups[group]}</GroupTitle>
      {keys.map((key) => (
        <Setting key={key} settingKey={key} />
      ))}
    </Group>
  ));
}

// Checking the kind doesn't narrow the key's type, hence the casts.
function Setting({ settingKey }: { settingKey: SettingKey }) {
  switch (SETTINGS[settingKey].kind) {
    case "switch":
      return <SwitchControl settingKey={settingKey as KeyOfKind<"switch">} />;
    case "slider":
      return <SliderControl settingKey={settingKey as KeyOfKind<"slider">} />;
    case "choice":
      return <ChoiceControl settingKey={settingKey as KeyOfKind<"choice">} />;
  }
}

/** The whole row is the switch, so it's easy to hit with a finger. */
function SwitchControl({ settingKey }: { settingKey: KeyOfKind<"switch"> }) {
  const { t } = useLanguage();
  const on = useSettingsStore((s) => s[settingKey]);
  const setSetting = useSettingsStore((s) => s.setSetting);

  return (
    <SwitchRow
      type="button"
      role="switch"
      aria-checked={on}
      onClick={() => setSetting(settingKey, !on)}
    >
      <span>{t.settingLabels[settingKey]}</span>
      <Track $on={on} aria-hidden="true">
        <Knob $on={on} />
      </Track>
    </SwitchRow>
  );
}

function SliderControl({ settingKey }: { settingKey: KeyOfKind<"slider"> }) {
  const def = SETTINGS[settingKey];
  const value = useSettingsStore((s) => s[settingKey]);
  const setSetting = useSettingsStore((s) => s.setSetting);
  const { locale, t } = useLanguage();
  const id = useId();
  const text = formatSettingValue(value, def.unit, locale);

  return (
    <Field>
      <FieldLine>
        <label htmlFor={id}>{t.settingLabels[settingKey]}</label>
        <Value>{text}</Value>
      </FieldLine>
      <Range
        id={id}
        type="range"
        min={def.min}
        max={def.max}
        step={def.step}
        value={value}
        aria-valuetext={text}
        onChange={(event) => setSetting(settingKey, snapToSlider(def, Number(event.target.value)))}
      />
    </Field>
  );
}

function ChoiceControl({ settingKey }: { settingKey: KeyOfKind<"choice"> }) {
  const def = SETTINGS[settingKey];
  const value = useSettingsStore((s) => s[settingKey]);
  const setSetting = useSettingsStore((s) => s.setSetting);
  const { locale, t } = useLanguage();
  const labelId = useId();

  return (
    <Field>
      <FieldLine>
        <span id={labelId}>{t.settingLabels[settingKey]}</span>
      </FieldLine>
      <Choices role="group" aria-labelledby={labelId}>
        {def.options.map((option) => (
          <Choice
            key={option}
            type="button"
            aria-pressed={option === value}
            $on={option === value}
            onClick={() => setSetting(settingKey, option)}
          >
            {formatSettingValue(option, def.unit, locale)}
          </Choice>
        ))}
      </Choices>
    </Field>
  );
}

const Box = styled(Panel)`
  position: fixed;
  /* The whole right-hand side, between the buttons along the top and the gear. */
  top: ${DOCKED_PANEL_TOP_PX}px;
  right: ${SCREEN_MARGIN_PX}px;
  bottom: ${DOCKED_PANEL_BOTTOM_PX}px;
`;

/** The Advanced page's heading sits between the back and close buttons; the settings below line up with the main page's. */
const AdvancedTitle = styled(Title)`
  padding-left: 56px;
`;

const Group = styled.section`
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding-top: 12px;
  border-top: 1px solid ${({ theme }) => theme.colors.glassBorder};
`;

const GroupTitle = styled.h3`
  color: ${({ theme }) => theme.colors.textMuted};
  font-size: 13px;
  font-weight: 600;
  letter-spacing: 0.04em;
  text-transform: uppercase;
`;

const SwitchRow = styled.button`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  min-height: 44px;
  font-size: 15px;
  text-align: left;
`;

const Track = styled.span<{ $on: boolean }>`
  position: relative;
  flex: none;
  width: 44px;
  height: 26px;
  border: 1px solid ${({ theme }) => theme.colors.glassBorder};
  border-radius: 999px;
  background-color: ${({ theme, $on }) => ($on ? theme.colors.text : theme.colors.glass)};
  transition: background-color 0.15s ease-out;
`;

const Knob = styled.span<{ $on: boolean }>`
  position: absolute;
  top: 2px;
  left: 2px;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background-color: ${({ theme, $on }) => ($on ? theme.colors.background : theme.colors.text)};
  transform: translateX(${({ $on }) => ($on ? 18 : 0)}px);
  transition:
    transform 0.15s ease-out,
    background-color 0.15s ease-out;
`;

const Field = styled.div`
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 8px 0;
  font-size: 15px;
`;

const FieldLine = styled.div`
  display: flex;
  justify-content: space-between;
  gap: 16px;
`;

const Value = styled.span`
  color: ${({ theme }) => theme.colors.textMuted};
  font-variant-numeric: tabular-nums;
`;

/** Leads to the Advanced page: a full-width row, like a switch's, with a chevron. */
const AdvancedRow = styled.button`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  min-height: 52px;
  padding-top: 8px;
  border-top: 1px solid ${({ theme }) => theme.colors.glassBorder};
  font-size: 15px;
  font-weight: 600;
  text-align: left;
`;

const Range = styled.input`
  width: 100%;
  /* Tall enough for a finger, though the bar itself is thin. */
  height: 32px;
  accent-color: ${({ theme }) => theme.colors.text};
  touch-action: none;
`;

const Choices = styled.div`
  display: flex;
  gap: 8px;
`;

const pill = css`
  min-height: 40px;
  padding: 0 16px;
  border: 1px solid ${({ theme }) => theme.colors.glassBorder};
  border-radius: 999px;
  font-size: 15px;
  font-weight: 600;
  transition:
    background-color 0.15s ease-out,
    color 0.15s ease-out,
    transform 0.1s ease-out;

  &:active {
    transform: scale(0.95);
  }
`;

const Choice = styled.button<{ $on: boolean }>`
  ${pill}
  flex: 1;
  background-color: ${({ theme, $on }) => ($on ? theme.colors.text : theme.colors.glass)};
  color: ${({ theme, $on }) => ($on ? theme.colors.background : theme.colors.text)};
`;

const ResetButton = styled.button`
  ${pill}
  align-self: flex-start;
  margin-top: 8px;
  background-color: ${({ theme }) => theme.colors.glass};
`;
