// apps/api/src/models/Message.js
import mongoose from "mongoose";

const messageSchema = new mongoose.Schema(
  {
    match: { type: mongoose.Schema.Types.ObjectId, ref: "Match", required: true },
    from: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    kind: { type: String, enum: ["text", "photo", "gif", "reply", "call"], default: "text" }, // reply: a like on a prompt/photo; call: a video call
    quote: { prompt: String, answer: String, photo: String }, // what a "reply" message liked
    text: { type: String, default: "", maxlength: 2000 },
    media: { url: String, width: Number, height: Number, publicId: String, sensitive: Boolean }, // photo or GIF; sensitive: shown blurred
    call: { status: { type: String, enum: ["answered", "missed", "declined"] }, seconds: Number }, // how a video call went
    reactions: { type: [{ _id: false, user: { type: mongoose.Schema.Types.ObjectId, ref: "User" }, emoji: String }], default: [] }, // one per person
    deletedAt: Date, // deleted by the sender: the text, photo or GIF is erased, both see "Message deleted"
  },
  { timestamps: true }
);

messageSchema.index({ match: 1, createdAt: 1 });

export const Message = mongoose.model("Message", messageSchema);
