/*
 * SettingsPanel: switches and sliders for everything in lib/overlay/settings.ts, opened from
 * the gear in the bottom-right corner. It fills the right-hand side, from below the
 * 2D/3D toggle and the info button down to the gear. Its main page opens with a few
 * numbers about what the map shows (ui/SettingsStats.tsx).
 */

import { useId, useState } from "react";
import { ChevronRight } from "lucide-react";
import styled, { css } from "styled-components";

import { useMapStore } from "../hooks/store/mapStore";
import { useSettingsStore } from "../hooks/store/settingsStore";
import { useLanguage } from "../hooks/useLanguage";
import { PANEL_BOTTOM_PX, PANEL_TOP_PX, SCREEN_MARGIN_PX } from "../lib/overlay/placement";
import {
  formatSettingValue,
  isKeyOfKind,
  settingGroups,
  SETTINGS,
  snapToSlider,
  type KeyOfKind,
  type SettingKey,
} from "../lib/overlay/settings";
import { pillButton } from "../styles/pillButton";
import { rangeFill, rangeSlider } from "../styles/rangeSlider";
import { theme } from "../styles/theme";
import { upperCaseHeading } from "../styles/upperCaseHeading";
import { BackButton, CloseButton, Content, Panel, Scroller, Title } from "./Panel";
import { SettingsStats } from "./SettingsStats";
import { SettingSwitch } from "./SettingSwitch";

/** For the settings button's aria-controls. */
export const SETTINGS_PANEL_ID = "settings-panel";

const MAIN_GROUPS = settingGroups("main");
const ADVANCED_GROUPS = settingGroups("advanced");

const close = () => useMapStore.getState().setPanelOpen("settings", false);
const reset = () => useSettingsStore.getState().resetSettings();

export function SettingsPanel() {
  const settingsOpen = useMapStore((s) => s.rightPanel === "settings");
  // Mounted only while open, so the page starts at the main one each time.
  return settingsOpen ? <SettingsPages /> : null;
}

function SettingsPages() {
  const [advanced, setAdvanced] = useState(false);
  const { t } = useLanguage();
  const titleId = useId();

  return (
    <Frame as="aside" id={SETTINGS_PANEL_ID} aria-labelledby={titleId}>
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
            <SettingsStats />
            <Groups groups={MAIN_GROUPS} />
            <AdvancedRow type="button" onClick={() => setAdvanced(true)}>
              <span>{t.advancedSettings}</span>
              <ChevronRight
                size={theme.iconPx.chevron}
                strokeWidth={theme.iconBoldStrokePx}
                absoluteStrokeWidth
                aria-hidden="true"
              />
            </AdvancedRow>
            <ResetButton type="button" onClick={reset}>
              {t.resetSettings}
            </ResetButton>
          </Content>
        )}
      </Scroller>
    </Frame>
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

function Setting({ settingKey }: { settingKey: SettingKey }) {
  if (isKeyOfKind(settingKey, "switch")) return <SettingSwitch settingKey={settingKey} />;
  if (isKeyOfKind(settingKey, "slider")) return <SliderControl settingKey={settingKey} />;
  return <ChoiceControl settingKey={settingKey} />;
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
        style={rangeFill(value, def.min, def.max)}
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

const Frame = styled(Panel)`
  position: fixed;
  /* The whole right-hand side, between the buttons along the top and the gear. */
  top: ${PANEL_TOP_PX}px;
  right: ${SCREEN_MARGIN_PX}px;
  bottom: ${PANEL_BOTTOM_PX}px;
`;

/**
 * The Advanced page's heading sits between the back and close buttons; the settings below
 * line up with the main page's.
 */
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
  ${upperCaseHeading}
  font-size: ${({ theme }) => theme.fontSizePx.small}px;
`;

const Field = styled.div`
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 8px 0;
  font-size: ${({ theme }) => theme.fontSizePx.body}px;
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
  font-size: ${({ theme }) => theme.fontSizePx.body}px;
  font-weight: ${({ theme }) => theme.fontWeight.semibold};
  text-align: left;
`;

const Range = styled.input`
  ${rangeSlider}
`;

const Choices = styled.div`
  display: flex;
  gap: 8px;
`;

const pill = css`
  ${pillButton}
  min-height: 40px;
  padding: 0 16px;
  font-size: ${({ theme }) => theme.fontSizePx.body}px;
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
