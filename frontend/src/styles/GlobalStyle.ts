import { createGlobalStyle } from "styled-components";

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
    background-color: ${({ theme }) => theme.colors.background};
    color: ${({ theme }) => theme.colors.text};
    font-family: ${({ theme }) => theme.fonts.body};
    line-height: 1.5;
  }

  #root {
    display: flex;
    flex-direction: column;
  }

  h1,
  h2,
  h3 {
    margin: 0;
    line-height: 1.2;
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
    /* On the touchscreen: quick taps don't zoom the page, and a long press doesn't select the label. */
    touch-action: manipulation;
    user-select: none;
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
