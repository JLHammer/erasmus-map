import { beforeEach, describe, expect, it } from "vitest";

import { GLOBE_ALTITUDE } from "../../lib/camera/zoom";
import { useMapStore } from "./mapStore";

const initial = useMapStore.getState();
beforeEach(() => useMapStore.setState(initial, true));

describe("view", () => {
  it("toggles between globe and flat", () => {
    const { toggleView } = useMapStore.getState();
    toggleView();
    expect(useMapStore.getState().view).toBe("flat");
    toggleView();
    expect(useMapStore.getState().view).toBe("globe");
  });

  it("remembers the spot to fly back to and stops a flick", () => {
    const s = useMapStore.getState();
    s.setCamera({ center: { lat: 10, lng: 20 }, altitude: 0.5, flickVelocity: { x: 300, y: 0 } });
    s.toggleView();
    expect(useMapStore.getState()).toMatchObject({
      returnTo: { center: { lat: 10, lng: 20 }, altitude: 0.5 },
      flickVelocity: { x: 0, y: 0 },
    });
  });

  it("keeps the original spot when toggled again mid-switch", () => {
    const s = useMapStore.getState();
    s.setCamera({ center: { lat: 10, lng: 20 }, altitude: 0.5 });
    s.toggleView();
    s.setCamera({ center: { lat: 3, lng: 5 }, altitude: 1.5 }); // partway out
    s.toggleView();
    expect(useMapStore.getState().returnTo).toEqual({
      center: { lat: 10, lng: 20 },
      altitude: 0.5,
    });
  });

  it("ignores setting the view it already has", () => {
    useMapStore.getState().setView("globe");
    expect(useMapStore.getState().returnTo).toBeNull();
  });
});

describe("selection", () => {
  it("closing the activity panel leaves the location expanded", () => {
    const s = useMapStore.getState();
    s.expandLocation("location-1");
    s.selectActivity("activity-1");
    s.selectActivity(null);
    expect(useMapStore.getState()).toMatchObject({
      expandedLocationIds: ["location-1"],
      selectedActivityId: null,
    });
  });

  it("expanding another location closes the activity panel", () => {
    const s = useMapStore.getState();
    s.expandLocation("location-1");
    s.selectActivity("activity-1");
    s.expandLocation("location-2");
    expect(useMapStore.getState()).toMatchObject({
      expandedLocationIds: ["location-2"],
      selectedActivityId: null,
    });
  });

  it("flies the expanded location to the centre, keeping the zoom", () => {
    const s = useMapStore.getState();
    s.setCamera({ altitude: 1.5 });
    s.expandLocation("location-1", { lat: 41.4, lng: 2.2 });
    expect(useMapStore.getState().returnTo).toEqual({
      center: { lat: 41.4, lng: 2.2 },
      altitude: 1.5,
    });
  });

  it("during a view switch, expands without sending the camera elsewhere", () => {
    const s = useMapStore.getState();
    s.toggleView();
    const switchingTo = useMapStore.getState().returnTo;
    s.expandLocation("location-1", { lat: 41.4, lng: 2.2 });
    expect(useMapStore.getState()).toMatchObject({
      expandedLocationIds: ["location-1"],
      returnTo: switchingTo,
    });
  });

  it("doesn't move the camera without a point to fly to", () => {
    useMapStore.getState().expandLocation("location-1");
    expect(useMapStore.getState().returnTo).toBeNull();
  });

  it("expands all the places of a cluster that can't be split", () => {
    const s = useMapStore.getState();
    s.expandLocations(["location-1", "location-2"], { lat: 41.4, lng: 2.2 });
    expect(useMapStore.getState()).toMatchObject({
      expandedLocationIds: ["location-1", "location-2"],
      returnTo: { center: { lat: 41.4, lng: 2.2 } },
    });
  });

  it("flying into a cluster collapses what was expanded", () => {
    const s = useMapStore.getState();
    s.expandLocation("location-1");
    s.selectActivity("activity-1");
    s.flyTo({ center: { lat: 41.4, lng: 2.2 }, altitude: 0.5 });
    expect(useMapStore.getState()).toMatchObject({
      expandedLocationIds: [],
      selectedActivityId: null,
      returnTo: { center: { lat: 41.4, lng: 2.2 }, altitude: 0.5 },
    });
  });

  it("a tap outside collapses everything", () => {
    const s = useMapStore.getState();
    s.expandLocation("location-1");
    s.selectActivity("activity-1");
    s.expandLocation(null);
    expect(useMapStore.getState()).toMatchObject({
      expandedLocationIds: [],
      selectedActivityId: null,
    });
  });
});

