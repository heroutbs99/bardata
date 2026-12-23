import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import BrandMark from "../BrandMark";
import studio from "../generator.module.css";
import { ANALYTICS_SESSION_COOKIE, readAnalyticsSession } from "@/lib/analytics-auth";
import { getAnalyticsData } from "@/lib/posthog-analytics";
import AnalyticsExplorer from "./AnalyticsExplorer";
import styles from "./analytics.module.css";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "BarData Analytics",
  description: "Private visitor analytics for BarData.",
  robots: {
    index: false,
    follow: false,
    nocache: true,
  },
};

const accountMessages = {
  saved: { good: true, text: "Saved. Use your new login next time." },
  "invalid-username": { text: "Use 3 to 64 letters, numbers, dots, dashes, underscores or @ for the username." },
  "invalid-password": { text: "The new password needs 12 to 128 characters." },
  "password-mismatch": { text: "The two new passwords don’t match." },
  "current-password": { text: "The current password isn’t right." },
  "storage-error": { text: "Your new login couldn’t be saved. Try again." },
};

export default async function AnalyticsPage({ searchParams }) {
  const cookieStore = await cookies();
  const session = readAnalyticsSession(cookieStore.get(ANALYTICS_SESSION_COOKIE)?.value);

  if (!session) {
    redirect("/analytics/login");
  }

  const params = await searchParams;
  const data = await getAnalyticsData();

  if (!data.configured) {
    return (
      <main className={`${studio.theme} ${styles.center}`}>
        <section className={styles.box}>
          <div className={styles.boxBrand}><BrandMark className={styles.mark} /><div><h1>BarData Analytics</h1><p>Not connected yet</p></div></div>
          <p>Add these settings in Vercel to connect PostHog, then deploy again.</p>
          <ul className={styles.missing}>{data.missing.map((name) => <li key={name}><code>{name}</code></li>)}</ul>
        </section>
      </main>
    );
  }

  return <AnalyticsExplorer data={data} username={session.username} message={accountMessages[params?.security]} />;
}
