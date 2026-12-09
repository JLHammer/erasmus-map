/*
 * NewsPanel: the news list, as a drawer down the left-hand side (lib/overlay/newsDrawer.ts).
 * On a wide screen it runs from top to bottom against the screen's edges, with only
 * its right edge drawn, and the news button, the DA/EN
 * toggle and the © beside it, and the map moves over to make room. On a narrow screen
 * it fills the left-hand side below the news button, above the ©, over the map.
 * It's open from the start, so passers-by see the news without touching anything,
 * and the idle reset opens it again. The news button opens and closes it.
 *
 * It stays in the page while shut, out of sight, so it can slide in and out.
 */

import { useId, useLayoutEffect, useRef } from "react";
import { PortableText } from "@portabletext/react";
import styled from "styled-components";

import { useNews } from "../hooks/queries/useNews";
import { useMapStore } from "../hooks/store/mapStore";
import { useLanguage } from "../hooks/useLanguage";
import { formatDate } from "../lib/content/dates";
import { plainText } from "../lib/content/richText";
import { NEWS_DRAWER_MIN_SCREEN_PX, NEWS_DRAWER_WIDTH_PX } from "../lib/overlay/newsDrawer";
import { panelTouchHandlers } from "../lib/overlay/panelTouch";
import { PANEL_BOTTOM_PX, PANEL_TOP_PX, SCREEN_MARGIN_PX } from "../lib/overlay/placement";
import type { NewsItem } from "../sanity/groq/news";
import { imageUrl } from "../sanity/image";
import { BackButton, Content, Panel, Photos, RichText, Scroller, Title } from "./Panel";

/** For the news button's aria-controls. */
export const NEWS_PANEL_ID = "news-panel";

/** A list item's thumbnail, in CSS pixels. Fetched at twice that, for a high-DPI screen. */
const THUMBNAIL_PX = 72;

/** Space above an item's text when it has no photo, clear of the back button. */
const BELOW_BUTTONS_PX = 68;

/** Marks the list's scrolling part, so opening the drawer again can start it at the top. */
const SCROLLER_ATTRIBUTE = "data-news-scroller";

const backToList = () => useMapStore.getState().openNewsItem(null);

export function NewsPanel() {
  const newsOpen = useMapStore((s) => s.newsOpen);
  const newsItemId = useMapStore((s) => s.newsItemId);
  const { data: news } = useNews();
  const { t } = useLanguage();
  const frameRef = useRef<HTMLElement>(null);

  // Opened again, the list starts at the top, as it did when the panel was first shown.
  useLayoutEffect(() => {
    if (newsOpen) frameRef.current?.querySelector(`[${SCROLLER_ATTRIBUTE}]`)?.scrollTo({ top: 0 });
  }, [newsOpen]);

  if (!news?.length) return null;
  // Back at the list when a refresh drops the open item (its stop date passed).
  const item = newsItemId ? news.find((n) => n._id === newsItemId) : undefined;

  return (
    <Frame
      ref={frameRef}
      as="aside"
      id={NEWS_PANEL_ID}
      aria-label={t.news}
      $open={newsOpen}
      // Shut, it's out of sight and out of reach of the keyboard and screen readers.
      inert={!newsOpen}
      {...panelTouchHandlers}
    >
      {/* Keyed, so each view starts scrolled to the top. */}
      {item ? <NewsArticle key={item._id} item={item} /> : <NewsList key="list" news={news} />}
    </Frame>
  );
}

function NewsList({ news }: { news: readonly NewsItem[] }) {
  const { locale, t } = useLanguage();
  const openNewsItem = useMapStore((s) => s.openNewsItem);
  const titleId = useId();

  return (
    <Scroller {...{ [SCROLLER_ATTRIBUTE]: "" }}>
      <Content $clearCloseButton={false}>
        <Title id={titleId}>{t.news}</Title>
      </Content>
      <List aria-labelledby={titleId}>
        {news.map((item) => {
          const image = item.images?.[0];
          return (
            <li key={item._id}>
              <ItemButton type="button" onClick={() => openNewsItem(item._id)}>
                {image ? (
                  <Thumbnail
                    src={imageUrl(image)
                      .width(THUMBNAIL_PX * 2)
                      .height(THUMBNAIL_PX * 2)
                      .fit("crop")
                      .url()}
                    // The title next to it says what the item is about.
                    alt=""
                    width={THUMBNAIL_PX}
                    height={THUMBNAIL_PX}
                    draggable={false}
                  />
                ) : (
                  <span aria-hidden="true" />
                )}
                <ItemText>
                  <DateLine>{formatDate(item.startDate, locale)}</DateLine>
                  <ItemTitle>{item.title}</ItemTitle>
                  <Excerpt>{plainText(item.content)}</Excerpt>
                </ItemText>
              </ItemButton>
            </li>
          );
        })}
      </List>
    </Scroller>
  );
}