describe("information panel", () => {
  it("toggles open and closed", () => {
    const s = useMapStore.getState();
    s.toggleInfo();
    expect(useMapStore.getState().infoOpen).toBe(true);
    s.toggleInfo();
    expect(useMapStore.getState().infoOpen).toBe(false);
  });

  it("collapses the map when it opens", () => {
    const s = useMapStore.getState();
    s.expandLocation("location-1");
    s.selectActivity("activity-1");
    s.setInfoOpen(true);
    expect(useMapStore.getState()).toMatchObject({
      infoOpen: true,
      expandedLocationIds: [],
      selectedActivityId: null,
    });
  });

  it("closes when a location expands, a tap misses every pin, or a cluster is flown into", () => {
    const s = useMapStore.getState();
    s.setInfoOpen(true);
    s.expandLocation("location-1");
    expect(useMapStore.getState().infoOpen).toBe(false);

    s.setInfoOpen(true);
    s.expandLocation(null);
    expect(useMapStore.getState().infoOpen).toBe(false);

    s.setInfoOpen(true);
    s.flyTo({ center: { lat: 10, lng: 20 }, altitude: 0.5 });
    expect(useMapStore.getState().infoOpen).toBe(false);
  });

  it("closes on the idle reset", () => {
    const s = useMapStore.getState();
    s.setInfoOpen(true);
    s.resetView();
    expect(useMapStore.getState().infoOpen).toBe(false);
  });
});

describe("settings panel", () => {
  it("is closed from the start and toggles", () => {
    const s = useMapStore.getState();
    expect(useMapStore.getState().settingsOpen).toBe(false);
    s.toggleSettings();
    expect(useMapStore.getState().settingsOpen).toBe(true);
    s.toggleSettings();
    expect(useMapStore.getState().settingsOpen).toBe(false);
  });

  it("leaves the map as it is, and stays open when a location expands", () => {
    const s = useMapStore.getState();
    s.expandLocation("loc-1");
    s.setSettingsOpen(true);
    expect(useMapStore.getState().expandedLocationIds).toEqual(["loc-1"]);
    s.expandLocation("loc-2");
    expect(useMapStore.getState().settingsOpen).toBe(true);
  });

  it("takes turns with the information panel, as they share the right-hand side", () => {
    const s = useMapStore.getState();
    s.setInfoOpen(true);
    s.setSettingsOpen(true);
    expect(useMapStore.getState()).toMatchObject({ settingsOpen: true, infoOpen: false });
    s.setInfoOpen(true);
    expect(useMapStore.getState()).toMatchObject({ settingsOpen: false, infoOpen: true });
  });

  it("takes turns with the activity panel, which also sits on the right", () => {
    const s = useMapStore.getState();
    s.expandLocation("loc-1");
    s.selectActivity("activity-1");
    s.setSettingsOpen(true);
    expect(useMapStore.getState()).toMatchObject({
      settingsOpen: true,
      selectedActivityId: null,
      expandedLocationIds: ["loc-1"],
    });
    s.selectActivity("activity-2");
    expect(useMapStore.getState()).toMatchObject({
      settingsOpen: false,
      selectedActivityId: "activity-2",
    });
  });

  it("takes turns with the activity panel of a location with one activity, which opens by itself", () => {
    const s = useMapStore.getState();
    s.setSettingsOpen(true);
    s.expandLocation("loc-1", undefined, true);
    expect(useMapStore.getState()).toMatchObject({
      settingsOpen: false,
      expandedLocationIds: ["loc-1"],
    });
    s.setSettingsOpen(true);
    expect(useMapStore.getState()).toMatchObject({
      settingsOpen: true,
      expandedLocationIds: [],
    });
    // And the accessibility panel, in the same place.
    s.setAccessibilityOpen(true);
    s.expandLocation("loc-1", undefined, true);
    expect(useMapStore.getState().accessibilityOpen).toBe(false);
    s.setAccessibilityOpen(true);
    expect(useMapStore.getState()).toMatchObject({
      accessibilityOpen: true,
      expandedLocationIds: [],
    });
    // A location with several activities stays, with its chips.
    s.expandLocation("loc-2");
    s.setSettingsOpen(true);
    expect(useMapStore.getState().expandedLocationIds).toEqual(["loc-2"]);
  });

  it("stays open when the activity panel closes", () => {
    const s = useMapStore.getState();
    s.setSettingsOpen(true);
    s.selectActivity(null);
    expect(useMapStore.getState().settingsOpen).toBe(true);
  });

  it("closes on the idle reset", () => {
    const s = useMapStore.getState();
    s.setSettingsOpen(true);
    s.resetView();
    expect(useMapStore.getState().settingsOpen).toBe(false);
  });
});

