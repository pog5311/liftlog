# Lift Log

Lift Log is your gym, food and body tracker. You can install it on your phone's home screen. Your data syncs to a JSON file in a **private** GitHub repo that only you can see.

## What's in it

- **Home:** your next workout, this week's sessions and streak, today's calories and protein, and a quick morning weigh-in.
- **Workout:** a live session with a timer. You tick off sets and the rest timer starts on its own (it beeps and vibrates when rest is over). It suggests a weight based on last time and tells you when to add weight. You can swap an exercise if a machine is busy, add sets or exercises, and keep notes. The screen stays on during a workout. At the end you get a summary with duration, volume and personal records.
- **Programme logic:** weeks 1–2 use 2 sets per exercise. After that you get the full programme, and every 9th week is an easier week.
- **Food:** breakfast, lunch, dinner and snacks, with calories, protein, carbs and fat against your targets. It also has a water counter, more than 30 common foods, your own saved foods, portion steps of ×0.5 and "copy yesterday".
- **Progress:**
  - **Body:** a weight trend with a 7-day average and waist tracking, plus advice on when to change your calories.
  - **Lifts:** an estimated 1-rep-max chart and history for each exercise, with PRs marked.
  - **Runs:** pace, weekly distance and a distance chart.
  - **Calendar:** a 12-week view and all your workouts.
- **More:** your plan, editable targets, GitHub sync, saved foods, an exercise guide with form-video links, and backup and import.
- **Offline:** it works without signal. Changes sync when you're back online.

## Setup (about 15 minutes, once)

### 1. Create two repositories on GitHub

1. Sign in at github.com (create a free account if you don't have one).
2. **App repo:** click **New repository**, name it `liftlog`, set it to **Public**, tick **Add a README**, then click **Create**.
   (On a free account, GitHub Pages needs a public repo. This repo only holds the app code, not your data.)
3. **Data repo:** click **New repository** again, name it `liftlog-data`, set it to **Private**, tick **Add a README**, then click **Create**.

### 2. Upload the app

1. Open the `liftlog` repo and click **Add file → Upload files**.
2. Drag in everything from this folder: `index.html`, `app.js`, `style.css`, `sw.js`, `manifest.webmanifest` and the `icons` folder. Keep the folder structure.
3. Click **Commit changes**.

### 3. Turn on GitHub Pages

1. In the `liftlog` repo, go to **Settings → Pages**.
2. Under "Build and deployment", set Source to **Deploy from a branch**, Branch to **main**, folder **/ (root)**, then click **Save**.
3. After a minute or two your app is live at `https://YOUR-USERNAME.github.io/liftlog/`.

### 4. Create an access token (lets the app save to your private repo)

1. On GitHub, click your profile picture → **Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token**.
2. Name it `Lift Log`. Choose an expiration (up to 1 year; set a reminder to renew it).
3. Under **Repository access**, choose **Only select repositories** and pick **liftlog-data**.
4. Under **Permissions → Repository permissions**, set **Contents** to **Read and write**. Leave everything else as it is.
5. Click **Generate token** and copy it. It starts with `github_pat_`, and you'll only see it once.

### 5. Connect the app

1. Open your app link, then go to **More → Sync with GitHub**.
2. Enter your GitHub username, `liftlog-data` as the repo, and paste the token.
3. Tap **Save & sync**. The pill at the top should say **Synced**, and a `data.json` file appears in your private repo.
4. Repeat this step on each device (phone, laptop). Each device stores the token in its own browser.

### 6. Install it on your phone

- **iPhone:** open the link in **Safari** → Share → **Add to Home Screen**.
- **Android:** open it in **Chrome** → menu ⋮ → **Install app**.

## Good to know

- **Security:** the token can only touch `liftlog-data`. If you lose your phone, delete the token on GitHub (Settings → Developer settings) and make a new one.
- **Two devices at once:** each entry carries a timestamp and edits are merged, so logging on both devices is fine. If two saves clash, the app retries on its own.
- **Commits:** every save creates a small commit in `liftlog-data`, so you get a full history for free. To restore an older version, open `data.json` on GitHub and look at its history.
- **Updating the app:** upload the changed files to the `liftlog` repo, and increase `VERSION` in `sw.js` (for example to `liftlog-v2`) so phones pick up the update.
- **Without GitHub:** the app also works on its own. Data then stays in that one browser ("Saved on this device").
- The targets and plan are general guidance, not medical advice.
