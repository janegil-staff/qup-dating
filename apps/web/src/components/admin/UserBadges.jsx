// apps/web/src/components/admin/UserBadges.jsx
// Small labels on a person in Admin → Users: admin, banned, verified, email not confirmed, test profile.
export function UserBadges({ user }) {
  const badges = [
    user.admin && ["Admin", "bg-slate-900 text-white ring-slate-900"],
    user.banned && ["Banned", "bg-red-50 text-red-800 ring-red-200"],
    user.verified && ["Verified", "bg-sky-50 text-sky-800 ring-sky-200"],
    !user.emailConfirmed && ["Email not confirmed", "bg-amber-50 text-amber-800 ring-amber-200"],
    user.test && ["Test profile", "bg-violet-50 text-violet-800 ring-violet-200"],
  ].filter(Boolean);
  return badges.map(([label, tone]) => (
    <span key={label} className={`inline-flex rounded-md px-1.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${tone}`}>
      {label}
    </span>
  ));
}
