#!/usr/bin/env bash
# fix-discover.sh - run from the root of qup-dating: bash fix-discover.sh
set -euo pipefail
[ -f apps/api/src/controllers/discoverController.js ] || { echo "Run this from the root of qup-dating."; exit 1; }
patch=$(mktemp); trap 'rm -f "$patch"' EXIT
cat > "$patch" <<'QUP_PATCH_END'
diff --git a/apps/api/package.json b/apps/api/package.json
index 0913c65..3df5b72 100644
--- a/apps/api/package.json
+++ b/apps/api/package.json
@@ -10,7 +10,8 @@
     "test": "node --test",
     "seed": "node --env-file-if-exists=.env scripts/seed.js",
     "seed:clear": "node --env-file-if-exists=.env scripts/seed-clear.js",
-    "admin": "node --env-file-if-exists=.env scripts/make-admin.js"
+    "admin": "node --env-file-if-exists=.env scripts/make-admin.js",
+    "discover:why": "node --env-file-if-exists=.env scripts/discover-why.js"
   },
   "dependencies": {
     "@qup-dating/shared": "*",
diff --git a/apps/api/scripts/discover-why.js b/apps/api/scripts/discover-why.js
new file mode 100644
index 0000000..7d18c64
--- /dev/null
+++ b/apps/api/scripts/discover-why.js
@@ -0,0 +1,50 @@
+// apps/api/scripts/discover-why.js
+// npm run discover:why -- you@example.com
+// Why does (or doesn't) this account see people in Discover? Counts who is left after each rule. Only reads.
+const mongoose = (await import("mongoose")).default;
+const { connectDb } = await import("../src/config/db.js");
+const { User } = await import("../src/models/User.js");
+const { Like } = await import("../src/models/Like.js");
+const { HAS_VISIBLE_PHOTO } = await import("../src/lib/photoCheck.js");
+const { baseFilter, findPeople } = await import("../src/controllers/discoverController.js");
+
+const email = process.argv[2]?.trim().toLowerCase();
+if (!email) {
+  console.error("Usage: npm run discover:why -- you@example.com");
+  process.exit(1);
+}
+
+mongoose.set("autoIndex", false); // look, don't touch
+mongoose.set("autoCreate", false);
+await connectDb();
+try {
+  const me = await User.findOne({ email });
+  if (!me) throw new Error(`No account with ${email} in this database.`);
+  console.log(`\nLooking for ${me.interestedIn.join(", ") || "anyone"}, aged ${me.ageMin}-${me.ageMax}, ${me.worldwide ? "worldwide" : `within ${me.maxDistanceKm} km`}`);
+  console.log(`Location: ${me.location?.coordinates?.length ? "set" : "NOT set (the website asks for it before showing anyone)"}\n`);
+
+  const decided = await Like.find({ from: me._id }).distinct("to");
+  const all = await baseFilter(me, decided);
+  const steps = [
+    ["Other accounts", { _id: { $ne: me._id } }],
+    ["not banned or paused", { bannedAt: null, paused: { $ne: true } }],
+    ["have a photo", { "photos.0": { $exists: true } }],
+    ["photo is approved, not held by the photo check", HAS_VISIBLE_PHOTO],
+    ["a gender you look for", all.gender ? { gender: all.gender } : {}],
+    ["they look for your gender", all.interestedIn ? { interestedIn: all.interestedIn } : {}],
+    ["in your age range", { birthDate: all.birthDate }],
+    ["not already liked, passed or blocked", { _id: all._id }],
+  ];
+  const rules = [];
+  for (const [label, rule] of steps) {
+    rules.push(rule);
+    console.log(String(await User.countDocuments({ $and: rules })).padStart(6), label);
+  }
+  const shown = await findPeople(me, all, 1000);
+  console.log(String(shown.length).padStart(6), "shown in Discover (after distance)\n");
+} catch (err) {
+  console.error(err.message);
+  process.exitCode = 1;
+} finally {
+  await mongoose.disconnect();
+}
diff --git a/apps/api/src/controllers/discoverController.js b/apps/api/src/controllers/discoverController.js
index 2c1634a..62e0332 100644
--- a/apps/api/src/controllers/discoverController.js
+++ b/apps/api/src/controllers/discoverController.js
@@ -23,7 +23,7 @@ function birthDateRange(ageMin, ageMax, today = new Date()) {
 }
 
 /** Who I may see: fits my filters and I fit theirs, has a photo, not banned, not me, not blocked either way. */
-async function baseFilter(me, exclude) {
+export async function baseFilter(me, exclude) {
   const [blocked, blockedBy] = await Promise.all([
     Block.find({ from: me._id }).distinct("to"),
     Block.find({ to: me._id }).distinct("from"),
@@ -40,10 +40,13 @@ async function baseFilter(me, exclude) {
   return filter;
 }
 
-/** Nearest first within my distance (any distance when worldwide); recently active first without a location. */
-async function findPeople(me, filter, limit) {
+/**
+ * Nearest first within my distance (any distance when worldwide); recently active first without a location.
+ * $geoNear only finds people who have a location, so worldwide the rest come after them, recently active first.
+ */
+export async function findPeople(me, filter, limit) {
   if (me.location?.coordinates?.length) {
-    return User.aggregate([
+    const near = await User.aggregate([
       {
         $geoNear: {
           near: { type: "Point", coordinates: [...me.location.coordinates] },
@@ -57,6 +60,12 @@ async function findPeople(me, filter, limit) {
       { $sort: { distance: 1, lastActiveAt: -1 } },
       { $limit: limit },
     ]);
+    if (!me.worldwide || near.length >= limit) return near;
+    const elsewhere = await User.find({ ...filter, "location.coordinates": { $exists: false } })
+      .sort({ lastActiveAt: -1 })
+      .limit(limit - near.length)
+      .lean();
+    return [...near, ...elsewhere];
   }
   return User.find(filter).sort({ lastActiveAt: -1 }).limit(limit).lean();
 }
diff --git a/apps/web/src/app/(app)/discover/page.jsx b/apps/web/src/app/(app)/discover/page.jsx
index f2e71a1..ca7b9ff 100644
--- a/apps/web/src/app/(app)/discover/page.jsx
+++ b/apps/web/src/app/(app)/discover/page.jsx
@@ -38,6 +38,7 @@ export default function DiscoverPage() {
   const { me, setMe } = useMe();
   const realtime = useRealtimeContext();
   const [people, setPeople] = useState(null);
+  const [failed, setFailed] = useState(null); // why the people couldn't be loaded: say so, don't show "no more people"
   const [superLeft, setSuperLeft] = useState(null);
   const [expanded, setExpanded] = useState(false);
   const [reporting, setReporting] = useState(false);
@@ -56,14 +57,20 @@ export default function DiscoverPage() {
     setDrag(d);
   };
 
-  const load = () =>
-    api
+  const load = () => {
+    setPeople(null);
+    setFailed(null);
+    return api
       .discover()
       .then((r) => {
         setPeople(r.people);
         setSuperLeft(r.superLikesLeft ?? null);
       })
-      .catch(() => setPeople([]));
+      .catch((err) => {
+        setPeople([]);
+        setFailed(errorKey(err));
+      });
+  };
 
   useEffect(() => {
     // Everyone sets where they are once, so people near them can find them (the card below asks)
@@ -97,6 +104,7 @@ export default function DiscoverPage() {
 
   const person = people?.[0];
   const upNext = people?.[1];
+  const lastCard = people?.length === 1; // the API sends 20 at a time: get more after this one
 
   const next = () => {
     setPeople((p) => p.slice(1));
@@ -132,8 +140,9 @@ export default function DiscoverPage() {
       if (res?.superLikesLeft != null) setSuperLeft(res.superLikesLeft);
       setLast(res?.matched ? null : { person: decided });
       if (res?.matched) realtime?.celebrate(res);
+      if (lastCard) load(); // after the answer is saved, so this person doesn't come back
     },
-    [person, realtime, superLeft, t] // eslint-disable-line react-hooks/exhaustive-deps
+    [person, lastCard, realtime, superLeft, t] // eslint-disable-line react-hooks/exhaustive-deps
   );
 
   const undo = async () => {
@@ -196,6 +205,7 @@ export default function DiscoverPage() {
   const safety = (fn) => async () => {
     await fn(person.id).catch(() => {});
     next();
+    if (lastCard) load();
   };
 
   const [dragKind, dragStrength] = dragStamp(drag);
@@ -262,7 +272,10 @@ export default function DiscoverPage() {
       {people && !person && (
         <div className="card-size flex flex-col items-center justify-center gap-4 rounded-[28px] bg-white/5 p-10 text-center text-white/80 ring-1 ring-white/10">
           <span className="radar" aria-hidden />
-          <p className="max-w-xs text-lg">{t("swipe.empty")}</p>
+          <p className="max-w-xs text-lg">{t(failed ?? "swipe.empty")}</p>
+          <button onClick={load} className="rounded-full bg-rose px-5 py-2.5 text-sm font-semibold text-white transition hover:opacity-90">
+            {t("verify.tryAgain")}
+          </button>
         </div>
       )}
 
@@ -365,6 +378,7 @@ export default function DiscoverPage() {
           onDone={() => {
             setReporting(false);
             next();
+            if (lastCard) load();
           }}
         />
       )}
QUP_PATCH_END
git apply --check "$patch" || { echo "Nothing changed: the files differ from the version this was made for (or it is already applied)."; exit 1; }
git apply "$patch"
echo "Done. Changed:"
git status --short
