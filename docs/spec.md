# Homewok v1 Spec

Last updated: 2026-12-28. Status: approved by the user on 2026-11-10. The changes listed at the end were approved on the days shown.

This is the scope of the first version: what we build, in what order, and how we know each step is done. The reasons and the detailed rules live in `docs/decisions.md`. The visual rules live in the Homewok design system: https://claude.ai/artifact/WCfXhKPjTHYSUJrDqFKe7k

## Goal

A personal iOS app for one household that keeps track of the kitchen and suggests tonight's dinner from it.

v1 is done when the six milestones and the deploy step below are signed off. Using it at home afterwards shows what to fix next; it is not a gate for finishing.

## In v1

- Sign in with Google.
- Kitchen: foods grouped by storage, batches, use-soon pills, staples, a sheet for each food with an optional spot, and Used up and Used some with Undo.
- Adding food: a typed list, foods bought before, one food by hand, photos of a receipt or of the groceries on a table, and voice.
- Shopping list: one tap moves a food to the Kitchen, and Add to list works the other way.
- Tonight: 3 ideas from current stock, Not tonight, Cook with, Cooked it with leftovers, a planned dinner, and a rough cost per serving.
- Recipes: its own tab with the recipes you saved or cooked.
- Setup: how many people, foods to avoid, and cuisines, then the reminder time after the first recipe.
- One daily notification.

## Not in v1

- Android, Sign in with Apple, a web app, and any Chinese UI.
- Online order screenshots, package label scans, and barcodes.
- Outside recipes, nutrition, memories, badges, and the monthly recap.
- Family sharing. Every row still carries a `household_id` from the start.
- Self-hosted models and a demo mode.

## Screens

| Screen | What it does |
| ------ | ------------ |
| Login | The wok doodle on a drawn shelf line, the name, the tagline "All wok, no work.", and Continue with Google |
| Setup | Three one-tap questions, skippable |
| Tonight | Today's idea, Cook this, Not tonight, Cook with, and a planned dinner |
| Recipe | Ingredients marked have or missing, steps, cost per serving, and Cooked it |
| Recipes | Its own tab: the recipes you saved or cooked, with an empty state until the first one |
| Kitchen | Inset grouped list by Fridge, Freezer, Pantry, and Staples, with the add button |
| Add sheet | Opened with the + on the Kitchen, two pages: "What did you buy?", with the text for a list, foods bought before, and one food by hand, then "Does this look right?", with the rows to confirm. Later voice and a photo of a receipt or of the groceries |
| Food sheet | Opened from a row of the Kitchen, all on the phone: Used some and Used up at the top, then the amount, storage with an optional spot, date, and optional price as rows, and Delete at the end. A staple shows Have, Low, and Out |
| Shopping list | Items with one-tap checks, and Add to list |
| Settings | A sheet opened with the gear on every tab: people, foods to avoid, cuisines, reminder time and days, and sign out |

Tabs: Tonight, Kitchen, Shopping, and Recipes. Recipes gets its tab from the start so the layout never changes. It fills up as recipes are saved or cooked, and outside recipes join it later.

## Milestones

Each milestone ends with something usable on the iOS Simulator or the user's phone. Hours are rough guesses at 15 hours a week, including learning time.

| # | Milestone | Main work | Rough time |
| - | --------- | --------- | ---------- |
| 1 | Login | Expo project, Supabase project, Google sign-in, stay signed in, sign out, empty tabs | 1 to 2 weeks |
| 2 | Kitchen by hand | Tables and row-level security, Kitchen list, edit sheet with an optional spot, Used up and Used some, staples, shopping list, sample data button, CI | 2 to 3 weeks |
| 3 | Quick add | The AI server in Python and FastAPI, run on the Mac, where Gemini turns a typed list into rows, scored on a set of real typed lists. A first dinner agent on that server, tried in the terminal with a made-up kitchen. A use-by date that fits each new food, foods bought before, rate limits, the sheets drawn and built again, and two small extras by hand: typing an exact amount, and a bought item back in its last spot | 2 to 3 weeks |
| 4 | Tonight | The dinner agent from milestone 3 gets its screen and the real kitchen: ideas from stock, recipe page, Cooked it with leftovers, Not tonight, Cook with, planned dinner, cost per serving | 3 weeks |
| – | Deploy | The AI server as a Docker image on AWS, CI/CD that deploys it when the checks pass, and quick add timed again from the phone | 2 to 3 weeks |
| 5 | Setup and notification | Setup flow, settings, the daily notification and its back-off rules | 1 to 2 weeks |
| 6 | Photos and voice | Photos of a receipt or of the groceries on a table to rows, with one review screen, aliases, voice through Gemini audio | 3 weeks |

