import styles from "./generator.module.css";

export default function BrandMark() {
  return (
    <span className={styles.brandMark}>
      <svg width="26" height="26" viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <rect x="3" y="6" width="3" height="20" rx="1" fill="currentColor" />
        <rect x="8" y="6" width="1.8" height="20" rx="0.9" fill="currentColor" />
        <rect x="12" y="6" width="4" height="20" rx="1" fill="currentColor" />
        <rect x="18" y="6" width="2" height="20" rx="1" fill="currentColor" />
        <rect x="23" y="6" width="6" height="20" rx="1" fill="var(--app-accent)" />
      </svg>
    </span>
  );
}
