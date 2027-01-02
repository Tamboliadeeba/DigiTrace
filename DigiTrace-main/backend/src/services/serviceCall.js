// One request to the Python service. A hosted service that is asleep or restarting refuses the
// connection or answers 502/503/504 for a while, so those are tried again after a pause.
const NOT_READY = new Set([502, 503, 504]);
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export async function callService(config, path, payload) {
  const delays = config.analysisRetryDelaysMs ?? [];
  for (let attempt = 0; ; attempt += 1) {
    let response, error;
    try {
      response = await fetch(`${config.analysisUrl}${path}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Internal-Secret': config.analysisSecret },
        body: JSON.stringify(payload),
        redirect: 'error', // the secret is never sent anywhere else
        signal: AbortSignal.timeout(config.analysisTimeoutMs),
      });
    } catch (err) {
      error = err;
    }
    const retry = error ? error.name !== 'TimeoutError' : NOT_READY.has(response.status);
    if (!retry || attempt >= delays.length) {
      if (error) throw error;
      return response;
    }
    console.warn(`Python service not ready for ${path} (${error ? error.cause?.code ?? error.message : response.status}). Trying again in ${delays[attempt]} ms.`);
    await response?.body?.cancel();
    await pause(delays[attempt]);
  }
}
