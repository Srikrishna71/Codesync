import mongoose from 'mongoose';

const roomSchema = new mongoose.Schema(
  {
    roomId: { type: String, required: true, unique: true },
    ownerUserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    ownerUsername: { type: String, default: null }, // denormalized for quick dashboard display
    code: { type: String, default: '' },
    language: { type: String, default: 'javascript' },
    theme: { type: String, default: 'dark' },
    // Active participants only, per the brief - this is a point-in-time
    // snapshot for restart recovery/dashboard display, not the live source
    // of truth (that's still the in-memory roomService during normal
    // operation; see services/roomPersistenceService.js).
    participants: { type: [String], default: [] },
    lastActivityAt: { type: Date, default: Date.now },
  },
  { timestamps: { createdAt: 'createdAt', updatedAt: false } }
);

roomSchema.index({ lastActivityAt: 1 });

export default mongoose.models.Room || mongoose.model('Room', roomSchema);
