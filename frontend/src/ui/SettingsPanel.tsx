/*
 * SettingsPanel: switches and sliders for everything in lib/settings.ts, opened from
 * the gear in the bottom-right corner and docked just above it.
 *
 * It draws itself from the SETTINGS list: each setting gets the control for its kind
 * (a switch, a slider, or a row of choices), grouped under headings in the order of
 * the list. Changes apply at once, so the effect can be watched on the map, and the
 * map stays as it is while the panel is open. "Reset to defaults" puts every setting
 * back.
 *
 * Its headings and labels are in i18n/strings.ts, in Danish and English, and the
 * values are shown in the language's locale ("20 %" in Danish, "20%" in English).
 * Like the other panels it counts touches, so background refetches wait while it's used.
 */

import { useId, type PointerEvent } from "react";
import styled, { css } from "styled-components";

import { useMapStore } from "../hooks/store/mapStore";
import { useSettingsStore } from "../hooks/store/settingsStore";
import { useLanguage } from "../hooks/useLanguage";
import { SCREEN_MARGIN_PX } from "../lib/placement";
import {
  formatSettingValue,
  SETTING_KEYS,
  SETTINGS,
  snapToSlider,
  type KeyOfKind,
  type SettingGroup,
  type SettingKey,
} from "../lib/settings";
import { CloseButton, Content, Panel, Scroller, Title } from "./Panel";
import { DOCKED_PANEL_TOP_PX, SETTINGS_PANEL_BOTTOM_PX } from "./panelStyles";

/** For the settings button's aria-controls. */
export const SETTINGS_PANEL_ID = "settings-panel";

/** The settings in the order of the list, split into their groups. */
const GROUPS = SETTING_KEYS.reduce<{ group: SettingGroup; keys: SettingKey[] }[]>((groups, key) => {
  const group = SETTINGS[key].group;
  const last = groups.at(-1);
  if (last?.group === group) last.keys.push(key);
  else groups.push({ group, keys: [key] });
  return groups;
}, []);

const close = () => useMapStore.getState().setSettingsOpen(false);
const reset = () => useSettingsStore.getState().resetSettings();
const handlePointerDown = (event: PointerEvent) =>
  useMapStore.getState().touchStart(event.timeStamp);
const handlePointerUp = (event: PointerEvent) => useMapStore.getState().touchEnd(event.timeStamp);

export function SettingsPanel() {
  const settingsOpen = useMapStore((s) => s.settingsOpen);
  const { t } = useLanguage();
  const titleId = useId();

  if (!settingsOpen) return null;

  return (
    <Box
      as="aside"
      id={SETTINGS_PANEL_ID}
      aria-labelledby={titleId}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
    >
      <CloseButton onClick={close} />
      <Scroller>
        <Content $clearCloseButton>
          <Title id={titleId}>{t.settings}</Title>
          {GROUPS.map(({ group, keys }) => (
            <Group key={group}>
              <GroupTitle>{t.settingGroups[group]}</GroupTitle>
              {keys.map((key) => (
                <Setting key={key} settingKey={key} />
              ))}
            </Group>
          ))}
          <ResetButton type="button" onClick={reset}>
            {t.resetSettings}
          </ResetButton>
        </Content>
      </Scroller>
    </Box>
  );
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
  right: ${SCREEN_MARGIN_PX}px;
  bottom: ${SETTINGS_PANEL_BOTTOM_PX}px;
  width: min(340px, calc(100vw - 32px));
  /* Stays below the buttons along the top edge. */
  max-height: calc(100dvh - ${DOCKED_PANEL_TOP_PX + SETTINGS_PANEL_BOTTOM_PX}px);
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
