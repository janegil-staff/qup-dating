// apps/api/src/routes/index.js
import { Router } from "express";
import auth from "./auth.routes.js";
import profile from "./profile.routes.js";
import discover from "./discover.routes.js";
import likes from "./likes.routes.js";
import matches from "./matches.routes.js";
import calls from "./calls.routes.js";
import safety from "./safety.routes.js";
import photos from "./photos.routes.js";
import realtime from "./realtime.routes.js";
import admin from "./admin.routes.js";
import account from "./account.routes.js";
import gifs from "./gifs.routes.js";
import verification from "./verification.routes.js";
import cities from "./cities.routes.js";

const router = Router();

router.get("/health", (req, res) => res.json({ ok: true }));
router.use("/auth", auth);
router.use("/profile", profile);
router.use("/discover", discover);
router.use("/likes", likes);
router.use("/matches", matches);
router.use("/calls", calls);
router.use("/safety", safety);
router.use("/photos", photos);
router.use("/admin", admin);
router.use("/account", account);
router.use("/gifs", gifs);
router.use("/verification", verification);
router.use("/cities", cities);
router.use("/", realtime);

export default router;
