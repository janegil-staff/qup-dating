// apps/api/src/models/Block.js
import mongoose from "mongoose";

const blockSchema = new mongoose.Schema(
  {
    from: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    to: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true }
);

blockSchema.index({ from: 1, to: 1 }, { unique: true });
blockSchema.index({ to: 1 });

export const Block = mongoose.model("Block", blockSchema);
