"use client";

import { useCallback, useState, useSyncExternalStore } from "react";

export function useMedia(query) {
  return useSyncExternalStore(
    (changed) => {
      const media = window.matchMedia(query);
      media.addEventListener("change", changed);
      return () => media.removeEventListener("change", changed);
    },
    () => window.matchMedia(query).matches,
    () => false
  );
}

// The real width and height inside an element, kept up to date. Width is 0 until it is known.
// `scale` is the site's size from globals.css, such as 0.9.
export function useBox() {
  const [box, setBox] = useState({ width: 0, height: 0, dpr: 1, scale: 1 });
  const ref = useCallback((element) => {
    if (!element) return undefined;
    const watch = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      const dpr = window.devicePixelRatio || 1;
      const scale = parseFloat(getComputedStyle(document.documentElement).fontSize) / 16 || 1;
      if (!width) return;
      setBox((old) => (old.width === width && old.height === height && old.dpr === dpr && old.scale === scale ? old : { width, height, dpr, scale }));
    });
    watch.observe(element);
    return () => watch.disconnect();
  }, []);
  return [ref, box];
}

// Follows the device's light or dark setting until the person picks one.
export function useDark() {
  const system = useMedia("(prefers-color-scheme: dark)");
  const chosen = useSyncExternalStore(
    (changed) => {
      window.addEventListener("bardata-theme", changed);
      return () => window.removeEventListener("bardata-theme", changed);
    },
    () => document.documentElement.dataset.theme || "",
    () => ""
  );
  const dark = chosen ? chosen === "dark" : system;
  const toggle = () => {
    const next = dark ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem("bardata-theme", next); } catch { /* private window */ }
    window.dispatchEvent(new Event("bardata-theme"));
  };
  return [dark, toggle];
}
