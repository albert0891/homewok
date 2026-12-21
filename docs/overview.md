# Homewok Overview

Last updated: 2026-12-21. Read this page first. It is the zoomed-out view: where the work is, what the parts of Homewok are, and where each milestone lands on them. The details live in the docs linked at the end. This page changes at each milestone sign-off, not with every card.

## Where we are

**Goal:** a personal iOS app for one household that keeps track of the kitchen and suggests tonight's dinner from it.

**Now:** milestone 3, Quick add (`HW-6`). Its cards are written out and in build order in the backlog (`HW-85`): the AI server first, then one Gemini call that reads a typed list, then a first dinner agent in the terminal, and then the quick add screen and the rest. Its last card is an exit card, which closes the milestone. Milestones 1, Login (`HW-4`), and 2, Kitchen by hand (`HW-5`), are signed off. Milestones 4 to 6 and the deploy step have their epics and draft cards.

How many cards are left changes every day, so it lives in Jira, not here. Each card names it at its start and end, together with the done-when line it serves and the box on the map it touches (`CLAUDE.md`, Working With the User, rule 9).

## The map

The map follows the C4 model (https://c4model.com), which draws a system the way a map app zooms in:

- **Level 1, context:** Homewok as one box, with the people who use it and the outside services it talks to.
- **Level 2, containers:** Homewok opened up into the parts that run on their own. A container here is not a Docker container.
- **Level 3, components:** the iOS app opened up into its folders. Supabase is not opened up, because its tables are listed in `docs/spec.md` (Data) and `docs/decisions.md` (Data Model). The AI server gets its own level 3 when milestone 3 builds it.
- **Level 4, the code,** is not drawn. At that level the files themselves are the map.

Solid boxes are in use. Dashed boxes arrive with the milestone they name.

### Level 1: who and what Homewok talks to

```mermaid
%%{init: {"htmlLabels": false, "flowchart": {"htmlLabels": false}} }%%
flowchart TB
    cook(["Household cook, on an iPhone"])
    homewok["Homewok<br/>keeps track of the kitchen<br/>and suggests tonight's dinner"]
    google["Google sign-in<br/>since M1"]
    gemini["Gemini API<br/>reads messy input,<br/>writes recipes<br/>from M3"]
    apple["Apple push service<br/>delivers the daily message<br/>from M5"]

    cook -->|"adds food, picks dinner"| homewok
    homewok -->|"signs in with"| google
    homewok -->|"sends text, photos, voice"| gemini
    homewok -->|"one message a day"| apple
    apple -.->|"notification"| cook

    classDef later stroke-dasharray: 6 4
    class gemini,apple later
```

### Level 2: the parts that run on their own

```mermaid
%%{init: {"htmlLabels": false, "flowchart": {"htmlLabels": false}} }%%
flowchart TB
    cook(["Household cook"])

    subgraph homewok["Homewok"]
        app["iOS app<br/>Expo, React Native, TypeScript<br/>since M1"]
        db[("Supabase<br/>sign-in since M1,<br/>the kitchen tables and<br/>apply_changes since M2")]
        ai["AI server<br/>Python, FastAPI<br/>M3 on the Mac,<br/>on AWS from Deploy"]
        jobs["Edge Function<br/>the daily message<br/>M5"]
    end

    google["Google sign-in<br/>since M1"]
    gemini["Gemini API<br/>M3"]
    push["Expo push and Apple's APNs<br/>deliver the daily message<br/>M5"]

    cook -->|"uses"| app
    app -->|"signs in with"| google
    app -->|"reads rows, saves each action<br/>with one apply_changes call"| db
    app -->|"quick add (M3), dinner ideas (M4),<br/>photos and voice (M6)"| ai
    ai -->|"prompt with a time limit<br/>and a token cap"| gemini
    db -->|"on a schedule"| jobs
    jobs --> push

    classDef later stroke-dasharray: 6 4
    class ai,jobs,gemini,push later
```

The arrows carry the main rules from `docs/decisions.md`:

- The app reads and writes the kitchen data in Supabase directly, and row-level security decides which rows each person sees. Every action is saved with one call to `apply_changes`.
- Every AI call goes through the AI server. It checks the sign-in, bounds the input, applies the rate limit, and calls Gemini with a time limit and a token cap, so the Gemini key never ships in the app.
- The AI server only suggests. The app saves what the person confirms through `apply_changes`, so the kitchen still works when the server is down.
- Account deletion, which App Review requires, is planned as a second Edge Function (`HW-58`, in milestone 5).

### Level 3: inside the iOS app

```mermaid
%%{init: {"htmlLabels": false, "flowchart": {"htmlLabels": false}} }%%
flowchart TB
    routes["app/<br/>routes: which<br/>screen is where"]

    subgraph features["features/"]
        settings["settings<br/>the Settings sheet"]
        auth["auth<br/>sign-in, the session"]
        sample["sample<br/>sample kitchen,<br/>development builds only"]
        kitchen["kitchen<br/>Kitchen list, edit sheet,<br/>Used up, staples"]
        shopping["shopping<br/>the list, Add to list,<br/>check off with Undo"]
        soon["to come:<br/>quick add, Recent chips M3<br/>Tonight and Recipes M4<br/>setup, reminder settings M5<br/>photos, voice, review M6"]
    end

    rules["rules/<br/>stock, amounts, dates,<br/>shopping list"]
    data["data/<br/>rows and their checks,<br/>units, storages,<br/>offline copy and queue"]
    ui["components/ and theme/<br/>the design system in code"]
    lib["lib/<br/>Supabase client,<br/>.env.local check"]
    db[("Supabase")]
    ai["AI server"]

    routes --> features
    routes -->|"the household<br/>under every screen"| data
    routes --> ui
    features --> ui
    settings -->|"Sign out"| auth
    settings -->|"Developer part"| sample
    sample -->|"counts the<br/>Kitchen's rows"| kitchen
    shopping -->|"amount row"| kitchen
    kitchen & shopping & sample -->|"what an action<br/>changes"| rules
    kitchen & shopping & sample --> data
    rules --> data
    data -->|"whose rows"| auth
    auth --> lib
    data --> lib
    lib --> db
    soon -.->|"quick add, ideas,<br/>photos and voice"| ai

    classDef later stroke-dasharray: 6 4
    class soon,ai later
```

- **`app/`** holds the routes: which screen sits where. Route files only do layout.
- **`features/`** has one folder per feature, with its screens, its state, and what only its own screens need, such as the edit sheet's draft (`CLAUDE.md`, Engineering Rules, rule 9).
- **`rules/`** holds the kitchen rules that more than one feature uses, with their tests: `stock.ts`, `amounts.ts`, `dates.ts`, and `shoppingList.ts` (`HW-80`). They are plain functions. One that changes the kitchen returns Changes and saves nothing itself, so it can be tested on its own. Rules use only `data/` and each other, never a feature or a screen.
- **Between features:** the Kitchen and the Shopping list are two views of the same food, so both use the same rules, and so will quick add (milestone 3) and Cooked it (milestone 4). No feature takes a rule from another feature's folder. What is still shared is on screen: Shopping's sheet shows the Kitchen's amount row, the sample kitchen counts the rows the Kitchen list shows, and Settings holds Sign out and the sample button.
- **`data/`** is the one way in and out: the rows and their `zod` checks, the units and storages as data, and the offline copy and queue that send each action to `apply_changes`. It asks `auth` who is signed in, so each account gets its own copy on the phone.
- **`components/`** and **`theme/`** are the design system in code: the shared parts, and the tokens from `design/tokens.json`.
- **`lib/`** holds the one Supabase client and the check of the values in `.env.local`.

## Milestones on the map

Summaries of the done-when lines. The full lines are in `docs/spec.md` under Done when.

| Milestone | Done when, in short | Epic | What it adds to the map |
| --------- | ------------------- | ---- | ----------------------- |
| 1 Login (signed off) | Sign in with Google, stay signed in after reopening the app, and sign out | `HW-4` | The iOS app, Supabase sign-in, and Google; `features/auth` and `features/settings` |
| 2 Kitchen by hand (signed off) | Add, edit, use, and delete foods without any AI; a second account sees none of it; checking off a shopping item moves it to the Kitchen with Undo; the amount and date rules have tests | `HW-5` | Supabase's kitchen tables and `apply_changes`; `data/`, `features/kitchen`, `features/shopping`, and `features/sample` |
| 3 Quick add (now) | A typed list becomes rows in about 3 seconds; unreadable input fails clearly and keeps the text; the server refuses a request without a valid sign-in; quick add is scored on a set of real typed lists; a first dinner agent suggests a dinner in the terminal | `HW-6` | The AI server on the Mac, and Gemini; quick add in the app; the dinner agent, on the server only |
| 4 Tonight | An idea uses a use-soon food when there is one and never a food to avoid, checked by code; Cooked it updates the Kitchen | `HW-7` | Tonight and Recipes in the app, with the dinner agent behind them; the `recipes` and `events` tables |
| – Deploy | Quick add works away from home Wi-Fi; a push that fails the checks deploys nothing; the Gemini key exists only on AWS | `HW-8` | The AI server moves from the Mac to AWS |
| 5 Setup and notification | One message arrives at the chosen time, and none after Cooked it or Not cooking tonight | `HW-9` | The Edge Function and Apple push; setup in the app; the `settings` table |
| 6 Photos and voice | A typical receipt needs only a few fixes; a table photo finds most of what can be seen; nothing is saved before the review screen | `HW-10` | Photos and voice in the app, read by Gemini through the AI server |

## Words the cards use

### In the kitchen

- **Household:** the people who share one kitchen. Every row belongs to one. For now a household is one person.
- **Food:** a row in `ingredients`, such as "Ground pork", made the first time it is added. It remembers its usual purchase.
- **Purchase (batch):** one buy of a food, a row in `batches`: what is left, its unit, storage, optional spot, and date. Ground pork bought twice is two purchases in one Kitchen row.
- **Storage:** Fridge, Freezer, or Pantry. It groups the Kitchen and sets the estimated date.
- **Spot:** an optional label for where in a storage a purchase sits, such as "Drawer 2". It is display text only.
- **Staple:** a food kept track of by level, Have, Low, or Out, instead of by amount, such as soy sauce. A new household starts with ten.
- **Kinds of food:** weighed, liquid, counted, and staple. A counted food is a plain number, such as 12 eggs, unless it already has its own word, such as "2 blocks" of tofu. A screen's design and a story's checks cover each kind the screen handles, new and known. Code knows three amount kinds (weight, volume, and count) plus a staple's level.
- **Known unit:** lb, oz, fl oz, cup, gal, or count. Each is one line of data in `src/data/units.ts`, and the database refuses any other.
- **Use soon:** a food whose date is close. The Kitchen marks it with a pill such as "Tomorrow", or with "Past date, check first". Code decides it (`src/rules/dates.ts`), never the AI.
- **Used up and Used some:** how food is used by hand, with no amount asked. Used up removes the row's purchases and, once none of the food is left anywhere, offers to add it to the shopping list. Used some halves what is left and marks it with "~".
- **Check off:** a tap on a shopping item's round check. The item leaves the list, and the food goes into the Kitchen with the item's amount, or its usual purchase when the item has none, and an estimated date. A staple goes back to Have instead.
- **Toast and Undo:** the line above the tab bar that says what an action did, such as "Eggs moved to Kitchen", with Undo for about 5 seconds. Undo saves the exact reverse of the action's Changes.

### In the code

- **Changes:** what one action does: the rows to save and the ids to remove.
- **`apply_changes`:** the database function that saves one action's Changes, all or nothing. Every save goes through it.
- **Offline copy and queue:** the household's rows kept on the phone, and the actions waiting to be sent, in order, once the phone is online. Built in milestone 2, but offline is not a goal of v1: without a connection the app is for looking.
- **Row-level security:** rules inside the database that let each person read and write only their own household's rows.
- **Address (endpoint):** one thing the AI server can be asked for, such as reading a typed list. `/health` only says that the server is running.
- **Access token:** the signed text Supabase gives the app at sign-in. The AI server checks it before any AI call.
- **LLM call:** one question to Gemini and its answer. Quick add makes one for each list.
- **Agent:** an LLM that decides its own next step. The dinner agent looks things up, one after another, until it can suggest a dinner (The Dinner Agent, in `docs/decisions.md`).
- **Tool:** a Python function an agent may ask for, such as the foods to use soon. Code runs it and sends back what it found. The dinner agent's tools only read.
- **Eval set:** typed lists, each with the rows it should become. Quick add is scored on it after a change to the prompt or the model.

### In the work

- **Milestone:** one of the six steps of v1, plus the deploy step. Each ends with something usable on the Simulator or the phone.
- **Done-when line:** a milestone's finish line, one sentence in `docs/spec.md`.
- **Epic:** the Jira item that holds one milestone's cards. A milestone is done when everything in its epic is Done and CI passes on the last merged commit.
- **Card:** one piece of work in Jira: a story (something you can see and try), a task (technical work), or a bug. One card is one branch and one pull request.
- **Acceptance checks:** a story's Given / When / Then steps, which you try on the Simulator or the phone before moving the card to Done.
- **Design task:** a card that draws a whole screen, for every kind of food it handles, before the cards that build it are cut.
- **Backlog and board:** drafts wait in the backlog. Dragging a card onto the board approves it.
- **Exit card:** the last card in each milestone's epic. Claude reviews the milestone in a docs-only pull request, and you walk through the done-when line once. Moving it to Done signs the milestone off.
- **Read closely:** the label `read-closely`, on the cards whose code is worth reading with more care. Each ends with questions to check yourself with.
- **Later:** the epic (`HW-83`) for cards that belong to no milestone yet. Each exit card sorts through it.

## Where the details are

| To find | Look in |
| ------- | ------- |
| What v1 includes, the screens, and each milestone's done-when line | `docs/spec.md` |
| Why each rule is the way it is, and what is still open | `docs/decisions.md` |
| How the app looks | `design/` and the Homewok design system: https://claude.ai/artifact/WCfXhKPjTHYSUJrDqFKe7k |
| How to set up, build, and run the app | `docs/setup.md` |
| What was done and verified, by date | `docs/dev-log.md` |
| The cards, their checks, and their status | Jira space `HW`: https://albert0891.atlassian.net/browse/HW |
| How Claude works on this project | `CLAUDE.md` |
