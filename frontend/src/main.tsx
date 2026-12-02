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

// The page lock: a long press (a right-click on a Windows touchscreen) never opens the
// browser's menu, which offers Back, Print and Save image on the kiosk. The rest of the
// lock is in GlobalStyle.
document.addEventListener("contextmenu", (event) => event.preventDefault());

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
