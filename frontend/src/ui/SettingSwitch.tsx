/*
 * SettingSwitch: an on/off setting as a row with its name and a switch, shared by the
 * settings panel and the accessibility panel.
 */

import styled from "styled-components";

import { useSettingsStore } from "../hooks/store/settingsStore";
import { useLanguage } from "../hooks/useLanguage";
import type { KeyOfKind } from "../lib/overlay/settings";

/** The whole row is the switch, so it's easy to hit with a finger. */
export function SettingSwitch({ settingKey }: { settingKey: KeyOfKind<"switch"> }) {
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

const SwitchRow = styled.button`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  min-height: 44px;
  font-size: ${({ theme }) => theme.fontSizePx.body}px;
  text-align: left;
`;

const Track = styled.span<{ $on: boolean }>`
  position: relative;
  flex: none;
  width: 44px;
  height: 26px;
  border: 1px solid ${({ theme }) => theme.colors.glassBorder};
  border-radius: ${({ theme }) => theme.radiusPx.pill}px;
  background-color: ${({ theme, $on }) => ($on ? theme.colors.text : theme.colors.glass)};
  transition: background-color 0.15s ease-out;
`;

const Knob = styled.span<{ $on: boolean }>`
  position: absolute;
  top: 2px;
  left: 2px;
  width: 20px;
  height: 20px;
  border-radius: ${({ theme }) => theme.radiusPercent.round}%;
  background-color: ${({ theme, $on }) => ($on ? theme.colors.background : theme.colors.text)};
  transform: translateX(${({ $on }) => ($on ? 18 : 0)}px);
  transition:
    transform 0.15s ease-out,
    background-color 0.15s ease-out;
`;
