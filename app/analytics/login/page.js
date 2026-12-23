import BrandMark from "../../BrandMark";
import studio from "../../generator.module.css";
import { loginAction } from "../actions";
import styles from "../analytics.module.css";

export const metadata = {
  title: "Sign in | BarData Analytics",
  description: "Private sign-in for BarData Analytics.",
  robots: { index: false, follow: false, nocache: true },
};

export default async function AnalyticsLoginPage({ searchParams }) {
  const params = await searchParams;

  return (
    <main className={`${studio.theme} ${styles.center}`}>
      <section className={styles.box}>
        <div className={styles.boxBrand}><BrandMark className={styles.mark} /><div><h1>BarData Analytics</h1><p>Private, for the owner</p></div></div>
        {params?.error === "invalid" && <p className={styles.message} role="alert">That username and password don’t match. Try again.</p>}
        {params?.signedOut === "1" && <p className={styles.message} data-good="true" role="status">You’re signed out.</p>}
        <form action={loginAction}>
          <label><span>Username</span><input name="username" type="text" autoComplete="username" autoCapitalize="none" spellCheck="false" required autoFocus /></label>
          <label><span>Password</span><input name="password" type="password" autoComplete="current-password" required /></label>
          <button type="submit" className={styles.main}>Sign in</button>
        </form>
      </section>
    </main>
  );
}
