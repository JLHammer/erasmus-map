/*
 * CreditsPanel: who made the site, and where the map's textures, map data, stars,
 * icons and software come from, with their licences. Opened from the © in the
 * bottom-left corner and placed just above it, so beside the news drawer while that's
 * open (lib/overlay/newsDrawer.ts).
 */

import { useId } from "react";
import {
  Code,
  Earth,
  Languages,
  MapIcon,
  Shapes,
  Sparkles,
  SunMoon,
  type LucideIcon,
} from "lucide-react";
import styled from "styled-components";

import { useMapStore } from "../hooks/store/mapStore";
import { useLanguage } from "../hooks/useLanguage";
import type { CreditId } from "../i18n/strings";
import { besideNewsDrawer } from "../lib/overlay/newsDrawer";
import { panelTouchHandlers } from "../lib/overlay/panelTouch";
import { PANEL_BOTTOM_PX, PANEL_TOP_PX, SCREEN_MARGIN_PX } from "../lib/overlay/placement";
import { upperCaseHeading } from "../styles/upperCaseHeading";
import { GithubIcon } from "./GithubIcon";
import {
  CLOSE_BUTTON_CLEARANCE_PX,
  CloseButton,
  Content,
  CONTENT_SIDE_PADDING_PX,
  Panel,
  Scroller,
  Title,
} from "./Panel";

/** For the credits button's aria-controls. */
export const CREDITS_PANEL_ID = "credits-panel";

const close = () => useMapStore.getState().setCreditsOpen(false);

/** The developer's name, on its own line at the top. Not translated, so not in strings.ts. */
const DEVELOPER_NAME = "Jens Tordenskjold Hammer";

/** The developer's GitHub name. Plain text, not a link: on the kiosk a link would leave the map. */
const GITHUB_NAME = "JLHammer";

/** The credit icons' size. */
const CREDIT_ICON_PX = 28;

/** The icon before each credit's heading, so the list is quick to scan. */
const CREDIT_ICONS: Record<CreditId, LucideIcon> = {
  surface: Earth,
  geography: MapIcon,
  countryNames: Languages,
  stars: Sparkles,
  sunAndMoon: SunMoon,
  icons: Shapes,
  software: Code,
};

export function CreditsPanel() {
  const creditsOpen = useMapStore((s) => s.creditsOpen);
  const { t } = useLanguage();
  const titleId = useId();

  if (!creditsOpen) return null;

  return (
    <Frame as="aside" id={CREDITS_PANEL_ID} aria-labelledby={titleId} {...panelTouchHandlers}>
      <CloseButton onClick={close} />
      <Scroller>
        {/* Only the title is beside the close button, so the rest can use the full width. */}
        <Content $clearCloseButton={false}>
          <CreditsTitle id={titleId}>{t.credits}</CreditsTitle>
          {/* One paragraph, so a screen reader reads it as one sentence. */}
          <Developer>
            <Byline>{t.developedBy}</Byline> <Name>{DEVELOPER_NAME}</Name>{" "}
            <span>{t.developerRole}</span>
          </Developer>
          <Github>
            <GithubIcon ring />
            <span>
              <VisuallyHidden>GitHub: </VisuallyHidden>
              {GITHUB_NAME}
            </span>
          </Github>
          <List>
            {t.creditItems.map((item) => {
              const Icon = CREDIT_ICONS[item.id];
              return (
                <Item key={item.id}>
                  <dt>
                    <Icon size={CREDIT_ICON_PX} aria-hidden="true" />
                    {item.title}
                  </dt>
                  <dd>
                    {item.text}
                    {item.licence && <Licence>{item.licence}</Licence>}
                  </dd>
                </Item>
              );
            })}
          </List>
        </Content>
      </Scroller>
    </Frame>
  );
}

/** Just above the button, like the settings panel on the other side. */
const Frame = styled(Panel)`
  position: fixed;
  left: ${besideNewsDrawer(SCREEN_MARGIN_PX)};
  bottom: ${PANEL_BOTTOM_PX}px;
  /* Stays below the buttons along the top edge. */
  max-height: calc(100dvh - ${PANEL_TOP_PX + PANEL_BOTTOM_PX}px);
`;

/** Keeps clear of the close button, which sits beside it. */
const CreditsTitle = styled(Title)`
  padding-right: ${CLOSE_BUTTON_CLEARANCE_PX - CONTENT_SIDE_PADDING_PX}px;
`;

const Developer = styled.p`
  display: flex;
  flex-direction: column;
  /* A little closer to the title and the GitHub line than the panel's usual 12px gap. */
  margin: -4px 0 -4px;
  font-size: ${({ theme }) => theme.fontSizePx.body}px;
`;

const Byline = styled.span`
  margin-bottom: 4px;
  color: ${({ theme }) => theme.colors.textMuted};
  font-size: ${({ theme }) => theme.fontSizePx.small}px;
`;

/** The developer's name: the panel's one big line after its title. */
const Name = styled.span`
  margin-bottom: 2px;
  font-size: ${({ theme }) => theme.fontSizePx.heading}px;
  font-weight: ${({ theme }) => theme.fontWeight.bold};
  line-height: ${({ theme }) => theme.lineHeight.tight};
`;

/** A credit's licence, on its own line under its source. */
const Licence = styled.span`
  display: block;
  color: ${({ theme }) => theme.colors.textMuted};
`;

const Github = styled.p`
  display: flex;
  align-items: center;
  gap: 8px;
  /* 12px down to the line, a little more than the 8px above it. */
  margin: 0;
  font-size: ${({ theme }) => theme.fontSizePx.body}px;
`;

/** Read out by screen readers only, since the icon says it on screen. */
const VisuallyHidden = styled.span`
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
`;

const List = styled.dl`
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin: 0;
  padding-top: 12px;
  border-top: 1px solid ${({ theme }) => theme.colors.glassBorder};
`;

const Item = styled.div`
  dt {
    ${upperCaseHeading}
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: ${({ theme }) => theme.fontSizePx.small}px;
  }

  /* Keeps its size when a long heading wraps onto two lines. */
  dt svg {
    flex-shrink: 0;
  }

  dd {
    margin: 2px 0 0;
    font-size: ${({ theme }) => theme.fontSizePx.body}px;
  }
`;