describe("docks", () => {
  const docks = () => useMapStore.getState().docksOpen;

  it("are closed from the start and toggle one at a time", () => {
    const s = useMapStore.getState();
    expect(docks()).toEqual({ left: false, right: false });
    s.toggleDock("right");
    expect(docks()).toEqual({ left: false, right: true });
    s.toggleDock("left");
    expect(docks()).toEqual({ left: true, right: true });
    s.toggleDock("right");
    expect(docks()).toEqual({ left: true, right: false });
  });

  it("close together", () => {
    const s = useMapStore.getState();
    s.setDockOpen("left", true);
    s.setDockOpen("right", true);
    s.closeDocks();
    expect(docks()).toEqual({ left: false, right: false });
  });

  it("close under a panel opening on their side, and stay open beside the others", () => {
    const s = useMapStore.getState();
    for (const open of [
      () => s.setSettingsOpen(true),
      () => s.setAccessibilityOpen(true),
      () => s.setInfoOpen(true),
      () => s.selectActivity("act-1"),
      () => s.expandLocation("loc-1", undefined, true),
    ]) {
      s.resetView();
      s.setNewsOpen(false);
      s.setDockOpen("left", true);
      s.setDockOpen("right", true);
      open();
      expect(docks()).toEqual({ left: true, right: false });
    }
    for (const open of [() => s.setNewsOpen(true), () => s.setCreditsOpen(true)]) {
      s.resetView();
      s.setNewsOpen(false);
      s.setDockOpen("left", true);
      s.setDockOpen("right", true);
      open();
      expect(docks()).toEqual({ left: false, right: true });
    }
  });

  it("stay open beside an expanded location with chips", () => {
    const s = useMapStore.getState();
    s.setDockOpen("left", true);
    s.setDockOpen("right", true);
    s.expandLocation("loc-1");
    expect(docks()).toEqual({ left: true, right: true });
  });

  it("don't count the touch that closes them as use, only the next one", () => {
    const s = useMapStore.getState();
    useMapStore.setState({ lastTouchAt: 100 });
    s.beginTouch(true);
    s.noteTouch(200);
    s.touchStart(200);
    expect(useMapStore.getState()).toMatchObject({ isTouching: true, lastTouchAt: 100 });
    s.touchEnd(300);
    expect(useMapStore.getState()).toMatchObject({ isTouching: false, lastTouchAt: 100 });
    s.beginTouch(false);
    s.touchStart(400);
    expect(useMapStore.getState().lastTouchAt).toBe(400);
  });

  it("count a closing touch after all once it's claimed, e.g. by a drag", () => {
    const s = useMapStore.getState();
    useMapStore.setState({ lastTouchAt: 100 });
    s.beginTouch(true);
    s.touchStart(200);
    s.claimTouch(250);
    expect(useMapStore.getState()).toMatchObject({ closingTouch: false, lastTouchAt: 250 });
    s.touchEnd(300);
    expect(useMapStore.getState().lastTouchAt).toBe(300);
  });

  it("close on the idle reset", () => {
    const s = useMapStore.getState();
    s.setDockOpen("left", true);
    s.setDockOpen("right", true);
    s.resetView();
    expect(docks()).toEqual({ left: false, right: false });
  });
});

