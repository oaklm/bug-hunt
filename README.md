# Bug hunt

Which low-cost AI model fixes real bugs, how fast and for how much?

This is a small test that you can repeat. A model gets a small project and a bug report, the way a customer or a colleague would write it. It can read files, change them and run commands. When it is done, tests that it never saw decide if the bug is gone.

There are 12 tasks, six in JavaScript and six in Python. Each project has one bug that we wrote for this test. What we planned before the first run is in [PLAN.md](PLAN.md).

We are OakLM (https://oaklm.com), and we sell access to models like the ones you can test here. So please do not take our word for it. Read the code, repeat the test with any provider, and tell us what is wrong with it.

## Results

One round on 31 December 2026 and 1 January 2027: every model got each bug once, except `gemini-4-neon`.

| Model | Fixed | 95% interval | Median seconds | Cost of a fix | Said fixed, but was not |
| --- | --- | --- | --- | --- | --- |
| deepseek-v4.1-flash-1214 | 12 of 12 | 76% to 100% | 21 | $0.000639 | 0 |
| mistral-5-flash | 12 of 12 | 76% to 100% | 29 | $0.00140 | 0 |
| kimi-k3.2-flash | 12 of 12 | 76% to 100% | 37 | $0.00952 | 0 |
| qwen4-max | 12 of 12 | 76% to 100% | 48 | $0.00985 | 0 |
| kimi-k3.1-pro | 12 of 12 | 76% to 100% | 64 | $0.0170 | 0 |
| gpt-6.2-sol (not sold by us) | 12 of 12 | 76% to 100% | 24 | $0.0262 | 0 |
| minimax-m4 | 12 of 12 | 76% to 100% | 101 | $0.0338 | 0 |
| claude-sonnet-5.6 (not sold by us) | 12 of 12 | 76% to 100% | 25 | $0.0491 | 0 |
| deepseek-v4-pro-0813 | 11 of 12 | 65% to 99% | 57 | $0.0121 | 1 |
| glm-5.3 | 11 of 12 | 65% to 99% | 46 | ≥ $0.0133 | 0 |
| glm-5.4 | 11 of 12 | 65% to 99% | 84 | $0.0338 | 1 |
| grok-4.7 | 7 of 12 | 32% to 81% | 43 | $0.0200 | 3 |
| gemini-4-neon | 7 of 7, 5 without a result | 65% to 100% | 90 | $0.149 | 0 |

Eight of the thirteen fixed everything, so this test was too easy to tell the strong ones apart. It says more about price and time than about skill: between those eight, the cost of a fix differs by up to 76 times. The interval only says how far chance could move a share if the tasks were a random draw, and they are not, because we picked them.

`gemini-4-neon` stands last because it did not get every bug here, and not because of a bad result: it fixed all seven that it got. Google's own filter refused the report of task 04, and we left out four others because of their cost, see the end of [PLAN.md](PLAN.md). On 1 January 2027 we gave it these five in Google's own coding app, Antigravity, with the same projects and reports. The hidden tests passed on all five fixes, which are in [`extra/`](extra/gemini-4-neon-antigravity). That is another agent at a high thinking level, so it does not count in the table.

The cost of a fix includes the runs that fixed nothing. The models we sell count at our own prices, and the two others at the list prices of OpenAI and Anthropic. Seconds leave out the waiting for a busy provider.

Every run is in [`results/`](results), with its conversation, diff, tokens and seconds. The same results as a page: https://oaklm.com/bug-hunt

### Explained the bug, and still failed it

In task 10 a daily reminder comes an hour off on single Sundays, because the code turns local time into UTC with the offset of a moment some hours away. `deepseek-v4-pro-0813` and `glm-5.4` both explained this correctly, both repaired the days in the report, and both said that it was fixed.

But in autumn one hour exists twice, and the README of that project says that the first one counts. Both fixes take the second one: `daily 02:00` in CET on 26 October 2025 comes at 01:00 UTC and not at 00:00 UTC. Only one hidden test noticed it, the one that walks through every half hour around each change of the clocks. Both diffs are in `results/oaklm.jsonl`, and the test is in `tasks/10-daily-reminders/hidden`. `glm-5.3` ran into the limit of eight minutes on the same task.

So read the rules of a project again before you believe a good explanation, also when it comes from a strong model.

## Repeat it

You need Docker and a key for an API that is compatible with OpenAI Chat Completions, with streaming and tools.

```sh
export BUGHUNT_API_KEY=your-key
mkdir -p results
docker build -t bughunt . && docker run --rm --init --memory 4g --pids-limit 1000 \
  -e BUGHUNT_API_KEY -v "$PWD/results:/results" bughunt run.mjs \
  --base-url https://api.example.com/v1 --models model-one,model-two \
  --repeats 3 --out /results/results.jsonl
```

Every finished run adds one line to the results file. If you stop the runner, start the same command again and it goes on from there. If the `results` folder stays empty, Docker cannot see it. It often shares only your home folder, so put the repository there. Then print the tables:

```sh
docker run --rm -v "$PWD/results:/results" bughunt summary.mjs /results/results.jsonl
```

`--tasks 01,05` picks tasks, `--parallel 4` sets how many runs go on at the same time, and `--transcripts /results/transcripts` keeps every conversation. `docker run --rm bughunt` shows all settings.

**Please use the container.** The model runs commands of its own choice. In the container each run has a user of its own, who can read neither your key, nor the hidden tests, nor the other runs. Without it, plain Node can only give the commands a clean environment and a temporary folder. They could then still read and change your files, find the hidden tests, or get your key from the running program. Even in the container, commands can use the network. To stop them from looking things up, add `--dns 127.0.0.1 --add-host api.example.com:its-address` to the command, so the container only finds your API.

Without a container you need Node 24, Python 3, `diff` and `patch`, and you run `node run.mjs` with the same settings.

### Costs

`prices.json` holds US dollars for one million tokens: new input, cached input and output. It comes with our own prices. If you use another provider, replace it or name your own file with `--prices`. You can also change prices later, because `summary.mjs --prices your-prices.json` works out the cost again.

## How a run works

- Each run starts with a fresh copy of the project. The model gets the same short instructions, the same report and the same five tools: list files, read a file, replace text, write a file, run a command.
- A run ends when the model replies without a tool call, after 30 replies or after 8 minutes. One reply can hold several tool calls, so a model that asks for many files at once gets more done with its 30 replies. The minutes include the commands it runs, and one command may take 30 seconds. Of a tool result longer than 12,000 characters, the middle is left out, and a note says so.
- We send only the model, the messages, the tools and the two streaming settings. There is no temperature and no thinking level, so each model works the way its provider set it up.
- We repair nothing. An unknown tool or broken arguments come back as an error, and the model can try again.
- A request is only repeated after an error 429 or 5xx. That waiting time does not count as time of the model, but `fullSeconds` in the results includes it.
- When a reply hits the length limit of the provider, the model is told so and can go on.

## How scoring works

A bug counts as **solved** when all visible and all hidden tests pass. The visible tests are put back to their original state first, so changing them does not help. The hidden tests look for the bug, and also for things that worked before and have to keep working. They only test what the README of the project says or what the project already did.

When a model ends its work without saying `NOT FIXED`, but the tests fail, the table counts it under **Said fixed, but was not**.

When the API fails, the run has **no result**. It counts neither for nor against the model, and the next start repeats it. The table shows how many of those are left. Look at them: a provider that refuses a conversation halfway shows up there.

The tokens come from the API. If it does not report them for a reply, the cost is marked with `≥`.

The 95% interval says how far chance alone can move a share. With 12 tasks it is wide.

## Are the tasks sound?

```sh
docker run --rm --init bughunt check.mjs
```

This proves for every task that the visible tests pass on the original, that the hidden tests fail on it, and that both pass after our fix. It runs each hidden suite five times before and five times after the fix, because a test that changes its mind is worthless. `variants/` has other correct fixes, which have to pass too, and tempting wrong ones, which have to fail.

`docker run --rm --init bughunt --test "tests/*.test.mjs"` tests the runner against a fake model server, without a key.

## What this test does not show

- **Large projects.** Each one here has fewer than ten source files. Finding the right place among thousands is a different skill.
- **Other languages and other work.** There is only JavaScript and Python, and only bugs. Nothing here is about new features, design or long conversations.
- **Your coding tool.** We use one very simple agent. A model can do better or worse with another one.
- **Small differences.** There are 12 tasks and few repeats. When two intervals overlap, treat the models as equal.
- **The best a model can do.** We keep its default settings and do not send its thinking back to it. Some models are made to get it back, and a few providers insist on it.
- **The model alone.** Speed, limits and errors belong to the provider as well, and they change from day to day.
- **What a model learned by heart.** The tasks are public now. A model trained after that may have seen them together with the fixes.
- **A neutral view.** We sell some of these models, and we wrote the tasks. The levels easy, medium and hard are only our guess.

## What is where

| | |
| --- | --- |
| `tasks/<name>/project` | what the model gets |
| `tasks/<name>/report.md` | the bug report |
| `tasks/<name>/hidden` | the tests it never sees |
| `tasks/<name>/solution.patch` | our fix |
| `tasks/<name>/meta.json` | title, language, level, kind and what is wrong |
| `variants/<name>` | other fixes, right and wrong |
| `run.mjs`, `lib/` | the runner, start with `lib/agent.mjs` |
| `check.mjs` | the proof that the tasks are sound |
| `summary.mjs` | the tables |

Hidden tests import the project as `../src/…` or by its package name, so they only work after the runner has copied them into a project.

If a correct fix of yours fails a hidden test, that is a bug in our test. Please open an issue with the patch.

MIT licence, see [LICENSE](LICENSE).
