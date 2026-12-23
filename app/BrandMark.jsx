export default function BrandMark({ className }) {
  return (
    <span className={className}>
      <svg viewBox="0 0 32 32" width="50%" height="50%" aria-hidden="true">
        <rect x="3" y="6" width="3" height="20" rx="1" fill="#fff" />
        <rect x="8" y="6" width="1.8" height="20" rx=".9" fill="#fff" />
        <rect x="12" y="6" width="4" height="20" rx="1" fill="#fff" />
        <rect x="18" y="6" width="2" height="20" rx="1" fill="#fff" />
        <rect x="23" y="6" width="6" height="20" rx="1" fill="#f5c800" />
      </svg>
    </span>
  );
}
