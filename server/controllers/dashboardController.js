import userService from '../services/userService.js';
import roomPersistenceService from '../services/roomPersistenceService.js';
import { isDbConnected } from '../config/db.js';

export async function getDashboard(req, res, next) {
  try {
    const user = await userService.findPublicById(req.user.id);
    const recentRooms = await roomPersistenceService.enrichRecentRooms(user?.recentRooms ?? []);

    res.json({
      recentRooms,
      lastRoomId: user?.lastRoomId ?? null,
      preferences: user?.preferences ?? { language: 'javascript', theme: 'dark' },
      // Lets the frontend show an honest "history isn't saved right now"
      // notice instead of silently showing an empty list forever when no
      // database is configured.
      persistenceEnabled: isDbConnected(),
    });
  } catch (err) {
    next(err);
  }
}
