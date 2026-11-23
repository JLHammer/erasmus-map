/*
 * NewsPanel: the news list, docked on the left below the news button and the DA/EN
 * slider. It's open from the start, so passers-by see the news without touching
 * anything, and the idle reset opens it again (see newsOpen in mapStore.ts).
 *
 * The list shows the news that's on right now, newest first: a thumbnail of the
 * first photo, the date, the title and the start of the text. Tapping an item opens
 * it in the same panel, with its photos, author and full text, and a back button
 * to the list.
 *
 * Like InfoPanel it is plain DOM next to the Canvas, and counts touches so
 * background refetches wait while someone reads or scrolls. It stays mounted while
 * closed, so the query keeps refreshing. With no news to show, there's no panel.
 */

import { useId, type PointerEvent } from "react";
import { PortableText } from "@portabletext/react";
import { ArrowLeft } from "lucide-react";
import styled from "styled-components";

import { useNews } from "../hooks/queries/useNews";
import { useMapStore } from "../hooks/store/mapStore";
import { useLanguage } from "../hooks/useLanguage";
import { formatDate } from "../lib/dates";
import { SCREEN_MARGIN_PX } from "../lib/placement";
import { plainText } from "../lib/richText";
import type { NewsItem } from "../sanity/groq/news";
import { imageUrl } from "../sanity/image";
import { CloseButton, Content, Panel, Photos, RichText, Scroller, Title } from "./Panel";
import { DOCKED_PANEL_TOP_PX, roundButton } from "./panelStyles";

/** For the news button's aria-controls. */
export const NEWS_PANEL_ID = "news-panel";

/** A list item's thumbnail, in CSS pixels. Fetched at twice that, for a high-DPI screen. */
const THUMBNAIL_PX = 72;

/** Space above an item's text when it has no photo, clear of the back and close buttons. */
const BELOW_BUTTONS_PX = 68;

const close = () => useMapStore.getState().setNewsOpen(false);
const backToList = () => useMapStore.getState().openNewsItem(null);
const handlePointerDown = (event: PointerEvent) =>
  useMapStore.getState().touchStart(event.timeStamp);
const handlePointerUp = (event: PointerEvent) => useMapStore.getState().touchEnd(event.timeStamp);

export function NewsPanel() {
  const newsOpen = useMapStore((s) => s.newsOpen);
  const newsItemId = useMapStore((s) => s.newsItemId);
  const { data: news } = useNews();
  const { t } = useLanguage();

  if (!newsOpen || !news?.length) return null;
  // Back at the list when a refresh drops the open item (its stop date passed).
  const item = newsItemId ? news.find((n) => n._id === newsItemId) : undefined;

  return (
    <Box
      as="aside"
      id={NEWS_PANEL_ID}
      aria-label={t.news}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
    >
      <CloseButton onClick={close} />
      {/* Keyed, so each view starts scrolled to the top. */}
      {item ? <NewsArticle key={item._id} item={item} /> : <NewsList key="list" news={news} />}
    </Box>
  );
}

function NewsList({ news }: { news: readonly NewsItem[] }) {
  const { locale, t } = useLanguage();
  const openNewsItem = useMapStore((s) => s.openNewsItem);
  const titleId = useId();

  return (
    <Scroller>
      <Content $clearCloseButton>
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
      <BackButton type="button" aria-label={t.back} onClick={backToList}>
        <ArrowLeft size={20} strokeWidth={2.5} absoluteStrokeWidth aria-hidden="true" />
      </BackButton>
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

const Box = styled(Panel)`
  position: fixed;
  top: ${DOCKED_PANEL_TOP_PX}px;
  left: ${SCREEN_MARGIN_PX}px;
  max-height: calc(100dvh - ${DOCKED_PANEL_TOP_PX + SCREEN_MARGIN_PX}px);
`;

/** Mirrors the close button, in the top-left corner. */
const BackButton = styled.button`
  ${roundButton}
  position: absolute;
  top: 12px;
  left: 24px;
  z-index: 1;
  background-color: ${({ theme }) => theme.colors.panel};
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
  border-radius: 6px;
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
  font-size: 13px;
`;

const ItemTitle = styled.span`
  font-size: 16px;
  font-weight: 600;
  line-height: 1.3;
`;

/** The start of the text, cut off after two lines. */
const Excerpt = styled.span`
  display: -webkit-box;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  color: ${({ theme }) => theme.colors.textMuted};
  font-size: 14px;
  line-height: 1.4;
`;
