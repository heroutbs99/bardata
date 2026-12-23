"use client";

import { useCallback, useDeferredValue, useEffect, useMemo, useState } from "react";
import GeneratorWorkspace from "./GeneratorWorkspace";
import { useDark, useMedia } from "./hooks";
import { linesBetween } from "@/lib/code-sizes";
import { barcodeFormats, qrKinds, readCode, wifiContent } from "@/lib/codes";

const plural = (count, isQr) => `${count} ${isQr ? "QR code" : "barcode"}${count === 1 ? "" : "s"}`;

function leftOut(lines) {
  if (!lines.length) return "";
  if (lines.length === 1) return ` Line ${lines[0]} was left out.`;
  if (lines.length > 4) return ` ${lines.length} lines were left out.`;
  return ` Lines ${lines.slice(0, -1).join(", ")} and ${lines.at(-1)} were left out.`;
}

const NOTHING = { lines: [], anchor: null };
const holdsKey = (event) => event.ctrlKey || event.metaKey || event.shiftKey;

export default function BarcodeGenerator() {
  const [isQr, setIsQr] = useState(false);
  const [many, setMany] = useState(true);
  const [format, setFormat] = useState("CODE128");
  const [chosenKind, setQrKind] = useState("text");
  const [perRow, setPerRow] = useState({ barcode: 3, qr: 4 });
  const [size, setSize] = useState(2);
  const [singles, setSingles] = useState({});
  const [wifi, setWifi] = useState({ name: "", password: "" });
  const [lists, setLists] = useState({ barcode: "", qr: "" });
  const [line, setLine] = useState(null);
  const [picked, setPicked] = useState(NOTHING);
  const [choosing, setChoosing] = useState(false);
  const [panel, setPanel] = useState("");
  const [scanning, setScanning] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState(null);
  const [dark, toggleDark] = useDark();
  const phone = useMedia("(max-width: 640px)");

  const type = isQr ? "qr" : "barcode";
  const qrKind = many && chosenKind === "wifi" ? "text" : chosenKind;
  const kind = isQr ? qrKinds.find((item) => item.value === qrKind) : barcodeFormats.find((item) => item.value === format);
  const options = useMemo(() => ({ isQr, format, qrKind }), [isQr, format, qrKind]);

  // One code
  const isWifi = isQr && qrKind === "wifi";
  const singleKey = isQr ? qrKind : "barcode";
  const typed = isWifi ? wifi.name : singles[singleKey] || "";
  const singleExample = kind.example || (format === "CODE128" ? "SHELF-0042" : kind.examples[0]);
  const single = useMemo(() => {
    const value = typed.trim() || singleExample;
    return readCode(value, isWifi ? { ...options, content: wifiContent({ name: value, password: typed.trim() ? wifi.password : "" }) } : options);
  }, [typed, singleExample, isWifi, wifi.password, options]);

  // A list of codes, one from each line
  const list = lists[type];
  const slowList = useDeferredValue(list);
  const lines = useMemo(() => (slowList.trim() ? slowList : kind.examples.join("\n")).split("\n"), [slowList, kind]);
  const codes = useMemo(() => lines.flatMap((text, i) => {
    const value = text.trim();
    return value ? [{ ...readCode(value, options), line: i }] : [];
  }), [lines, options]);
  const good = useMemo(() => codes.filter((code) => code.shape), [codes]);
  const isExample = many ? !slowList.trim() : !typed.trim();
  // Only working codes can be selected.
  const chosen = useMemo(() => new Set(good.map((code) => code.line).filter((line) => picked.lines.includes(line))), [good, picked]);
  const countText = chosen.size ? `${chosen.size} of ${good.length} selected` : isExample ? "Examples" : plural(good.length, isQr);

  const closeScan = useCallback(() => {
    setScanning(false);
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  }, []);

  function openScan() {
    setPanel("");
    setScanning(true);
    // Hides the browser's own bars where that is supported.
    if (!phone) document.documentElement.requestFullscreen?.().catch(() => {});
  }

  useEffect(() => {
    const onKey = (event) => {
      if (event.key !== "Escape") return;
      if (scanning) closeScan();
      else if (panel) setPanel("");
      else if (!document.querySelector("dialog[open]")) setPicked(NOTHING);
    };
    const onChange = () => { if (!document.fullscreenElement) closeScan(); };
    window.addEventListener("keydown", onKey);
    document.addEventListener("fullscreenchange", onChange);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("fullscreenchange", onChange);
    };
  }, [closeScan, scanning, panel]);

  // Ctrl or Cmd + A picks them all. While a picking key is held, faded codes show more clearly.
  useEffect(() => {
    if (!many) return undefined;
    const onKey = (event) => {
      if (event.target.closest?.("textarea, input, select, dialog")) return;
      setChoosing(holdsKey(event));
      if (event.type === "keydown" && (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "a") {
        event.preventDefault();
        setPicked({ lines: good.map((code) => code.line), anchor: good[0]?.line ?? null });
      }
    };
    const stop = () => setChoosing(false);
    window.addEventListener("keydown", onKey);
    window.addEventListener("keyup", onKey);
    window.addEventListener("blur", stop);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("keyup", onKey);
      window.removeEventListener("blur", stop);
    };
  }, [many, good]);

  useEffect(() => {
    if (!notice) return undefined;
    const timer = setTimeout(() => setNotice(null), 6000);
    return () => clearTimeout(timer);
  }, [notice]);

  // Works like selecting on a computer: a click picks one, Ctrl or Cmd adds or removes one,
  // and Shift picks everything between. Clicking the only picked code lets it go.
  const pick = useCallback((at, { add, range, blank, cards }) => setPicked((old) => {
    if (range) {
      const anchor = old.anchor ?? (cards.find((card) => card.code.line === at)?.code.shape ? at : null);
      if (anchor === null) return old;
      const block = linesBetween(cards, anchor, at);
      return { lines: add ? [...new Set([...old.lines, ...block])] : block, anchor };
    }
    if (add) return { lines: old.lines.includes(at) ? old.lines.filter((line) => line !== at) : [...old.lines, at], anchor: at };
    if (old.lines.length && (blank || (old.lines.length === 1 && old.lines[0] === at))) return NOTHING;
    return { lines: [at], anchor: at };
  }), []);

  // A click on anything that isn't a code or a button brings them all back.
  const clearPick = useCallback((event) => {
    if (!holdsKey(event) && !event.target.closest("[data-keep], button, select, dialog")) setPicked(NOTHING);
  }, []);

  function changeType(nextIsQr) {
    setIsQr(nextIsQr);
    setLine(null);
    setPicked(NOTHING);
  }

  async function save(fileType, columns) {
    if (saving) return;
    const items = chosen.size ? good.filter((code) => chosen.has(code.line)) : good;
    if (many ? !items.length : !single.shape) {
      setNotice({ text: many ? "Nothing to save yet. Fix the lines marked in red." : "Fix the value first, then save.", bad: true });
      return;
    }
    if (fileType === "print") {
      setPanel("");
      setTimeout(() => window.print(), 60);
      return;
    }

    setSaving(true);
    const name = fileType.toUpperCase();
    try {
      await new Promise((resolve) => setTimeout(resolve, 30)); // lets "Saving" show first
      const { saveSheet, saveSingle } = await import("./saveCodes");
      if (!many) {
        await saveSingle(fileType, { isQr, item: single, format });
        setNotice({ text: `${name} saved.` });
      } else {
        const across = Math.min(columns, items.length);
        const saved = await saveSheet(fileType, { isQr, items, format, columns: across });
        const what = saved.sheets > 1 ? ` as ${saved.sheets} PNGs in a ZIP` : saved.columns < across ? `, ${saved.columns} in a row so the bars print wide enough` : "";
        setNotice({ text: `${plural(items.length, isQr)} saved${what}.` + leftOut(chosen.size ? [] : codes.filter((code) => !code.shape).map((code) => code.line + 1)) });
      }
    } catch (error) {
      console.error(`${name} export failed:`, error);
      setNotice({ text: many && fileType === "png" ? "The PNG could not be made. Try a PDF, or fewer lines." : `The ${name} could not be made.`, bad: true });
    } finally {
      setSaving(false);
    }
  }

  return (
    <GeneratorWorkspace
      {...{
        isQr, changeType, many, phone, dark, toggleDark, isExample, kind, format, qrKind,
        size, setSize, single, typed, singleExample, isWifi, wifi, setWifi, countText, codes, lines, list,
        line, setLine, picked: chosen, pick, clearPick, choosing, panel, setPanel, scanning, openScan, closeScan, saving, save, notice,
      }}
      setFormat={(next) => { setFormat(next); setPicked(NOTHING); }}
      setQrKind={(next) => { setQrKind(next); setPicked(NOTHING); }}
      setMany={(next) => { setMany(next); setPicked(NOTHING); }}
      setTyped={(text) => setSingles((old) => ({ ...old, [singleKey]: text.replace(/\r?\n/g, "") }))}
      setList={(text) => { setLists((old) => ({ ...old, [type]: text })); setPicked(NOTHING); }}
      wanted={perRow[type]}
      setWanted={(count) => setPerRow((old) => ({ ...old, [type]: count }))}
    />
  );
}
