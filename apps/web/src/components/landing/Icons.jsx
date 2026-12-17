// apps/web/src/components/landing/Icons.jsx
const line = { fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round" };

export function HeartLogo({ className = "size-10" }) {
  return (
    <svg viewBox="0 0 48 44" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="qup-heart" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ff5c8a" />
          <stop offset="1" stopColor="#c9124a" />
        </linearGradient>
      </defs>
      <path
        d="M24 41 C9 30 3 22 3 13.5 3 7.2 8 2.5 14 2.5c4.2 0 7.7 2.3 10 5.8 2.3-3.5 5.8-5.8 10-5.8 6 0 11 4.7 11 11 0 8.5-6 16.5-21 27.5Z"
        fill="none"
        stroke="url(#qup-heart)"
        strokeWidth="5"
        strokeLinejoin="round"
      />
      <path d="M17 17c2-3 5-3.5 7-1" fill="none" stroke="#ffd3df" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export const GlobeIcon = (p) => (
  <svg viewBox="0 0 24 24" {...p} aria-hidden="true">
    <circle cx="12" cy="12" r="9" {...line} />
    <path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3Z" {...line} />
  </svg>
);

export const PinIcon = (p) => (
  <svg viewBox="0 0 24 24" {...p} aria-hidden="true">
    <path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21Z" {...line} />
    <path d="M9.8 9.2c.6-1.4 2.6-1.6 3.4-.2.9 1.4-.4 2.6-1.2 3.3-.8-.7-2.6-1.6-2.2-3.1Z" {...line} />
  </svg>
);

export const ShieldIcon = (p) => (
  <svg viewBox="0 0 24 24" {...p} aria-hidden="true">
    <path d="M12 3 4.5 6v5.5c0 4.6 3.1 8 7.5 9.5 4.4-1.5 7.5-4.9 7.5-9.5V6L12 3Z" {...line} />
    <path d="m8.8 12.2 2.2 2.2 4.4-4.6" {...line} />
  </svg>
);

export const HeartOutline = ({ className }) => (
  <svg viewBox="0 0 24 22" className={className} aria-hidden="true">
    <path d="M12 20C5 15 2 11.2 2 7.2 2 4.3 4.3 2 7.2 2c2 0 3.7 1 4.8 2.7C13.1 3 14.8 2 16.8 2 19.7 2 22 4.3 22 7.2c0 4-3 7.8-10 12.8Z" {...line} />
  </svg>
);

/** Soft wave between sections. `flip` turns it upside down. */
export function Wave({ className = "", flip = false }) {
  return (
    <svg viewBox="0 0 1440 90" preserveAspectRatio="none" className={`block h-12 w-full sm:h-20 ${flip ? "rotate-180" : ""} ${className}`} aria-hidden="true">
      <path d="M0 50 C 240 10 480 10 720 45 S 1200 85 1440 35 L1440 90 L0 90 Z" fill="currentColor" />
    </svg>
  );
}
