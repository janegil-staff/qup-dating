// apps/api/src/models/Call.js
// A video call between two matched people. The video itself goes through LiveKit; this is who called whom and how
// it went. ringing → active → ended, or ringing → missed (no answer) / declined / cancelled (caller hung up).
import mongoose from "mongoose";

export const CALL_STATUSES = ["ringing", "active", "ended", "missed", "declined", "cancelled"];

const callSchema = new mongoose.Schema(
  {
    match: { type: mongoose.Schema.Types.ObjectId, ref: "Match", required: true },
    from: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    to: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    status: { type: String, enum: CALL_STATUSES, default: "ringing" },
    answeredAt: Date,
    endedAt: Date,
  },
  { timestamps: true }
);

callSchema.index({ from: 1, status: 1 });
callSchema.index({ to: 1, status: 1 });

export const Call = mongoose.model("Call", callSchema);