describe("accessibility panel", () => {
  it("opens and closes with its button", () => {
    const s = useMapStore.getState();
    expect(useMapStore.getState().accessibilityOpen).toBe(false);
    s.toggleAccessibility();
    expect(useMapStore.getState().accessibilityOpen).toBe(true);
    s.toggleAccessibility();
    expect(useMapStore.getState().accessibilityOpen).toBe(false);
  });

  it("takes turns with the settings, the information and the activity panel", () => {
    const s = useMapStore.getState();
    const open = () => {
      const { accessibilityOpen, settingsOpen, infoOpen, selectedActivityId } =
        useMapStore.getState();
      return { accessibilityOpen, settingsOpen, infoOpen, selectedActivityId };
    };
    const onlyAccessibility = {
      accessibilityOpen: true,
      settingsOpen: false,
      infoOpen: false,
      selectedActivityId: null,
    };
    const others: (() => void)[] = [
      () => s.setSettingsOpen(true),
      () => s.setInfoOpen(true),
      () => s.selectActivity("some-activity"),
    ];
    for (const openOther of others) {
      openOther();
      expect(open().accessibilityOpen).toBe(false);
      s.setAccessibilityOpen(true);
      expect(open()).toEqual(onlyAccessibility);
    }
    s.setInfoOpen(true);
    expect(open().accessibilityOpen).toBe(false);
  });

  it("closes with the idle reset", () => {
    const s = useMapStore.getState();
    s.setAccessibilityOpen(true);
    s.resetView();
    expect(useMapStore.getState().accessibilityOpen).toBe(false);
  });
});

describe("credits panel", () => {
  it("is closed from the start and toggles", () => {
    const s = useMapStore.getState();
    expect(useMapStore.getState().creditsOpen).toBe(false);
    s.toggleCredits();
    expect(useMapStore.getState().creditsOpen).toBe(true);
    s.toggleCredits();
    expect(useMapStore.getState().creditsOpen).toBe(false);
  });

  it("collapses the map when it opens, and closes when a location expands", () => {
    const s = useMapStore.getState();
    s.expandLocation("location-1");
    s.selectActivity("activity-1");
    s.setCreditsOpen(true);
    expect(useMapStore.getState()).toMatchObject({
      creditsOpen: true,
      expandedLocationIds: [],
      selectedActivityId: null,
    });
    s.expandLocation("location-2");
    expect(useMapStore.getState().creditsOpen).toBe(false);
  });

  it("opens beside the news drawer, leaving it as it is", () => {
    const s = useMapStore.getState();
    s.openNewsItem("news-1");
    s.setCreditsOpen(true);
    expect(useMapStore.getState()).toMatchObject({
      creditsOpen: true,
      newsOpen: true,
      newsItemId: "news-1",
    });
    s.setNewsOpen(false);
    s.setNewsOpen(true);
    expect(useMapStore.getState()).toMatchObject({ creditsOpen: true, newsOpen: true });
  });

  it("stays open beside the information and settings panels", () => {
    const s = useMapStore.getState();
    s.setCreditsOpen(true);
    s.setInfoOpen(true);
    s.setSettingsOpen(true);
    expect(useMapStore.getState().creditsOpen).toBe(true);
  });

  it("closes on the idle reset, and the news comes back", () => {
    const s = useMapStore.getState();
    s.setCreditsOpen(true);
    s.resetView();
    expect(useMapStore.getState()).toMatchObject({ creditsOpen: false, newsOpen: true });
  });
});

describe("news panel", () => {
  it("is open from the start, at the list", () => {
    expect(useMapStore.getState()).toMatchObject({ newsOpen: true, newsItemId: null });
  });

  it("opens an item and goes back to the list", () => {
    const s = useMapStore.getState();
    s.openNewsItem("news-1");
    expect(useMapStore.getState().newsItemId).toBe("news-1");
    s.openNewsItem(null);
    expect(useMapStore.getState().newsItemId).toBeNull();
  });

  it("toggles closed, keeping the item while it slides shut, and open again at the list", () => {
    const s = useMapStore.getState();
    s.openNewsItem("news-1");
    s.toggleNews();
    expect(useMapStore.getState()).toMatchObject({ newsOpen: false, newsItemId: "news-1" });
    s.toggleNews();
    expect(useMapStore.getState()).toMatchObject({ newsOpen: true, newsItemId: null });
  });

  it("collapses the map when it opens", () => {
    const s = useMapStore.getState();
    s.expandLocation("location-1");
    s.selectActivity("activity-1");
    s.setNewsOpen(true);
    expect(useMapStore.getState()).toMatchObject({
      newsOpen: true,
      expandedLocationIds: [],
      selectedActivityId: null,
    });
  });

  it("closes when a location expands, but not on a tap that misses every pin", () => {
    const s = useMapStore.getState();
    s.expandLocation(null);
    expect(useMapStore.getState().newsOpen).toBe(true);
    s.expandLocation("location-1");
    expect(useMapStore.getState().newsOpen).toBe(false);
  });

  it("stays open beside the information panel", () => {
    useMapStore.getState().setInfoOpen(true);
    expect(useMapStore.getState()).toMatchObject({ newsOpen: true, infoOpen: true });
  });

  it("opens at the list on the idle reset", () => {
    const s = useMapStore.getState();
    s.openNewsItem("news-1");
    s.resetView();
    expect(useMapStore.getState()).toMatchObject({ newsOpen: true, newsItemId: null });
    s.setNewsOpen(false);
    s.resetView();
    expect(useMapStore.getState().newsOpen).toBe(true);
  });
});

