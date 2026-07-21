/** @type {Map<string, { startedBy: string, startedAt: number }>} */
const runningRooms = new Map();

function isRunning(roomId) {
  return runningRooms.has(roomId);
}

/**
 * Atomically checks-and-sets in the same synchronous tick (no await in
 * between), so two 'run-code' events for the same room - however close
 * together - can never both acquire the lock. Returns false if a job is
 * already running.
 */
function tryStart(roomId, startedBy) {
  if (runningRooms.has(roomId)) return false;
  runningRooms.set(roomId, { startedBy, startedAt: Date.now() });
  return true;
}

function finish(roomId) {
  runningRooms.delete(roomId);
}

function getRunningInfo(roomId) {
  return runningRooms.get(roomId) ?? null;
}

export default { isRunning, tryStart, finish, getRunningInfo };
