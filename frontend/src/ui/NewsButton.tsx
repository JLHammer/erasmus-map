/*
 * NewsButton: the round news icon, just left of the DA/EN slider. It opens and closes
 * the news drawer (NewsPanel), and is lit while it's open. With the drawer shut it sits
 * in the top-left corner; on a wide screen it slides out beside the drawer's edge as
 * the drawer opens, so it stays where the finger can find it again. The drawer is
 * open from the start, so the button is mostly for closing it and opening it again.
 */

import { Newspaper } from "lucide-react";
import styled from "styled-components";

import { useNews } from "../hooks/queries/useNews";
import { useMapStore } from "../hooks/store/mapStore";
import { useLanguage } from "../hooks/useLanguage";
import { SCREEN_MARGIN_PX } from "../lib/placement";
import { NEWS_PANEL_ID } from "./NewsPanel";
import { besideNewsDrawer, roundButton } from "./panelStyles";

export function NewsButton() {
  const newsOpen = useMapStore((s) => s.newsOpen);
  const toggleNews = useMapStore((s) => s.toggleNews);
  const { data: news } = useNews();
  const { t } = useLanguage();

  if (!news?.length) return null;

  return (
    <Button
      type="button"
      aria-label={t.news}
      aria-expanded={newsOpen}
      aria-controls={NEWS_PANEL_ID}
      onClick={toggleNews}
    >
      <Newspaper size={22} aria-hidden="true" />
    </Button>
  );
}

const Button = styled.button`
  ${roundButton}
  position: fixed;
  top: ${SCREEN_MARGIN_PX}px;
  left: ${besideNewsDrawer(SCREEN_MARGIN_PX)};
  background-color: ${({ theme }) => theme.colors.glass};
  backdrop-filter: blur(8px);
`;