describe("resetView", () => {
  it("closes the panels and leaves the camera over its spot on the globe", () => {
    const s = useMapStore.getState();
    s.expandLocation("location-1");
    s.selectActivity("activity-1");
    s.setCamera({ center: { lat: 10, lng: 20 } });

    s.resetView();

    const after = useMapStore.getState();
    expect(after.view).toBe("globe");
    expect(after.expandedLocationIds).toEqual([]);
    expect(after.selectedActivityId).toBeNull();
    expect(after.newsOpen).toBe(true);
    // At the default zoom already, so nothing to fly.
    expect(after.returnTo).toBeNull();
    expect(after.center).toEqual({ lat: 10, lng: 20 });
  });

  it("zooms back to the default on the spot, as a flight", () => {
    const s = useMapStore.getState();
    s.setCamera({ center: { lat: 10, lng: 20 }, altitude: 0.5, flickVelocity: { x: 300, y: 0 } });

    s.resetView();

    const after = useMapStore.getState();
    expect(after.returnTo).toEqual({
      center: { lat: 10, lng: 20 },
      altitude: GLOBE_ALTITUDE.default,
    });
    expect(after.flickVelocity).toEqual({ x: 0, y: 0 });
    // The camera rig flies there, so the camera itself doesn't snap.
    expect(after.altitude).toBe(0.5);
  });

  it("folds the flat map back over the same spot, to the default globe zoom", () => {
    const s = useMapStore.getState();
    s.setView("flat");
    s.setCamera({ morphProgress: 1, returnTo: null, center: { lat: 10, lng: 20 }, altitude: 0.5 });

    s.resetView();

    const after = useMapStore.getState();
    expect(after.view).toBe("globe");
    // From where the camera is, so the morph runs at once.
    expect(after.switchPath).toEqual({
      flat: { center: { lat: 10, lng: 20 }, altitude: 0.5 },
      globe: { center: { lat: 10, lng: 20 }, altitude: GLOBE_ALTITUDE.default },
    });
    expect(after.morphProgress).toBe(1);
  });

  it("turns a switch to the flat map round mid-way, as the view toggle would", () => {
    const s = useMapStore.getState();
    s.setView("flat");
    s.setCamera({ morphProgress: 0.4 });
    const returnTo = useMapStore.getState().returnTo;

    s.resetView();

    expect(useMapStore.getState()).toMatchObject({ view: "globe", returnTo });
  });
});

describe("touch", () => {
  it("tracks touching and the time of the last touch", () => {
    const s = useMapStore.getState();
    s.touchStart(1000);
    expect(useMapStore.getState()).toMatchObject({ isTouching: true, lastTouchAt: 1000 });
    s.touchEnd(1500);
    expect(useMapStore.getState()).toMatchObject({ isTouching: false, lastTouchAt: 1500 });
  });

  it("notes a touch elsewhere on the screen without marking a finger as down", () => {
    const s = useMapStore.getState();
    s.touchEnd(1000);
    s.noteTouch(2000);
    expect(useMapStore.getState()).toMatchObject({ isTouching: false, lastTouchAt: 2000 });
    // An older event (the panel's own handler ran first) doesn't move it back.
    s.noteTouch(1800);
    expect(useMapStore.getState().lastTouchAt).toBe(2000);
  });
});

