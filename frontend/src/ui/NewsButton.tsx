/*
 * NewsButton: the round news icon, just left of the DA/EN toggle. It opens and closes
 * the news drawer (NewsPanel), and is lit while it's open. With the drawer shut it sits
 * in the top-left corner; on a wide screen it slides out beside the drawer's edge as
 * the drawer opens, so it stays where the finger can find it again. The drawer is
 * open from the start, so the button is mostly for closing it and opening it again.
 */

import { Newspaper } from "lucide-react";
import styled from "styled-components";

import { useNews } from "../hooks/queries/useNews";
import { isPanelOpen, useMapStore } from "../hooks/store/mapStore";
import { useLanguage } from "../hooks/useLanguage";
import { besideNewsDrawer } from "../lib/overlay/newsDrawer";
import { SCREEN_MARGIN_PX } from "../lib/overlay/placement";
import { NEWS_PANEL_ID } from "./NewsPanel";
import { PanelButton } from "./PanelButton";

export function NewsButton() {
  const open = useMapStore((s) => isPanelOpen(s, "news"));
  const { data: news } = useNews();
  const { t } = useLanguage();

  if (!news?.length) return null;

  return (
    <Placed
      icon={Newspaper}
      label={t.news}
      open={open}
      panelId={NEWS_PANEL_ID}
      onClick={() => useMapStore.getState().togglePanel("news")}
    />
  );
}

const Placed = styled(PanelButton)`
  top: ${SCREEN_MARGIN_PX}px;
  left: ${besideNewsDrawer(SCREEN_MARGIN_PX)};
`;
