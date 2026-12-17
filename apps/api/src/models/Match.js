// apps/api/src/models/Match.js
import mongoose from "mongoose";

// users is always sorted, so one pair can only have one match
const matchSchema = new mongoose.Schema(
  {
    users: { type: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }], required: true },
    pairKey: { type: String, required: true, unique: true },
    lastMessageAt: { type: Date, default: null },
    lastMessage: { text: String, kind: String, from: { type: mongoose.Schema.Types.ObjectId, ref: "User" }, createdAt: Date },
    lastReadAt: { type: Map, of: Date, default: {} }, // userId → when they last read this chat
    endedAt: { type: Date, default: null }, // set when one of them blocks or reports
  },
  { timestamps: true }
);

matchSchema.index({ users: 1, endedAt: 1 });

export const pairKeyOf = (a, b) => [String(a), String(b)].sort().join(":");

export const Match = mongoose.model("Match", matchSchema);
