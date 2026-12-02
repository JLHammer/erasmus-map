/*
 * reload.ts: the kiosk's last resort. When the map can't recover by itself (a
 * render crash, an uncaught error, a lost WebGL context), it waits a moment and
 * reloads the page.
 *
 * Two guards keep a reload from making things worse:
 * - It only reloads once the server answers, so going offline doesn't leave the
 *   browser's own error page on the screen for good. Until then it asks again.
 * - Each reload of the last RECENT_WINDOW_MS waits longer (reloadDelay), so an error
 *   that comes back on every load doesn't reload the page several times a minute.
 *   The count is kept in sessionStorage, which a reload keeps.
 */

/** How long the screen stays blank before the first reload. */
export const RELOAD_DELAY_MS = 5000;

/** The longest wait, however often it has reloaded. */
const MAX_RELOAD_DELAY_MS = 10 * 60_000;

/** Reloads within this long of each other count as a run. */
const RECENT_WINDOW_MS = 10 * 60_000;

/** How often to ask again while the server doesn't answer. */
const UNREACHABLE_RETRY_MS = 30_000;

/** sessionStorage key: when the recent error reloads were (Date.now()). */
const RELOAD_STORAGE_KEY = "erasmus-map-reloads";

/** The wait before the next reload, after `recent` reloads: 5 s, 30 s, 3 min, then 10 min. */
export function reloadDelay(recent: number) {
  return Math.min(RELOAD_DELAY_MS * 6 ** recent, MAX_RELOAD_DELAY_MS);
}

/** When the error reloads of the last RECENT_WINDOW_MS were. */
function recentReloads(now = Date.now()): number[] {
  try {
    const saved: unknown = JSON.parse(sessionStorage.getItem(RELOAD_STORAGE_KEY) ?? "[]");
    return Array.isArray(saved)
      ? saved.filter((t): t is number => typeof t === "number" && now - t < RECENT_WINDOW_MS)
      : [];
  } catch {
    return [];
  }
}

function noteReload() {
  try {
    sessionStorage.setItem(RELOAD_STORAGE_KEY, JSON.stringify([...recentReloads(), Date.now()]));
  } catch {
    // Without sessionStorage it just doesn't back off.
  }
}

/** Whether the server answers for the page, so a reload would load it. */
async function serverAnswers() {
  try {
    const response = await fetch(window.location.href, { method: "HEAD", cache: "no-store" });
    return response.ok;
  } catch {
    return false;
  }
}

/** Reloads the page if the server answers. Resolves to whether it did. */
export async function reloadWhenReachable() {
  if (!(await serverAnswers())) return false;
  window.location.reload();
  return true;
}

/**
 * Reloads the page after a delay, longer for each recent reload (reloadDelay), once
 * the server answers. Returns a function that cancels it.
 */
export function scheduleReload(delayMs = reloadDelay(recentReloads().length)) {
  let timer: ReturnType<typeof setTimeout>;
  let cancelled = false;
  const attempt = async () => {
    const answers = await serverAnswers();
    if (cancelled) return;
    if (!answers) {
      timer = setTimeout(attempt, UNREACHABLE_RETRY_MS);
      return;
    }
    noteReload();
    window.location.reload();
  };
  timer = setTimeout(attempt, delayMs);
  return () => {
    cancelled = true;
    clearTimeout(timer);
  };
}

/**
 * Harmless errors the browser reports on the window: Chrome's when a ResizeObserver's
 * work runs into the next frame.
 */
const IGNORED_ERRORS = /^ResizeObserver loop/;

/**
 * Reloads the page (scheduleReload) after an error nothing caught: one thrown in an
 * event handler, a timer or a promise, where React's error boundaries don't reach.
 * Set up once, before the app starts (main.tsx).
 */
export function reloadOnUncaughtErrors() {
  let scheduled = false;
  const handleError = (event: ErrorEvent | PromiseRejectionEvent) => {
    if (event instanceof ErrorEvent && IGNORED_ERRORS.test(event.message)) return;
    if (scheduled) return;
    scheduled = true;
    scheduleReload();
  };
  window.addEventListener("error", handleError);
  window.addEventListener("unhandledrejection", handleError);
}
