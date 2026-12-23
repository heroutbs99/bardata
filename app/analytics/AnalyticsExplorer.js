"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import BrandMark from "../BrandMark";
import studio from "../generator.module.css";
import { useDark, useMedia } from "../hooks";
import { changeCredentialsAction, logoutAction } from "./actions";
import styles from "./analytics.module.css";

const RANGES = [[1, "Today"], [7, "7 days"], [30, "30 days"], [90, "90 days"]];
const LIST_LENGTH = 60;

const number = new Intl.NumberFormat("en-CA");
const format = (value) => number.format(value || 0);
const asDate = (day) => new Date(`${day}T12:00:00Z`);
const say = (day, options) => new Intl.DateTimeFormat("en-US", { timeZone: "UTC", ...options }).format(asDate(day));
const shortDay = (day) => say(day, { month: "short", day: "numeric" });
const longDay = (day) => say(day, { weekday: "long", month: "long", day: "numeric" });
const clock = (hour) => `${hour % 12 || 12} ${hour < 12 ? "AM" : "PM"}`;
const total = (rows, metric) => rows.reduce((sum, row) => sum + row[metric], 0);

function unit(count, metric) {
  return `${metric === "pageviews" ? "page view" : "visitor"}${count === 1 ? "" : "s"}`;
}

// The next round number above the tallest bar, with a whole number halfway.
function roundTop(value) {
  for (let size = 1; ; size *= 10) {
    const top = [2, 3, 4, 5, 6, 8, 10].find((step) => step * size >= value && (step * size) % 2 === 0);
    if (top) return top * size;
  }
}

function comparison({ daily, days, picked, today, metric, now }) {
  if (picked) {
    const before = daily[daily.findIndex((day) => day.date === picked) - 1];
    if (!before) return "";
    return `${format(before[metric])} ${unit(before[metric], metric)} ${picked === today ? "yesterday" : "the day before"}`;
  }
  const earlier = daily.slice(-days * 2, -days);
  if (earlier.length < days) return "As far back as it goes";
  const was = total(earlier, metric);
  if (!was) return `No ${unit(0, metric)} in the ${days} days before`;
  const change = Math.round(((now - was) / was) * 100);
  return change ? `${change > 0 ? "Up" : "Down"} ${format(Math.abs(change))}% on the ${days} days before` : `Same as the ${days} days before`;
}

function DayChart({ days, metric, picked, pick, today, phone }) {
  const [hovered, setHovered] = useState(null);
  const top = roundTop(Math.max(...days.map((day) => day[metric])));
  const place = (index) => ((index + 0.5) / days.length) * 100;
  const step = Math.max(1, Math.ceil(days.length / (phone ? 4 : 7)));
  const at = days.findIndex((day) => day.date === hovered);
  const tip = days[at];
  const reachable = picked || today;

  function move(event) {
    const steps = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    const next = steps && event.currentTarget.children[[...event.currentTarget.children].indexOf(document.activeElement) + steps];
    if (next) { event.preventDefault(); next.focus(); }
  }

  return (
    <div className={styles.plot}>
      <div className={styles.plotArea}>
        {[0, top / 2, top].map((tick) => <div key={tick} className={styles.tick} style={{ bottom: `${(tick / top) * 100}%` }}><span>{format(tick)}</span></div>)}
        <div className={styles.bars} data-dense={days.length > 40} data-picked={Boolean(picked)} role="group" aria-label="Days. Use the left and right arrow keys to move." onKeyDown={move} onMouseLeave={() => setHovered(null)}>
          {days.map((day) => (
            <button
              key={day.date} type="button" tabIndex={day.date === reachable ? 0 : -1}
              aria-pressed={day.date === picked} aria-label={`${longDay(day.date)}: ${format(day.visitors)} ${unit(day.visitors, "visitors")}, ${format(day.pageviews)} ${unit(day.pageviews, "pageviews")}`}
              onClick={() => pick(day.date === picked ? null : day.date)} onMouseEnter={() => setHovered(day.date)} onFocus={() => setHovered(day.date)} onBlur={() => setHovered(null)}
            >
              <span style={{ height: `${(day[metric] / top) * 100}%` }} />
            </button>
          ))}
        </div>
        {tip && (
          <div className={styles.tip} aria-hidden="true" style={{ left: `${place(at)}%`, bottom: `calc(${Math.min(84, (tip[metric] / top) * 100)}% + 0.625rem)`, transform: `translateX(${place(at) > 80 ? -88 : place(at) < 20 ? -12 : -50}%)` }}>
            <strong>{tip.date === today ? "Today so far" : longDay(tip.date)}</strong>{format(tip[metric])} {unit(tip[metric], metric)}
          </div>
        )}
      </div>
      <div className={styles.dates} aria-hidden="true">
        {days.map((day, index) => (days.length - 1 - index) % step === 0 && (
          <span key={day.date} style={{ left: `${place(index)}%`, transform: `translateX(${place(index) > 94 ? -70 : place(index) < 5 ? -20 : -50}%)` }}>{day.date === today ? "Today" : shortDay(day.date)}</span>
        ))}
      </div>
    </div>
  );
}

