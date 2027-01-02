# Setup

One-time setup for running Homewok on the iOS Simulator: Xcode, a Supabase project, Google sign-in, and the `.env.local` file. Do the parts in order. It takes about 30 minutes. Parts 6 and 7 are the AI server. It runs without the app, and needs only the Supabase project from part 2.

Nothing here is pasted into a chat or committed to git. The four values in `.env.local` are public identifiers that ship inside the app. The database password, the Supabase secret key, and the Google client secret stay in a password manager or in the dashboards. The Gemini key (part 6) is a secret too, and sits only in `server/.env.local`.

## 1. Xcode

1. Install Xcode from the App Store.
2. Open Xcode once, agree to the license, and install the **iOS** platform when it asks. That download includes the iOS Simulator.
3. Point the command line tools at Xcode:

   ```bash
   sudo xcode-select -s /Applications/Xcode.app/Contents/Developer
   ```

CocoaPods, the tool that downloads iOS native libraries, is installed with `brew install cocoapods`.

## 2. Supabase project

1. Sign in at https://supabase.com and create a project named `homewok` on the Free plan, in a region near home. Let it generate the database password and save that in a password manager.
2. Open **Connect** at the top of the project page (or **Project Settings > API Keys**). Copy two values into `.env.local`:
   - Project URL, which looks like `https://abcdefgh.supabase.co`, into `EXPO_PUBLIC_SUPABASE_URL`.
   - The **publishable** key, which starts with `sb_publishable_`, into `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.

Never copy the **secret** key (`sb_secret_`). The app refuses to start if it finds one.

A free project pauses after about a week without use. Restore it from the dashboard.

## 3. Google Cloud

1. Open https://console.cloud.google.com and create a project named `Homewok`.
2. Open **Google Auth Platform** and choose **Get started**. App name `Homewok`, your own email for support and contact, audience **External**.
3. **Audience > Test users:** add your own Google account. While the app is in Testing, only the accounts on this list can sign in. Add family members here later.
4. **Data Access > Add or remove scopes:** tick `openid`, `.../auth/userinfo.email`, and `.../auth/userinfo.profile`, then save.
5. **Clients > Create client**, type **Web application**, name `Homewok web`. Leave the origins and redirect URIs empty. Create it, then:
   - Copy the **Client ID** into `.env.local` as `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`.
   - Keep the page open. The **Client secret** is only shown now, and step 4 needs it.
6. **Clients > Create client**, type **iOS**, name `Homewok iOS`, bundle ID `com.albert.homewok`. Copy its **Client ID** into `.env.local` as `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID`.

Both client IDs end with `.apps.googleusercontent.com`.

## 4. Google provider in Supabase

In the Supabase dashboard, open **Authentication > Sign In / Providers > Google**.

1. Turn on **Enable Sign in with Google**.
2. **Client IDs:** the web client ID, a comma, then the iOS client ID, with no spaces. The web one must come first.
3. **Client Secret:** paste the web client's secret straight from the Google page.
4. Turn on **Skip nonce checks**. The free Google sign-in library cannot pass a nonce on iOS, so Supabase would reject every sign-in without this. See `docs/decisions.md`.
5. Save.

## 5. Build and run

```bash
npm install
```

```bash
npm run ios
```

The first build takes ten minutes or more. It compiles a development build, installs it on the Simulator, and starts the dev server. After that, `npm start` is enough for changes to TypeScript files.

Rebuild after anything native changes: a new native library, `app.config.ts`, the app icon in `design/icon/`, or `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID`.

```bash
npx expo prebuild --platform ios --clean
```

```bash
npm run ios
```

## 6. Gemini key

The AI server uses this key to call Gemini. The app itself never needs it. The key is a secret, unlike the values in the main `.env.local`, so it has a file of its own.

1. Open https://aistudio.google.com/projects, sign in, and create a project named `homewok-ai`. The older `Homewok` project is only for Google sign-in.
2. Open https://aistudio.google.com/api-keys, choose **Create API key**, and pick `homewok-ai`.
3. Open https://aistudio.google.com/billing, choose **Set up billing** for `homewok-ai`, and buy the smallest amount of prepaid credits. Leave **Auto-reload** off, so the balance is the limit. Google stops every call while the balance is $0, even when Developer Program credits are left; those credits are used first.
4. Paste the key into `server/.env.local`, right after `GEMINI_API_KEY=`, and save. Git ignores this file. If it does not exist, copy `server/.env.example` first.

Never give the key a name that starts with `EXPO_PUBLIC_`, because Expo builds those values into the app, where anyone can read them. If the key ever ends up in a chat, a screenshot, or a commit, delete it on the API keys page and create a new one.

## 7. The AI server

The server in `server/` is Python. `uv` installs its packages and runs it, as `npm` does for the app. Install `uv` once:

```bash
brew install uv
```

Install the server's packages, now and whenever `server/uv.lock` changes. They go into `server/.venv`, which git ignores, and `uv` downloads Python 3.14 if the Mac does not have it.

```bash
uv sync --directory server
```

Fill in the server's settings in `server/.env.local`. When one it needs is missing, the server stops at the start and names it. `server/.env.example` has them all:

| Setting | Value |
| ------- | ----- |
| `GEMINI_API_KEY` | From part 6. |
| `SUPABASE_URL` | The same address as `EXPO_PUBLIC_SUPABASE_URL` in the main `.env.local`. Not a secret. |
| `AI_CALLS_PER_DAY` | How many AI calls the server allows in one day. 200 when it is left out. |
| `GEMINI_MODEL` | Which Gemini model reads a list and suggests a dinner. `gemini-3.5-flash-lite` when it is left out. |

Start the server from the project folder:

```bash
uv run --directory server uvicorn app.main:app --reload
```

- http://localhost:8000/health shows `{"status":"ok"}`.
- http://localhost:8000/docs is FastAPI's own page, which lists every address and lets you try it: open one, then **Try it out** and **Execute**. `/me` answers 401 with `not_signed_in`, because the page sends no sign-in.

`--reload` restarts the server when its code changes. After a change in `.env.local`, stop it and start it again. Stop it with Control-C. Only this Mac can reach it, the Simulator included.

The app calls this server when a typed list is read: tap + in the Kitchen, type "ground pork 1 lb, 10 eggs", and tap Next. It looks for it at `http://localhost:8000`, so the Simulator needs no setting. Anywhere else, set `EXPO_PUBLIC_AI_SERVER_URL` in the main `.env.local`, with no path and no slash at the end, and restart `npm start`. A real phone needs it, because there `localhost` is the phone itself: use the Mac's own address in the home network, such as `http://192.168.1.20:8000`, and start the server with `--host 0.0.0.0`. That has not been tried yet.