function NewsArticle({ item }: { item: NewsItem }) {
  const { locale, t } = useLanguage();
  const titleId = useId();
  const images = item.images ?? [];

  return (
    <>
      <BackButton onClick={backToList} />
      <Scroller>
        <article aria-labelledby={titleId}>
          {images.length > 0 && <Photos images={images} />}
          <ArticleContent $clearCloseButton={false} $belowButtons={images.length === 0}>
            <DateLine>
              {formatDate(item.startDate, locale)}
              {item.author && <> · {t.byAuthor(item.author)}</>}
            </DateLine>
            <Title id={titleId}>{item.title}</Title>
            {item.content && (
              <RichText>
                <PortableText value={item.content} />
              </RichText>
            )}
          </ArticleContent>
        </article>
      </Scroller>
    </>
  );
}

/**
 * Slides in from the left edge as --news-progress (GlobalStyle) runs from 0 to 1, and
 * is hidden once it's out of sight, after the slide.
 */
const Frame = styled(Panel)<{ $open: boolean }>`
  position: fixed;
  /* Narrow screen: the left-hand side, between the buttons along the top and the credits button. */
  top: ${PANEL_TOP_PX}px;
  bottom: ${PANEL_BOTTOM_PX}px;
  left: ${SCREEN_MARGIN_PX}px;
  /* Shut, clear of the screen, shadow and all. */
  transform: translateX(calc((var(--news-progress) - 1) * (100% + 64px)));
  visibility: ${({ $open }) => ($open ? "visible" : "hidden")};
  transition: visibility 0s linear ${({ $open }) => ($open ? "0s" : "var(--news-seconds)")};

  /*
   * Wide screen: against the top, bottom and left edges, with only its right edge
   * drawn, moving its own width, as the things beside it do.
   */
  @media (min-width: ${NEWS_DRAWER_MIN_SCREEN_PX}px) {
    top: 0;
    bottom: 0;
    left: 0;
    width: ${NEWS_DRAWER_WIDTH_PX}px;
    border-width: 0 1px 0 0;
    border-radius: 0;
    transform: translateX(calc((var(--news-progress) - 1) * ${NEWS_DRAWER_WIDTH_PX}px));
  }
`;

const ArticleContent = styled(Content)<{ $belowButtons: boolean }>`
  ${({ $belowButtons }) => ($belowButtons ? `padding-top: ${BELOW_BUTTONS_PX}px;` : "")}
`;

const List = styled.ul`
  padding-bottom: 12px;
`;

/** The whole item is one button: thumbnail on the left, text on the right. */
const ItemButton = styled.button`
  display: grid;
  grid-template-columns: ${THUMBNAIL_PX}px 1fr;
  gap: 14px;
  width: 100%;
  padding: 14px 24px;
  border-top: 1px solid ${({ theme }) => theme.colors.glassBorder};
  text-align: left;
  transition: background-color 0.15s ease-out;

  li:last-child > & {
    border-bottom: 1px solid ${({ theme }) => theme.colors.glassBorder};
  }

  @media (hover: hover) {
    &:hover {
      background-color: ${({ theme }) => theme.colors.glass};
    }
  }

  &:active {
    background-color: ${({ theme }) => theme.colors.glass};
  }
`;

const Thumbnail = styled.img`
  width: ${THUMBNAIL_PX}px;
  height: ${THUMBNAIL_PX}px;
  border-radius: ${({ theme }) => theme.radiusPx.thumbnail}px;
  object-fit: cover;
`;

const ItemText = styled.span`
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
`;

const DateLine = styled.span`
  color: ${({ theme }) => theme.colors.textMuted};
  font-size: ${({ theme }) => theme.fontSizePx.small}px;
`;

const ItemTitle = styled.span`
  font-size: ${({ theme }) => theme.fontSizePx.subheading}px;
  font-weight: ${({ theme }) => theme.fontWeight.semibold};
  line-height: ${({ theme }) => theme.lineHeight.snug};
`;

/** The start of the text, cut off after two lines. */
const Excerpt = styled.span`
  display: -webkit-box;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  color: ${({ theme }) => theme.colors.textMuted};
  font-size: ${({ theme }) => theme.fontSizePx.detail}px;
  line-height: ${({ theme }) => theme.lineHeight.relaxed};
`;
