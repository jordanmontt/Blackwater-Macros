<p align="center">
  <img src="fastlane/metadata/android/en-US/images/featureGraphic.png" alt="Blackwater Macros" width="720">
</p>

<p align="center"><b>A simple, private calorie and macro tracker for Android, with targets based on fully transparent science.</b><br>
Private. No tracking. No ads. Free software.</p>

<p align="center"><a href="https://blackwater-macros.jordanmontt.fr/"><b>Download the APK</b></a> from the website. <i>Coming soon to F-Droid.</i></p>

<p align="center">
  <img src="fastlane/metadata/android/en-US/images/phoneScreenshots/1_meals.png" width="19%" alt="Meals of the day with calorie and protein targets">
  <img src="fastlane/metadata/android/en-US/images/phoneScreenshots/2_add_food.png" width="19%" alt="Add food: photo or text, search, barcode">
  <img src="fastlane/metadata/android/en-US/images/phoneScreenshots/5_progress.png" width="19%" alt="Progress: weight trend and daily calories">
  <img src="fastlane/metadata/android/en-US/images/phoneScreenshots/6_coach.png" width="19%" alt="Coach">
  <img src="fastlane/metadata/android/en-US/images/phoneScreenshots/7_profile.png" width="19%" alt="Profile and recommendations">
</p>

## What it does

Blackwater Macros does one thing and does it well: it tracks **what you eat** (calories,
protein, carbs and fat) and **your weight**, and tells you **how much you should eat** to
reach your goal. That's it. No streaks, badges, social feed, step counter, water tracker or
recipe library.

- **Log a meal in seconds.** Search a built-in database of everyday foods (works offline) or
  millions of products on Open Food Facts, scan a barcode, type it by hand (ingredient by
  ingredient or just the total), or take a photo and let AI estimate it. Copy meals from
  another day (or search them by name across all days) or save your usual ones as templates (also straight from a logged meal; hold one to edit or delete it). Deleting asks first, and can be undone.
- **A product Open Food Facts doesn't have?** Add it from its nutrition label (per 100 g,
  100 ml or per serving; AI can read the label for you). You log it right away, and it is
  shared with Open Food Facts so the next person who scans it finds it. **Values that don't
  match the label?** Correct them the same way; Open Food Facts keeps the old ones in its
  history.
- **Know your targets.** A calorie range and a protein range for your goal (lose fat,
  maintain, build muscle), with progress bars for the day.
- **See your progress.** A weight trend that smooths out daily water swings, your weekly
  rate, body fat, daily calories against your target and your macro averages.
- **Ask the coach.** A chat that knows your numbers: «What should I have for dinner?»,
  «What will I weigh in 30 days?», «How much chocolate milk do I drink?» (optional AI, see
  below).
- **Your data is yours.** Everything stays on your phone. Export it any time as one file you
  can read in any text editor; without an account, the app imports it back (a new phone, a
  reinstall).
- **In your language:** English, Spanish, French, Italian and German.

## How the numbers are calculated

**State-of-the-art science, fully transparent.** Your targets don't come from rules of
thumb: they use the methods of current nutrition research and sports dietitians, and after
a few weeks the app checks them against your own weight. Nothing is a black box: every
formula, its sources and its limits are explained in plain words inside the app (Settings
→ Methodology, also from Progress) and in [docs/METHODOLOGY.md](docs/METHODOLOGY.md), and
every number on screen can be checked by hand.

- **Basal metabolic rate** with the Mifflin-St Jeor equation, the most accurate of the common
  formulas for healthy adults.
- **Activity level from what you actually do.** Instead of picking «lightly active» or «very
  active» (people usually overrate themselves), you enter your gym days, how long a session
  lasts and how many minutes you walk a day. The app turns that into an activity factor with
  the **factorial method** of the FAO/WHO: the hours of the day spent resting, training and
  walking, each with its own energy cost.
- **A calorie range for your goal**: about −400 kcal a day to lose fat, ±100 to maintain,
  +300 to build muscle. It never goes below your basal needs.
- **Past days keep their targets.** Changing your activity, goal or weight counts from today:
  each day is judged with the profile and weight it had, because what you burned last week
  depends on what you did last week.
- **Protein from sports-nutrition research**: 1.4–2.0 g/kg to maintain (1.6–2.2 if you lift
  weights), 1.6–2.2 to build muscle, more while cutting; calculated on your lean mass when you
  log your body fat, and on a healthy reference weight when a high BMI is not muscle. Going over the range is not
  flagged as a problem: in healthy people, more protein is fine.
- **Your measured expenditure, and a target that follows it.** After about four weeks of
  logging, the app compares what you ate with how your weight trend moved (comparing only
  weigh-ins taken the same way: fasted with fasted, after eating with after eating) and shows
  how much you really burn, with its margin of error, next to the formula's estimate. Every
  Monday your calorie range is recalculated from both, each counting by how precise it is, and the app
  says how much comes from your data. Formulas are averages; this one is yours.
