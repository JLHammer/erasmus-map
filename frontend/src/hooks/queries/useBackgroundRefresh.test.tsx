// @vitest-environment jsdom
import type { ReactNode } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from "vitest";

import { RETRY_WITHOUT_DATA_MS } from "../../sanity/queryClient";
import { useMapStore } from "../store/mapStore";
import { useBackgroundRefresh } from "./useBackgroundRefresh";

const INTERVAL_MS = 60_000;
const initial = useMapStore.getState();
let refetch: MockInstance<QueryClient["refetchQueries"]>;

beforeEach(() => {
  vi.useFakeTimers();
  useMapStore.setState(initial, true);
  const queryClient = new QueryClient();
  refetch = vi.spyOn(queryClient, "refetchQueries").mockResolvedValue();
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  renderHook(() => useBackgroundRefresh(INTERVAL_MS), { wrapper });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

/** The refetches of everything shown, leaving out the retries of what never loaded. */
const refreshes = () => refetch.mock.calls.filter(([filters]) => !filters?.predicate).length;

describe("useBackgroundRefresh", () => {
  it("refetches everything shown every interval", () => {
    vi.advanceTimersByTime(INTERVAL_MS);
    expect(refreshes()).toBe(1);
    vi.advanceTimersByTime(INTERVAL_MS);
    expect(refreshes()).toBe(2);
  });

  it("waits for a finger to lift, then refetches once", () => {
    act(() => useMapStore.getState().pointerDown());
    vi.advanceTimersByTime(3 * INTERVAL_MS);
    expect(refreshes()).toBe(0);
    act(() => useMapStore.getState().pointerUp());
    expect(refreshes()).toBe(1);
    // Other store changes don't set off another.
    act(() => useMapStore.getState().setCamera({ altitude: 1 }));
    expect(refreshes()).toBe(1);
  });

  it("retries what never loaded, also with a finger down", () => {
    act(() => useMapStore.getState().pointerDown());
    vi.advanceTimersByTime(RETRY_WITHOUT_DATA_MS);
    const retries = refetch.mock.calls.filter(([filters]) => filters?.predicate);
    expect(retries.length).toBeGreaterThan(0);
  });
});
