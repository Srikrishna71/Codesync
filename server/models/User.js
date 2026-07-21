import mongoose from 'mongoose';

const recentRoomSchema = new mongoose.Schema(
  {
    roomId: { type: String, required: true },
    lastOpened: { type: Date, default: Date.now },
  },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    username: { type: String, required: true, unique: true, trim: true, minlength: 2, maxlength: 24 },
    email: { type: String, required: true, unique: true, trim: true, lowercase: true },
    passwordHash: { type: String, required: true },
    // Session-persistence (Feature 4): last-used editor preferences and the
    // most recent room, restored automatically on next login.
    preferences: {
      language: { type: String, default: 'javascript' },
      theme: { type: String, default: 'dark' },
    },
    lastRoomId: { type: String, default: null },
    // Bounded, most-recent-first list for the dashboard (Feature 3). Capped
    // at insert time in userRepository, not here, to keep the schema simple.
    recentRooms: { type: [recentRoomSchema], default: [] },
    lastLogin: { type: Date, default: null },
  },
  { timestamps: true }
);

export default mongoose.models.User || mongoose.model('User', userSchema);
