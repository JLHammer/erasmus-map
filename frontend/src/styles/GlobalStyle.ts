import { createGlobalStyle } from "styled-components";

import {
  NEWS_DRAWER_EASING,
  NEWS_DRAWER_MIN_SCREEN_PX,
  NEWS_DRAWER_PUSH_PX,
  NEWS_DRAWER_SECONDS,
} from "../lib/overlay/newsDrawer";

export const GlobalStyle = createGlobalStyle`
  :root {
    color-scheme: dark;
  }

  *,
  ::before,
  ::after {
    box-sizing: border-box;
    border-width: 0;
    border-style: solid;
  }

  html {
    -webkit-text-size-adjust: 100%;
  }

  /*
   * The news drawer (lib/overlay/newsDrawer.ts): --news-progress runs from 0 (shut) to 1
   * (open), and the drawer and the things beside it (besideNewsDrawer, also in
   * lib/overlay/newsDrawer.ts) are placed from it, so they all slide as one. Registered, so
   * it can be animated. --news-push is how far the things beside it move: nothing on
   * a narrow screen, where the panel opens over the map instead.
   */
  @property --news-progress {
    syntax: "<number>";
    inherits: true;
    initial-value: 0;
  }

  html {
    --news-progress: 0;
    --news-push: 0px;
    --news-seconds: ${NEWS_DRAWER_SECONDS}s;
    transition: --news-progress var(--news-seconds) ${NEWS_DRAWER_EASING};
  }

  html[data-news-open] {
    --news-progress: 1;
  }

  @media (min-width: ${NEWS_DRAWER_MIN_SCREEN_PX}px) {
    html {
      --news-push: ${NEWS_DRAWER_PUSH_PX}px;
    }
  }

  html[data-reduce-motion] {
    --news-seconds: 0s;
  }

  html,
  body,
  #root {
    height: 100%;
  }

  body {
    margin: 0;
    overflow: hidden;
    overscroll-behavior: none;
    -webkit-tap-highlight-color: transparent;
    /*
     * The page lock: a long press selects no text and opens no callout anywhere on
     * the page. The browser's menu is blocked in main.tsx.
     */
    user-select: none;
    -webkit-touch-callout: none;
    background-color: ${({ theme }) => theme.colors.background};
    color: ${({ theme }) => theme.colors.text};
    font-family: ${({ theme }) => theme.fonts.body};
    line-height: ${({ theme }) => theme.lineHeight.body};
  }

  #root {
    display: flex;
    flex-direction: column;
  }

  h1,
  h2,
  h3 {
    margin: 0;
    line-height: ${({ theme }) => theme.lineHeight.tight};
    text-wrap: balance;
  }

  p {
    margin: 0;
    text-wrap: pretty;
  }

  a {
    color: inherit;
    text-decoration: none;
  }

  ul {
    list-style: none;
    margin: 0;
    padding: 0;
  }

  button,
  input,
  select,
  textarea {
    font: inherit;
    color: inherit;
    margin: 0;
    padding: 0;
  }

  button {
    background-color: transparent;
    cursor: pointer;
    /*
     * On the touchscreen: neither quick taps nor a pinch that starts on a button zoom
     * the page. A drag still scrolls the panel the button is in.
     */
    touch-action: pan-x pan-y;
  }

  img,
  svg,
  canvas {
    display: block;
  }

  /* The reduceMotion setting, see useReduceMotionSync. */
  html[data-reduce-motion] {
    *,
    *::before,
    *::after {
      animation-duration: 0.01ms !important;
      animation-iteration-count: 1 !important;
      transition-duration: 0.01ms !important;
    }

    /* Buttons dim under the finger instead of pressing in. */
    button:active,
    button[data-dragging] {
      opacity: 0.75;
      transform: none !important;
    }
  }
`;