function HourPanel({ rows, metric }) {
  const hours = Array.from({ length: 24 }, (_, hour) => total(rows.filter((row) => row.hour === hour), metric));
  const most = Math.max(...hours);
  const busiest = hours.indexOf(most);
  return (
    <section className={styles.panel} aria-label="Time of day">
      <div className={styles.panelHead}><h2 className={styles.hourTitle}>Time of day</h2><span>{most ? `Busiest at ${clock(busiest)}` : "Nothing yet"}</span></div>
      <ul className={styles.hours}>
        {hours.map((count, hour) => (
          <li key={hour} title={`${clock(hour)}: ${format(count)} ${unit(count, metric)}`} data-busiest={Boolean(count) && hour === busiest}>
            <span className={styles.hidden}>{clock(hour)}: {format(count)}</span><i style={{ height: `${most ? (count / most) * 100 : 0}%` }} />
          </li>
        ))}
      </ul>
      <div className={styles.clocks} aria-hidden="true"><span>12 AM</span><span>6 AM</span><span>12 PM</span><span>6 PM</span></div>
    </section>
  );
}

function RankPanel({ title, rows, metric, whole }) {
  const ranked = useMemo(() => {
    const byName = new Map();
    for (const row of rows) byName.set(row.name, (byName.get(row.name) || 0) + row[metric]);
    return [...byName].filter(([, count]) => count).sort((left, right) => right[1] - left[1]).slice(0, 4);
  }, [rows, metric]);
  return (
    <section className={styles.panel} aria-label={title}>
      <div className={styles.panelHead}><h2>{title}</h2></div>
      {ranked.length ? (
        <ul className={styles.ranks}>
          {ranked.map(([name, count]) => (
            <li key={name}><div><span title={name}>{name}</span><b>{format(count)}</b></div><i><i style={{ width: `${Math.min(100, (count / whole) * 100)}%` }} /></i></li>
          ))}
        </ul>
      ) : <p className={styles.quiet}>Nothing yet</p>}
    </section>
  );
}

function VisitList({ visits, today, yesterday, picked, listed }) {
  const [all, setAll] = useState(false);
  const shown = visits.slice(0, LIST_LENGTH);
  return (
    <section className={styles.side} aria-label="Latest visits">
      <div className={styles.sideHead}><h2>Latest visits</h2><span>{visits.length > LIST_LENGTH ? `Last ${LIST_LENGTH}` : format(visits.length)}</span></div>
      <div className={styles.visits} data-all={all}>
        {shown.length === 0 && <p className={styles.quiet}>{!listed ? "This day is too far back to list its visits." : picked ? "No visits on this day." : "No visits yet."}</p>}
        <ol>
          {shown.map((visit, index) => (
            <li key={index}>
              {(index === 0 || shown[index - 1].date !== visit.date) && <h3>{visit.date === today ? "Today" : visit.date === yesterday ? "Yesterday" : longDay(visit.date)}</h3>}
              <div><time>{visit.time}</time><p title={visit.place}><strong>{visit.place}</strong>{visit.source}, {visit.device}</p></div>
            </li>
          ))}
        </ol>
        {shown.length > 8 && !all && <button type="button" className={styles.more} onClick={() => setAll(true)}>Show {shown.length - 8} more</button>}
      </div>
    </section>
  );
}

function AccountWindow({ dialogRef, username, message }) {
  const close = () => dialogRef.current?.close();
  return (
    <dialog ref={dialogRef} className={styles.account} aria-labelledby="account-title" onClick={(event) => { if (event.target === event.currentTarget) close(); }}>
      <div>
        <div className={styles.accountHead}><h2 id="account-title">Account</h2><button type="button" className={styles.soft} onClick={close}>Close</button></div>
        {message && <p className={styles.message} data-good={Boolean(message.good)} role={message.good ? "status" : "alert"}>{message.text}</p>}
        <form id="login-form" action={changeCredentialsAction}>
          <label><span>Username</span><input name="username" type="text" defaultValue={username} autoComplete="username" autoCapitalize="none" spellCheck="false" minLength={3} maxLength={64} required /></label>
          <label><span>New password<small>12 characters or more</small></span><input name="newPassword" type="password" autoComplete="new-password" minLength={12} maxLength={128} required /></label>
          <label><span>New password again</span><input name="confirmPassword" type="password" autoComplete="new-password" minLength={12} maxLength={128} required /></label>
          <label><span>Current password<small>To confirm it’s you</small></span><input name="currentPassword" type="password" autoComplete="current-password" required /></label>
        </form>
        <div className={styles.accountEnd}>
          <button type="submit" form="login-form" className={styles.main}>Save new login</button>
          <form action={logoutAction}><button type="submit" className={styles.soft}>Sign out</button></form>
        </div>
      </div>
    </dialog>
  );
}

