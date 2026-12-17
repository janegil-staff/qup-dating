// apps/web/src/components/Avatar.jsx
/* eslint-disable @next/next/no-img-element */
export function Avatar({ person, size = "md" }) {
  const cls = size === "lg" ? "size-full text-6xl" : size === "sm" ? "size-10 text-base" : "size-14 text-xl";
  const photo = person.photos?.[0];
  if (photo) return <img src={photo} alt="" className={`${cls} rounded-2xl object-cover`} />;
  return (
    <div className={`${cls} flex items-center justify-center rounded-2xl bg-gradient-to-br from-brand-500 to-brand-700 font-bold text-white`}>
      {person.name?.[0]?.toUpperCase() ?? "?"}
    </div>
  );
}
