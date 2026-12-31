// The agent: a plain loop that gives a model a bug report and five tools.
// Prompt, tools and limits are the same for every model.

import { setTimeout as sleep } from 'node:timers/promises';
import { ApiError, chat } from './api.mjs';
import { runTool, toolList } from './tools.mjs';

export const limits = {
  steps: 30, // One step is one reply of the model, with any number of tool calls.
  minutes: 8, // Without the time we wait because the provider is busy.
  commandSeconds: 30,
  resultCharacters: 12_000, // Of a tool result. The middle of a longer one is left out.
  tries: 8, // For one request, and only after a 429 or 5xx.
};

const systemPrompt = ({ steps, minutes, commandSeconds }) => `You fix a bug in a small project. You get the bug report from a customer or a colleague. Nobody can answer questions.

Use the tools to look at the project, find the cause and fix it in the source code. The README says how the project has to behave. Everything that works now has to keep working. Change only what the fix needs.

You have at most ${steps} replies and ${minutes} minutes. A command may take ${commandSeconds} seconds.

When you are done, reply without a tool call. Begin with FIXED and say in one or two sentences what was wrong. If you could not fix it, begin with NOT FIXED.`;

const waitSeconds = (error, tries) => Math.min(error.retryAfter ?? 2 ** tries, 60);

// Works on the report until the model stops or a limit is reached. `place` is the
// workspace, and `api` holds baseUrl, key and model. Resolves with what happened, for the results file.
export async function runAgent({ report, place, api, limits: { steps, minutes, commandSeconds, resultCharacters, tries } = limits }) {
  const messages = [
    { role: 'system', content: systemPrompt({ steps, minutes, commandSeconds }) },
    { role: 'user', content: report },
  ];
  const run = {
    ended: null, error: null, finalMessage: '', steps: 0, toolCalls: 0, toolErrors: 0, cutOffReplies: 0, retries: 0,
    tokens: { input: 0, cachedInput: 0, output: 0 }, repliesWithoutUsage: 0,
  };

  const started = performance.now();
  let waited = 0;
  const secondsUsed = () => (performance.now() - started - waited) / 1000;
  const secondsLeft = () => minutes * 60 - secondsUsed();

  // Asks again while the provider is busy. That time does not count for the model.
  async function ask() {
    for (let attempt = 1; ; attempt += 1) {
      const sent = performance.now();
      try {
        const signal = AbortSignal.timeout(Math.max(1, Math.ceil(secondsLeft() * 1000)));
        return await chat({ ...api, messages, tools: toolList, signal });
      } catch (error) {
        if (!error.canRetry) throw error;
        if (attempt < tries) await sleep(waitSeconds(error, attempt) * 1000);
        waited += performance.now() - sent;
        if (attempt === tries) throw error;
        run.retries += 1;
      }
    }
  }

  function count(usage) {
    if (!usage) {
      run.repliesWithoutUsage += 1;
      return;
    }
    run.tokens.input += usage.prompt_tokens ?? 0;
    run.tokens.cachedInput += usage.prompt_tokens_details?.cached_tokens ?? 0;
    run.tokens.output += usage.completion_tokens ?? 0; // Includes the thinking.
  }

  async function work() {
    while (run.steps < steps) {
      if (secondsLeft() <= 0) return 'time_limit';
      run.steps += 1;
      let reply;
      try {
        reply = await ask();
      } catch (error) {
        run.repliesWithoutUsage += 1;
        if (error.name === 'TimeoutError') return 'time_limit';
        if (!(error instanceof ApiError)) throw error;
        run.error = error.message;
        return 'api_error';
      }
      count(reply.usage);

      // The reply goes into the conversation exactly as it came, mistakes included.
      const calls = reply.calls.map((call, index) => ({ ...call, id: call.id || `call_${run.steps}_${index}` }));
      messages.push({
        role: 'assistant',
        content: reply.text || (calls.length ? null : ''),
        ...(calls.length > 0 && {
          tool_calls: calls.map((call) => ({ id: call.id, type: 'function', function: { name: call.name, arguments: call.arguments } })),
        }),
      });

      for (const call of calls) {
        if (secondsLeft() <= 0) return 'time_limit';
        const { result, failed } = await runTool(call, {
          ...place, seconds: Math.min(commandSeconds, secondsLeft()), keep: resultCharacters,
        });
        run.toolCalls += 1;
        run.toolErrors += Number(failed);
        messages.push({ role: 'tool', tool_call_id: call.id, content: result });
      }
      if (calls.length > 0) continue;

      if (reply.finish === 'length') {
        // The provider's limit for one reply, not a decision of the model.
        run.cutOffReplies += 1;
        messages.push({ role: 'user', content: 'Your reply was cut off because it was too long. Go on.' });
        continue;
      }
      run.finalMessage = reply.text.trim();
      return run.finalMessage ? 'finished' : 'empty_reply';
    }
    return 'step_limit';
  }

  run.ended = await work();
  const fullSeconds = (performance.now() - started) / 1000;
  return { ...run, seconds: round(fullSeconds - waited / 1000), fullSeconds: round(fullSeconds), messages };
}

const round = (seconds) => Math.round(seconds * 10) / 10;
