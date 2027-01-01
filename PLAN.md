# The plan, written before the first run

31 December 2026. We wrote this down first, so nobody has to believe that we chose the rules after we saw the results. Changes after this date stand at the end with their reason.

**The question.** Which low-cost models fix real bugs in a small project on their own, how long does it take, and what does it cost? We also want to know how far they are from two strong and expensive models.

**Who asks.** OakLM sells eleven of the models in this test. That is a conflict of interest, and the reason for this page.

**The tasks.** The twelve projects in `tasks/`, as they are in the commit that adds this file. We wrote them ourselves, each with one planted bug. No task is added, changed or left out because of a result. If a task turns out to be broken, we say so, fix it and run it again for every model.

**The models.** All eleven that OakLM sells today, through its public API, as a customer gets them. Two that OakLM does not sell, as a yardstick: Claude Sonnet 5.6 and GPT-6.2 Sol, bought through a marketplace from Anthropic and OpenAI themselves.

**The runs.** Every model gets every task three times, so 36 runs for each model. The same prompt, the same report, the same five tools and the same limits for all: 30 replies and 8 minutes. The models take turns in going first. Every model keeps its own default for thinking.

**What counts as solved.** All hidden tests and all visible tests pass when the model stops or reaches a limit. Nothing else counts, also not a good explanation.

**Errors.** A request that ends in 429 or 5xx is sent again and counted. If a model cannot be reached at all, we run that task again later and say so. A run that reaches a limit is a failure.

**What we publish.** Every run with its diff, tokens, seconds, cost and the reason why it ended, also the bad ones. The table shows a range for each share, because 36 runs on 12 tasks cannot tell close models apart. We name no winner.

**Prices.** Our own prices for the models we sell, and the maker's list price for the other two, on the day of the run. We paid the marketplace less than that for them. The extra charge that both makers take for writing to the cache is left out, so their real cost is a little higher than our figure.

**No looking things up.** In our runs the container can only find the address of the API, so no command can search the web or load a package. We also keep every conversation and look through the commands.

## Changes since the first run

- **31 December 2026, one round and not three.** The runs with the larger models cost more than we want to spend, so every model gets each task once: 12 runs for each model. We decided that when 66 of the 468 planned runs were done. Two of them had not solved their bug, both by Grok 4.7, and one by Gemini 4 Neon had no result. The ranges in the table get wider because of this.
- **31 December 2026, a pause.** We set a limit for one day, and it stopped the round with 19 of the 156 runs missing. They follow as soon as the next day's limit allows, and nothing is published as a result before that.
- **31 December 2026, a lost start.** The first start of DeepSeek V4.1 Flash 1214 wrote its results into a folder that was not saved. Four tasks were done and solved. We started all tasks of that model again and count only those.
- **1 January 2027, the rest of the round.** The 12 missing runs of seven models followed. Every model has its 12 runs now, except one.
- **1 January 2027, Gemini 4 Neon has seven results and not twelve.** Google's own filter refused the report of task 04 (a download link that can reach other people's files) each time we sent it, at the first or second reply. By the rule above an error of the API is no result, so it counts neither for nor against the model. Somebody with that bug would have got no help from it. Tasks 05, 10, 11 and 12 have no finished run, because our limit for a day stopped the first one and we then left all four out: a run of this model costs at least four times as much as one of any other model that we sell. We know that this hides how it would have done there.
- **1 January 2027, the five missing bugs of Gemini 4 Neon in another app.** We ran them once in Google's own coding app, Antigravity, with its high thinking level, the same projects, the same reports and the same limit of 30 steps in the instructions. All five fixes passed the hidden tests. Another agent makes this another test, so it stays out of the table. We judged them with the scoring code of this repository and published the fixes in `extra/`. There are no token counts and no cost for them.
