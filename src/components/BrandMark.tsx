export function BrandMark({ className = 'w-8 h-8' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="hm-brand-grad" x1="0" y1="0" x2="36" y2="36" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#4F46E5" />
          <stop offset="100%" stopColor="#0D9488" />
        </linearGradient>
      </defs>
      <rect width="36" height="36" rx="10" fill="url(#hm-brand-grad)" />
      <path
        d="M9 26V14.5L18 9L27 14.5V26H21.5V19.5H14.5V26H9Z"
        fill="#FFFFFF"
      />
      <rect x="16.25" y="13" width="3.5" height="3.5" rx="0.8" fill="#4F46E5" />
    </svg>
  );
}
