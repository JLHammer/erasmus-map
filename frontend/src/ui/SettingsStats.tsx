/*
 * SettingsStats: a few numbers at the top of the settings panel's main page, about what
 * the map is showing right now: activities, places, countries and news.
 */

import { useMemo } from "react";
import styled from "styled-components";

import { useActivities } from "../hooks/queries/useActivities";
import { useNews } from "../hooks/queries/useNews";
import { useLanguage } from "../hooks/useLanguage";
import { contentStats, STAT_KEYS } from "../lib/overlay/stats";
import { upperCaseHeading } from "../styles/upperCaseHeading";

export function SettingsStats() {
  const { data: activities } = useActivities();
  const { data: news } = useNews();
  const { locale, t } = useLanguage();
  const stats = useMemo(
    () => contentStats(activities ?? [], news?.length ?? 0),
    [activities, news],
  );
  const format = new Intl.NumberFormat(locale);
  // Dashes until the activities first load, rather than zeros that look like none.
  const loaded = activities !== undefined;

  return (
    <Section aria-label={t.statsTitle}>
      <GroupTitle aria-hidden="true">{t.statsTitle}</GroupTitle>
      <Grid>
        {STAT_KEYS.map((key) => (
          <Tile key={key}>
            {/* The label comes first, as a <dt> must; column-reverse puts the number on top. */}
            <Label>{t.statLabels[key]}</Label>
            <Figure>{loaded ? format.format(stats[key]) : "–"}</Figure>
          </Tile>
        ))}
      </Grid>
    </Section>
  );
}

const Section = styled.section`
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-bottom: 12px;
`;

const GroupTitle = styled.h3`
  ${upperCaseHeading}
  font-size: ${({ theme }) => theme.fontSizePx.small}px;
`;

const Grid = styled.dl`
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
  margin: 0;
`;

const Tile = styled.div`
  display: flex;
  flex-direction: column-reverse;
  gap: 2px;
  padding: 10px 12px;
  border-radius: 12px;
  background-color: ${({ theme }) => theme.colors.glass};
`;

const Figure = styled.dd`
  margin: 0;
  font-size: ${({ theme }) => theme.fontSizePx.title}px;
  font-weight: ${({ theme }) => theme.fontWeight.bold};
  line-height: ${({ theme }) => theme.lineHeight.tight};
  font-variant-numeric: tabular-nums;
`;

const Label = styled.dt`
  color: ${({ theme }) => theme.colors.textMuted};
  font-size: ${({ theme }) => theme.fontSizePx.small}px;
`;