On 2026-11-16 milestone 3 grew by a week because it sets up the Python server and includes learning FastAPI, and milestone 6 grew by a week for the table photos. The deploy step has no number, so milestones 5 and 6 keep theirs. It comes before milestone 5 because the daily notification needs a server that is always on.

### Done when

Each line is a summary. Before a milestone's code starts, Claude turns its line into Jira stories, each with acceptance checks: short Given / When / Then steps that the user can try on the Simulator or the phone. The user edits and approves them, and only the user moves work to Done, after trying it. The rules are in `docs/decisions.md` under Milestone Sign-off. Milestone 1 was finished before this way of signing off existed.

1. **Login:** you can sign in with Google on the Simulator, close and reopen the app and still be signed in, and sign out. Lint, type check, and tests pass.
2. **Kitchen by hand:** you can add, edit, use, and delete foods without any AI, a second account cannot see them, checking a shopping item moves it to the Kitchen with Undo, and the amount and date rules have tests.
3. **Quick add:** "ground pork 1 lb, 10 eggs" becomes two rows in about 3 seconds with the AI server on the Mac, unreadable input fails with a clear message, and the text is kept when it fails. The server refuses a request without a valid sign-in, and its tests pass. Quick add is scored on a set of 30 to 50 real typed lists, and the scores are in `docs/dev-log.md`. A first dinner agent, run in the terminal, suggests a dinner from a made-up kitchen, and code keeps the foods to avoid out of it.
4. **Tonight:** an idea uses at least one use-soon food when there is one, never includes a food to avoid (checked by code, with tests), and Cooked it updates the Kitchen.

- **Deploy:** quick add works on the phone away from the home Wi-Fi, a push that fails the checks deploys nothing, the Gemini key exists only on AWS, and quick add is timed again from the phone, including the first call after the server has been idle.

5. **Setup and notification:** one message arrives at the chosen time with the content in the agreed order, and none arrives after Cooked it or Not cooking tonight. This step needs the Apple Developer Program.
6. **Photos and voice:** a typical receipt needs only a few fixes, a photo of a table of groceries finds most of what can be seen, nothing is saved before the review screen, and model choices are compared on 10 real receipts and 10 real table photos first, with the user's go-ahead for the API calls.

## Every milestone (Definition of Done)

What every milestone needs on top of its own acceptance checks:

- Everything in the milestone's Jira epic is Done, moved there by the user after trying it.
- CI passes on the last merged commit (from milestone 2 on).
- Each card is tried on one Simulator. Other iPhone sizes, dark mode, and text sizes are not checked one by one (2026-12-18, `docs/decisions.md`, Device checks).
- The milestone's exit card is Done: Claude's review in a docs-only pull request, and the user's walk-through of the done-when line (`docs/decisions.md`, Done).
- Run lint, type check, and tests for pure logic, and the AI server's lint, format check, and tests.
- Update `docs/dev-log.md`, and say in each pull request what changed, how to try it, and what was not verified.
- Explain the new code in a walkthrough.

## Data (v1)

Tables: `households`, `household_members`, `ingredients`, `batches`, `events`, `recipes`, `shopping_items`, and `settings`. Fields and rules are in `docs/decisions.md` under Data Model. Row-level security limits every table to the signed-in user's household.

## Design files