describe("scene touches", () => {
  it("note the time for the idle spin as well as the idle reset", () => {
    const s = useMapStore.getState();
    s.sceneTouchStart(1000);
    expect(useMapStore.getState()).toMatchObject({
      isTouching: true,
      touchingScene: true,
      lastTouchAt: 1000,
      sceneTouchAt: 1000,
    });
    s.sceneTouchEnd(1500);
    expect(useMapStore.getState()).toMatchObject({
      isTouching: false,
      touchingScene: false,
      lastTouchAt: 1500,
      sceneTouchAt: 1500,
    });
  });

  it("leave the spin alone for a touch elsewhere, like a button or a panel", () => {
    const s = useMapStore.getState();
    useMapStore.setState({ sceneTouchAt: 100 });
    s.noteTouch(2000);
    s.claimTouch(2100);
    expect(useMapStore.getState()).toMatchObject({ lastTouchAt: 2100, sceneTouchAt: 100 });
  });

  it("don't count a closing touch on the scene, only the next one", () => {
    const s = useMapStore.getState();
    useMapStore.setState({ lastTouchAt: 100, sceneTouchAt: 100 });
    s.beginTouch(true);
    s.sceneTouchStart(200);
    s.sceneTouchEnd(300);
    expect(useMapStore.getState()).toMatchObject({ lastTouchAt: 100, sceneTouchAt: 100 });
    s.beginTouch(false);
    s.sceneTouchStart(400);
    expect(useMapStore.getState()).toMatchObject({ lastTouchAt: 400, sceneTouchAt: 400 });
  });

  it("start the spin now from its button, collapsing the expanded location", () => {
    const s = useMapStore.getState();
    useMapStore.setState({
      sceneTouchAt: 100,
      expandedLocationIds: ["a"],
      selectedActivityId: "x",
    });
    s.startSpin(500);
    expect(useMapStore.getState()).toMatchObject({
      spinNowAt: 500,
      sceneTouchAt: 100,
      expandedLocationIds: [],
      selectedActivityId: null,
    });
  });

  it("count a closing touch claimed by a drag on the scene", () => {
    const s = useMapStore.getState();
    useMapStore.setState({ lastTouchAt: 100, sceneTouchAt: 100 });
    s.beginTouch(true);
    s.sceneTouchStart(200);
    s.claimTouch(250, true);
    expect(useMapStore.getState()).toMatchObject({
      closingTouch: false,
      lastTouchAt: 250,
      sceneTouchAt: 250,
    });
  });
});

describe("closePanels", () => {
  it("closes the information, settings, accessibility and credits panels", () => {
    const s = useMapStore.getState();
    useMapStore.setState({ settingsOpen: true, creditsOpen: true });
    s.closePanels();
    expect(useMapStore.getState()).toMatchObject({
      infoOpen: false,
      settingsOpen: false,
      accessibilityOpen: false,
      creditsOpen: false,
    });
  });

  it("leaves the news drawer open", () => {
    const s = useMapStore.getState();
    useMapStore.setState({ newsOpen: true, infoOpen: true });
    s.closePanels();
    expect(useMapStore.getState()).toMatchObject({ newsOpen: true, infoOpen: false });
  });
});

describe("sky calendar and sky time", () => {
  it("toggles the calendar", () => {
    const s = useMapStore.getState();
    expect(useMapStore.getState().calendarOpen).toBe(false);
    s.toggleCalendar();
    expect(useMapStore.getState().calendarOpen).toBe(true);
    s.toggleCalendar();
    expect(useMapStore.getState().calendarOpen).toBe(false);
  });

  it("shows a picked moment, and goes back to now", () => {
    const s = useMapStore.getState();
    expect(useMapStore.getState().skyTimeOffsetMs).toBe(0);
    s.setSkyTime(new Date(Date.now() - 86_400_000));
    // A millisecond or two pass between the date above and the store's own now.
    expect(useMapStore.getState().skyTimeOffsetMs).toBeCloseTo(-86_400_000, -2);
    s.resetSkyTime();
    expect(useMapStore.getState().skyTimeOffsetMs).toBe(0);
  });

  it("are reset by the idle reset", () => {
    const s = useMapStore.getState();
    s.setCalendarOpen(true);
    s.setSkyTime(new Date(2027, 5, 21, 12));
    s.resetView();
    expect(useMapStore.getState()).toMatchObject({ calendarOpen: false, skyTimeOffsetMs: 0 });
  });
});
