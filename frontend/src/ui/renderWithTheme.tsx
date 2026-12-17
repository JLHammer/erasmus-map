/*
 * renderWithTheme: Testing Library's render inside the app's theme, for the component
 * tests in ui/. Their styled components read colours and sizes from it.
 */
import type { ReactElement } from "react";
import { render } from "@testing-library/react";
import { ThemeProvider } from "styled-components";

import { theme } from "../styles/theme";

export const renderWithTheme = (ui: ReactElement) =>
  render(<ThemeProvider theme={theme}>{ui}</ThemeProvider>);
