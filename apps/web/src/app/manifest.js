// apps/web/src/app/manifest.js
// Web app manifest: name and icons when someone adds Qup Dating to their home screen.
// The favicon itself is src/app/favicon.ico + icon.svg, and apple-icon.png for iPhones (Next.js picks them up).
export default function manifest() {
  return {
    name: "Qup Dating",
    short_name: "Qup Dating",
    description: "Match. Connect. Love.",
    start_url: "/discover",
    display: "standalone",
    background_color: "#160b12",
    theme_color: "#ec1c5c",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
