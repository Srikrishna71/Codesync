import roomService from '../services/roomService.js';

export function broadcastParticipants(io, roomId) {
  const participants = roomService.getParticipants(roomId);
  io.to(roomId).emit('participants-updated', { participants });
}
