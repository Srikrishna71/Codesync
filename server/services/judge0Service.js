import { env } from '../config/env.js';
import AppError from '../utils/AppError.js';

/**
 * Uses Judge0's synchronous mode (wait=true) rather than the
 * submit-then-poll flow. This keeps the integration simple - one HTTP
 * call, one response - at the cost of not getting a true server-driven
 * "Running" callback partway through (we synthesize that status locally by
 * broadcasting 'execution-started' the instant the request begins). Judge0
 * CE's own request timeout is generally below our EXECUTION_TIMEOUT_MS
 * abort, so this is a reasonable trade-off for a single-job-per-room model
 * without adding polling/retry machinery.
 */
async function execute({ languageId, sourceCode, stdin }) {
  const headers = { 'Content-Type': 'application/json' };
  if (env.judge0ApiKey) {
    headers['X-RapidAPI-Key'] = env.judge0ApiKey;
    headers['X-RapidAPI-Host'] = env.judge0ApiHost;
  }

  const controller = new AbortController();
  const timeoutHandle = setTimeout(() => controller.abort(), env.executionTimeoutMs);

  let response;
  try {
    response = await fetch(
      `${env.judge0BaseUrl}/submissions?base64_encoded=true&wait=true`,
      {
        method: 'POST',
        headers,
        body: JSON.stringify({
          language_id: languageId,
          source_code: encodeBase64(sourceCode),
          stdin: stdin ? encodeBase64(stdin) : undefined,
        }),
        signal: controller.signal,
      }
    );
  } catch (err) {
    if (err.name === 'AbortError') {
      throw new AppError('Execution timed out.', 'EXECUTION_TIMEOUT', 504);
    }
    throw new AppError('Could not reach the code execution service.', 'JUDGE0_UNAVAILABLE', 502);
  } finally {
    clearTimeout(timeoutHandle);
  }

  if (!response.ok) {
    throw new AppError(
      `Code execution service returned an error (${response.status}).`,
      'JUDGE0_UNAVAILABLE',
      502
    );
  }

  let data;
  try {
    data = await response.json();
  } catch {
    throw new AppError('Code execution service returned an invalid response.', 'JUDGE0_UNAVAILABLE', 502);
  }

  return normalize(data);
}

function encodeBase64(text) {
  return Buffer.from(text, 'utf-8').toString('base64');
}

function decodeBase64(b64) {
  return b64 ? Buffer.from(b64, 'base64').toString('utf-8') : '';
}

function normalize(data) {
  return {
    statusId: data.status?.id ?? null,
    status: data.status?.description ?? 'Unknown',
    stdout: decodeBase64(data.stdout),
    stderr: decodeBase64(data.stderr),
    compileOutput: decodeBase64(data.compile_output),
    time: data.time ?? null, // seconds, as a string, per Judge0
    memory: data.memory ?? null, // KB
  };
}

export default { execute };
