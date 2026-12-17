// apps/api/src/models/Report.js
import mongoose from "mongoose";
import { REPORT_ACTIONS, REPORT_REASONS } from "@qup-dating/shared/schemas";

// open → dismissed (no rule broken) or actioned (photos removed / account banned), by an admin
const reportSchema = new mongoose.Schema(
  {
    from: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    about: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    reason: { type: String, enum: REPORT_REASONS, required: true },
    details: { type: String, maxlength: 1000 },
    status: { type: String, enum: ["open", "dismissed", "actioned"], default: "open" },
    action: { type: String, enum: REPORT_ACTIONS, default: null },
    note: { type: String, maxlength: 1000, default: null }, // the admin's own note
    handledBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    handledAt: { type: Date, default: null },
  },
  { timestamps: true }
);

reportSchema.index({ status: 1, createdAt: -1 });
reportSchema.index({ about: 1, status: 1 });

export const Report = mongoose.model("Report", reportSchema);