export default function AnalyticsExplorer({ data, username, message }) {
  const [range, setRange] = useState(30);
  const [chosen, setChosen] = useState(null);
  const [metric, setMetric] = useState("visitors");
  const [dark, toggleDark] = useDark();
  const phone = useMedia("(max-width: 640px)");
  const accountRef = useRef(null);
  const router = useRouter();
  const [loading, startLoading] = useTransition();

  // Coming back from saving a login, show how it went.
  useEffect(() => {
    if (!message) return;
    if (!accountRef.current?.open) accountRef.current?.showModal();
    window.history.replaceState(null, "", window.location.pathname);
  }, [message]);

  const daily = data.daily || [];
  const today = daily.at(-1)?.date;
  const days = range === 1 ? 7 : range; // Today is shown inside its week
  const picked = range === 1 ? today : chosen;
  const charted = daily.slice(-days);
  const from = picked || charted[0]?.date;
  const to = picked || today;
  const inside = (rows) => (rows || []).filter((row) => row.date >= from && row.date <= to);
  const selected = inside(daily);
  const now = total(selected, metric);
  const visits = inside(data.recent);
  // Without the source totals, count the visits in the list instead.
  const sources = data.sources ? inside(data.sources) : visits.map((visit) => ({ name: visit.source, visitors: 1, pageviews: 1 }));

  function pick(date) {
    if (range === 1) setRange(7);
    setChosen(date);
  }

  return (
    <div className={`${studio.theme} ${styles.app}`}>
      <header className={styles.header}>
        <div className={styles.brand}><BrandMark className={styles.mark} /><div><h1>Analytics</h1>{data.updatedAt && <p>Updated {data.updatedAt}</p>}</div></div>
        <div className={styles.ranges} role="group" aria-label="How far back">
          {RANGES.map(([count, name]) => <button key={count} type="button" aria-pressed={range === count} onClick={() => { setRange(count); setChosen(null); }}>{name}</button>)}
        </div>
        <div className={styles.tools}>
          <button type="button" onClick={toggleDark} aria-label={dark ? "Switch to light" : "Switch to dark"}>
            <svg width="1.25rem" height="1.25rem" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              {dark ? <><circle cx="12" cy="12" r="4" /><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" /></> : <path d="M20.5 14.2A8.5 8.5 0 0 1 9.8 3.5a8.5 8.5 0 1 0 10.7 10.7z" />}
            </svg>
          </button>
          <button type="button" onClick={() => accountRef.current?.showModal()}>Account</button>
        </div>
      </header>

      {data.failed ? (
        <main className={styles.problem}>
          <h2>Your numbers didn’t load</h2>
          <p>PostHog didn’t answer. Visits are counted separately from this page, so nothing is lost.</p>
          <button type="button" className={styles.main} disabled={loading} onClick={() => startLoading(() => router.refresh())}>{loading ? "Trying…" : "Try again"}</button>
        </main>
      ) : (
        <main className={styles.columns}>
          <VisitList key={`${from} ${to}`} visits={visits} today={today} yesterday={daily.at(-2)?.date} picked={picked} listed={!data.recentFrom || to >= data.recentFrom} />
          <div className={styles.work}>
            <section className={styles.stage} aria-label="Visits over time">
              <div className={styles.stageHead}>
                <div className={styles.metrics} role="group" aria-label="What to count">
                  {[["visitors", "Visitors"], ["pageviews", "Page views"]].map(([key, name]) => (
                    <button key={key} type="button" aria-pressed={metric === key} onClick={() => setMetric(key)}><span>{name}</span><strong>{format(total(selected, key))}</strong></button>
                  ))}
                </div>
                <div className={styles.about}>
                  <div aria-live="polite">
                    <p>{!picked ? `${shortDay(from)} to ${shortDay(to)}` : picked === today ? "Today so far" : longDay(picked)}</p>
                    <p>{comparison({ daily, days, picked, today, metric, now })}</p>
                  </div>
                  {chosen && range !== 1 && <button type="button" className={styles.main} onClick={() => setChosen(null)}>Show all {days} days</button>}
                </div>
              </div>
              <DayChart {...{ metric, picked, pick, today, phone }} days={charted} />
            </section>
            <div className={styles.small}>
              <HourPanel rows={inside(data.hourly)} metric={metric} />
              <RankPanel title="Came from" rows={sources} metric={metric} whole={data.sources ? now : visits.length} />
              <RankPanel title="Pages" rows={inside(data.pages)} metric={metric} whole={now} />
            </div>
          </div>
        </main>
      )}
      <AccountWindow dialogRef={accountRef} username={username} message={message} />
    </div>
  );
}