`design/` holds the design system's sources: `tokens.json`, the brand book `README.md`, one guideline file per component, the doodles, and the app icon. The app's theme file is built from `design/tokens.json`. After a change in `design/`, the design system artifact is republished so its previews match.

## App icon

The first plan had no step for the app icon. It was designed and built on 2026-11-11, between milestones 1 and 2: a roof over a wok, kept in `design/icon/`. The reasons are in `docs/decisions.md`.

## Doodles (v1)

The five doodles in `design/doodles/` cover the login shelf and the empty state of all four tabs. v1 needs about six more in the same style, drawn by Claude as SVG when each screen is built: the three setup questions, an error state, a finished dish for Cooked it, and the receipt review. A screen with an empty state gets its doodle in the same step, so no screen is left without one.

## Open questions

- When to join the Apple Developer Program: at milestone 5 at the latest.
- Which AWS service runs the AI server: chosen at the deploy step.

Decided since the spec was approved:

- Offline (2026-11-12): TanStack Query keeps a copy of the lists on the phone and queues edits. The reasons are in `docs/decisions.md`.
- Offline is not in v1's milestones (2026-12-18, `HW-77`): without a connection the app is for looking at the last copy. The copy and the queue that already exist stay, but nothing more is built or checked for offline in v1. `HW-20` (offline use) and `HW-26` (the 30-second offline start) wait in the Later epic (`HW-83`), and so do two of the four extras taken out of milestone 2 to finish it sooner: search and place filters (`HW-61`), and a name that breaks at XXXL text (`HW-62`). The other two are in milestone 3 (below).
- AI server (2026-11-16): every AI call goes through a Python FastAPI server instead of Edge Functions, and the app keeps reading and writing Supabase directly. It runs on the Mac until the new deploy step moves it to AWS. Gemini stays.
- Sign-off (2026-11-16): acceptance checks are agreed before the code and kept in Jira, only the user moves work to Done, and CI runs the checks on every pull request.
- Pull requests (2026-11-16): Claude commits on a branch and opens a pull request, and the user reviews and merges it.
- Spot (2026-11-16): an optional label for where in a storage a purchase sits, such as "Drawer 2".
- Table photos (2026-11-16): a photo of the groceries on a table joins receipts in milestone 6, now called Photos and voice.
- Using food (2026-11-21, reworded 2026-11-24): by hand, a food is marked Used up or Used some in two taps, its row and then the button, and no amount is asked. Used up asks whether to add the food to the shopping list. Exact amounts come off with Cooked it, from the recipe.
- Milestone 3 (2026-12-20): five backlog cards joined it. Quick add is scored on a set of real typed lists (`HW-82`), which adds a sentence to the done-when line. The other four are small: where the kitchen rules live (`HW-80`), a fuller migration test (`HW-57`), typing an exact amount (`HW-63`), and the last spot on a check-off (`HW-76`).
- Milestone 3, written out (2026-12-20, `HW-85`): the first version of the dinner agent moved here from milestone 4 (`HW-88`), because the user wants to get familiar with agents early, and it adds a sentence to the done-when line. Two cards were split off to keep each one small: the sign-in check and the daily limit (`HW-86`, from `HW-32`), and reading a typed list on the server (`HW-87`, from `HW-29`). Two more hold work that `docs/decisions.md` asked for and no card had: the whole Add sheet's design (`HW-89`), and a use-by date that fits each new food (`HW-90`).
- Gemini's free tier first (2026-12-21, `HW-33`): milestone 3 starts without a payment method, and moves to prepaid credits when the free tier's limits get in the way.
- Gemini's paid tier (2026-12-22, `HW-91`): the user moved `homewok-ai` to prepaid credits with auto-reload off and approved the spending limits, which are in `docs/decisions.md` (AI spending limits).
- The sheets (2026-12-28, `HW-89`): every sheet was drawn again, because the user found them ugly and hard to use, and none drops a change without asking any more. Milestone 3 builds them (`HW-92`, `HW-93`) before the Add sheet. The reasons, and the earlier choices this changes, are in `docs/decisions.md` (Sheets).