- **A check of your profile, only when it matters.** If your measured expenditure is clearly
  outside what your profile predicts (beyond both the formula's normal ±10 % and the
  measurement's own margin, two weeks in a row), the app tells you, for example «you burn
  about 500 kcal/day more than your profile estimates». «Why?» shows the whole calculation
  with your own numbers and the likely causes: activity your profile doesn't count, food not
  fully logged, water shifts. If weigh-ins are missing for the check, it tells you what to
  log.

## AI, only if you want it

- **Photo or text:** take up to five photos of a meal (or of its nutrition label) and/or
  describe it; the AI lists the foods with grams and macros, and you review them before
  saving.
- **Nutrition labels:** when you add a product Open Food Facts doesn't have, or correct one
  whose values are wrong, a photo of its label fills in the values; you check them before
  saving.
- **Coach:** ask about your diet and progress; it gets a short summary of your data only if
  you allow it, and the conversation is never stored. Questions about what you ate («Do I
  eat more at the weekend?») are answered with numbers the app computes from your log, never
  the model, with «How it was worked out» under the answer.
- **Bring your own key**: Google Gemini (free key, with a step-by-step guide), OpenAI,
  Anthropic, OpenRouter or any OpenAI-compatible server. **Or run a model on your phone**
  (Gemma 4 or Qwen3, downloaded on request): nothing leaves the device.
- Your key is stored only on your phone (encrypted, excluded from backups) and goes straight
  to the provider you chose, never to us. Photos are shrunk in memory, sent, and discarded.
  The one exception is a label photo you add to (or correct) a product: it is shared with Open Food Facts
  (see below).

## Private by design

- **Your data stays on your phone.** The app opens straight on your meals, no sign-up, and
  stores everything on the device.
- **Without logging in, your data never leaves the device.** The app never contacts our
  server: the code refuses any request to it before it leaves the phone. The app only goes online when you ask for something, and only
  to:

  | When | Where |
  |---|---|
  | You search a product online or look up a barcode | Open Food Facts |
  | You add a product Open Food Facts doesn't have | Open Food Facts (its name, brand, values and label photo) |
  | You correct a product's values | Open Food Facts (the values and label photo) |
  | You edit or correct a product | Open Food Facts (to show its label photo) |
  | You open Settings → AI (list of phone models) | GitHub (this repository) |
  | You download a phone AI model | Hugging Face |
  | You use AI with your own key | the provider you chose (Google, OpenAI, Anthropic, OpenRouter, your server) |
  | Once a day, only in the APK from the website (not F-Droid's), to check for a new version, and when you tap «Check now» in Settings; the daily check can be turned off | GitHub |

  A test (`NetworkHostsTest`) fails if the code ever learns another address.
- **Products you add or correct are shared, never your data.** They go straight from your phone (or
  browser) to Open Food Facts, never through our server, under its open licences (ODbL for the
  values, CC BY-SA for the photo). They are sent with the app's shared Open Food Facts
  account, or with yours if you add it in Settings → Open Food Facts (kept on the phone only,
  encrypted, excluded from backups), plus a random number for this install so moderators
  can block one install without blocking the app. Nothing about you. Without a connection the
  product and its label photo wait on the phone, and the photo is deleted once Open Food Facts
  has it.
- **No ads, no analytics, no trackers, no Google services.**

## Accounts, if you want one

The app works fully without an account. An account adds:

- **Sync and backup.** Your data is also kept in the cloud and synced between your devices.
  Offline changes upload by themselves once you're back online.
- **Several accounts on one phone.** Switch between them with a tap, for example to also
  log your family's meals. Each account keeps its own data.

For now, accounts are by invitation only.

## Permissions

- **Internet**: food search, barcodes, products you add, AI and model downloads (see the table above).
- **Camera**: scanning barcodes and photographing meals or nutrition labels, only when you use them.
- **Notifications and foreground service**: the progress of a phone AI model download.

## Blackwater Macros and Chompass

If you want an all-in-one AI food diary, have a look at
[Chompass](https://codeberg.org/fitguy/chompass): voice logging, Health Connect, water,
exercise and widgets. Blackwater Macros is the simpler take: meals, macros and weight, with
targets you can trust and see explained. Thanks to Chompass for showing how good a free,
private AI calorie tracker on F-Droid can be; it inspired our photo logging and coach.

## Buy me a yogurt

Blackwater Macros is free, with no ads, and made in my spare time. If it helps you, you can
[buy me a yogurt on Ko-fi](https://ko-fi.com/jordanmontt) (also in the app: Settings → Buy me a
yogurt). Thank you!

## Free software

Blackwater Macros is free software under the **GNU Affero General Public License v3.0 or
later** ([LICENSE](LICENSE)): you can use, study, share and change it. Copyright © 2026
jordanmontt.

Food data: Swiss Food Composition Database (FSVO), Ciqual 2020 (Anses, Licence Ouverte) and
Open Food Facts (ODbL), with Spanish names added by this project.

**Developers:** start with [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) (setup, build, tests),
then [docs/TECHNICAL.md](docs/TECHNICAL.md) (architecture and rules) and
[docs/RELEASING.md](docs/RELEASING.md) (publishing a version). Bug reports and ideas:
[issues](https://github.com/jordanmontt/Blackwater-Macros/issues).
