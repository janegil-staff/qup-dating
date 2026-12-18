// apps/web/src/components/call/CallIcons.jsx
// Line icons for calls (24×24, follow the text color).
const PATHS = {
  video: <><path d="M15 10.5 20.4 7a.6.6 0 0 1 .9.5v9a.6.6 0 0 1-.9.5L15 13.5" /><rect x="2.5" y="6" width="12.5" height="12" rx="2.5" /></>,
  cameraOff: <><path d="M15 10.5 20.4 7a.6.6 0 0 1 .9.5v9a.6.6 0 0 1-.9.5L15 13.5" /><path d="M10 6h2.5A2.5 2.5 0 0 1 15 8.5V11m0 4v.5a2.5 2.5 0 0 1-2.5 2.5H5A2.5 2.5 0 0 1 2.5 15.5v-7A2.5 2.5 0 0 1 5 6" /><path d="m3 3 18 18" /></>,
  mic: <><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" /></>,
  micOff: <><path d="M15 10V6a3 3 0 0 0-5.7-1.3M9 9v2a3 3 0 0 0 4.6 2.5" /><path d="M5.5 11a6.5 6.5 0 0 0 10.4 5.2M18.5 11a6.4 6.4 0 0 1-.6 2.7M12 17.5V21" /><path d="m3 3 18 18" /></>,
  hangUp: <path d="M3.2 13.6c4.9-4.6 12.7-4.6 17.6 0 .5.5.5 1.2.1 1.7l-1.6 1.9c-.4.5-1.1.6-1.6.3l-2.4-1.4a1.3 1.3 0 0 1-.6-1.2l.1-1.6a9.4 9.4 0 0 0-5.6 0l.1 1.6c0 .5-.2 1-.6 1.2l-2.4 1.4c-.5.3-1.2.2-1.6-.3l-1.6-1.9c-.4-.5-.4-1.2.1-1.7Z" />,
};

export function CallIcon({ name, className }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
      {PATHS[name]}
    </svg>
  );
}
