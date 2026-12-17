// apps/api/src/models/Like.js
import mongoose from "mongoose";

// One decision per pair and direction. "pass" is stored too, so the person isn't shown again.
const likeSchema = new mongoose.Schema(
  {
    from: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    to: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    action: { type: String, enum: ["like", "pass"], required: true },
  },
  { timestamps: true }
);

likeSchema.index({ from: 1, to: 1 }, { unique: true });
likeSchema.index({ to: 1, action: 1 });

export const Like = mongoose.model("Like", likeSchema);
