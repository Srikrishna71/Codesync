import roomService from '../services/roomService.js';

export function getHealth(req, res) {
  res.json({
    status: 'ok',
    uptime: process.uptime(),
    activeRooms: roomService.getRoomCount(),
    timestamp: new Date().toISOString(),
  });
}
