// One request to POST /chat/completions, streamed. Sends only what the OpenAI
// format describes: model, messages, tools, stream and stream_options.

export class ApiError extends Error {
  constructor(message, { status = null, retryAfter = null } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.retryAfter = retryAfter; // Seconds, when the server named them.
    this.canRetry = status === 429 || status >= 500;
  }
}

// Gives the data of each event in the stream.
async function* events(body) {
  let rest = '';
  for await (const text of body.pipeThrough(new TextDecoderStream())) {
    const lines = (rest + text).split('\n');
    rest = lines.pop();
    for (const line of lines) if (line.startsWith('data:')) yield line.slice(5).trim();
  }
  if (rest.startsWith('data:')) yield rest.slice(5).trim();
}

// Tool calls arrive in fragments. An index says which call a fragment belongs
// to. A fragment without one belongs to the call with its id, or to the last.
function addFragments(calls, fragments) {
  for (const { index, id, function: part = {} } of fragments) {
    let call = index === undefined || index === null
      ? (id ? calls.find((one) => one.id === id) : calls.at(-1))
      : calls.find((one) => one.index === index);
    if (!call) calls.push((call = { index, id: '', name: '', arguments: '' }));
    call.id ||= id ?? '';
    call.name ||= part.name ?? '';
    call.arguments += part.arguments ?? '';
  }
}

// Resolves with { text, calls, finish, usage }. `usage` is null when the
// provider sent none. Node itself gives up when nothing at all arrives for five
// minutes, which ends the run without a result.
export async function chat({ baseUrl, key, model, messages, tools, signal }) {
  let response;
  try {
    response = await fetch(`${baseUrl.replace(/\/+$/, '')}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
      body: JSON.stringify({ model, messages, tools, stream: true, stream_options: { include_usage: true } }),
      redirect: 'error', // Never carry the key to another address.
      signal,
    });
  } catch (error) {
    if (signal.aborted) throw signal.reason;
    throw new ApiError(`No connection: ${error.cause?.message ?? error.message}`);
  }
  if (!response.ok) {
    const text = await response.text().catch(() => '');
    const retryAfter = Number(response.headers.get('retry-after')) || null;
    throw new ApiError(`HTTP ${response.status}: ${text.slice(0, 500)}`, { status: response.status, retryAfter });
  }

  const reply = { text: '', calls: [], finish: null, usage: null };
  try {
    for await (const data of events(response.body)) {
      if (data === '[DONE]') {
        reply.finish ??= 'stop';
        break;
      }
      const part = JSON.parse(data);
      if (part.error) throw new ApiError(`Error in the stream: ${JSON.stringify(part.error).slice(0, 500)}`);
      reply.usage = part.usage ?? reply.usage;
      const choice = part.choices?.[0];
      if (!choice) continue;
      reply.text += choice.delta?.content ?? '';
      addFragments(reply.calls, choice.delta?.tool_calls ?? []);
      reply.finish = choice.finish_reason ?? reply.finish;
    }
  } catch (error) {
    if (signal.aborted) throw signal.reason;
    if (error instanceof ApiError) throw error;
    throw new ApiError(`The stream broke off: ${error.message}`);
  }
  if (!reply.finish) throw new ApiError('The stream ended without a finish reason.');
  return reply;
}