Each Gemini call writes one line in the terminal, with the model, the time, the tokens, and what the call costs at the paid tier's prices:

```text
INFO:  Gemini gemini-3.5-flash-lite: 1.76 s, 558 tokens in, 728 out, $0.0020 at paid prices
```

### Read a list from the terminal

A script reads a list the way the server does, without the app. Each run is one real Gemini call, about a tenth of a cent:

```bash
uv run --directory server python read_list.py "ground pork 1 lb, 10 eggs"
```

Name the foods the household already has with `--known`, once for each:

```bash
uv run --directory server python read_list.py "豬絞肉 1 lb" --known "Ground pork"
```

It prints one line per food, and the parts of the text that were not read. Amounts are printed as Gemini wrote them, such as `0.5 gal` and `2 block`, also when it guessed the word; the app shows them as `½ gal` and `2 blocks`, and decides which word to keep. When nothing can be read, it prints the reason instead, such as `no_food_found`, `ai_busy` (Gemini is busy or the free calls are used up), or `ai_too_slow`.

### Ask for a dinner from the terminal

The dinner agent has no screen until milestone 4. This script asks it for one dinner from a made-up kitchen, and prints every step: each tool Gemini asked for, what came back, each dinner that failed a check and why, and at the end the number of calls, the time, and the cost. A run is 2 to 6 real Gemini calls, about a tenth of a cent:

```bash
uv run --directory server python suggest_dinner.py "20 minutes, something spicy"
```

In the usual kitchen, `pork_and_tofu`, ground pork and firm tofu need using soon, and peanuts are to be avoided. In the other one nothing needs using soon:

```bash
uv run --directory server python suggest_dinner.py "any dinner" --kitchen nothing_soon
```

Each kitchen is a file in `server/made_up_kitchens/`. Change one, or add your own there and use its name. When there is no dinner, the script says why instead.

### Test and check

Test it. The server does not have to be running:

```bash
uv run --directory server pytest
```

Check the code, and put it in the standard format:

```bash
uv run --directory server ruff check
```

```bash
uv run --directory server ruff format
```

If the server says "Address already in use", another one is still running on port 8000. Stop that one first.

## When sign-in fails

The app shows "Couldn't sign in." The reason is printed in the terminal that runs the dev server.

| What you see | Likely cause |
| ------------ | ------------ |
| Red screen listing `EXPO_PUBLIC_` names | `.env.local` is missing a value. Fill it in and restart `npm start`. |
| "missing support for the following URL schemes" | The iOS client ID was added after the app was built. Rebuild. |
| "Passed nonce and nonce in id_token should either both exist or not" | **Skip nonce checks** is off in Supabase. |
| "Unacceptable audience in id_token" | **Client IDs** in Supabase does not list both client IDs, web first. |
| Google page says access is blocked | The Google account is not in **Test users**. |
