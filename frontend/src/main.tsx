import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { QueryClientProvider } from "@tanstack/react-query";
// import { ReactQueryDevtools } from "@tanstack/react-query-devtools";
import { ThemeProvider } from "styled-components";

import App from "./App";
import { reloadOnUncaughtErrors } from "./lib/reload";
import { queryClient } from "./sanity/queryClient";
import { GlobalStyle } from "./styles/GlobalStyle";
import { theme } from "./styles/theme";
import { ErrorBoundary } from "./ui/ErrorBoundary";

// Before the app starts, so an error while it starts reloads the page too.
reloadOnUncaughtErrors();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <ThemeProvider theme={theme}>
          <GlobalStyle />
          <App />
        </ThemeProvider>
        {/* Uncomment (with the import above) to get the TanStack Query devtools button.
            Only in `npm run dev`: left out of the production build automatically. */}
        {/* <ReactQueryDevtools buttonPosition="bottom-left" /> */}
      </QueryClientProvider>
    </ErrorBoundary>
  </StrictMode>,
);
