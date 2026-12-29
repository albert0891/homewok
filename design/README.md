Homewok is a personal iOS app for Chinese families in the US. It keeps track of what is in the kitchen and suggests tonight's dinner from it. It should feel like a well-used kitchen notebook: linen paper, cookbook titles, one persimmon accent, and a few ink doodles. Everything else follows iOS.

## Content

- Write in plain, warm English. Short sentences, sentence case everywhere, no exclamation marks, no emoji.
- The tagline is "All wok, no work." It turns the homework sound of the name into a joke, so never write copy that frames dinner as homework or a task.
- Buttons start with a verb: "Cook this", "Add 3 items", "Save", "Not tonight". Toasts state what happened: "Tofu moved to Kitchen".
- A sheet's headline is the food's name or a short question, "What did you buy?", never the name of a form such as "Edit food".
- Use US units: lb, oz, fl oz, cup, gal. Write ½ and 1½, not 0.5. A counted food is a plain number, "12", unless it came with a word of its own: "2 blocks".
- Write dates as "Wed, Nov 11". A guess always says so: "~1 lb", "Use by about Dec 8", "estimated".
- Keep the user's own words for food names, in any language they type. Recipes are written in English.
- Never guilt or nag. Say "Threw away", not "Wasted". Never say a food is safe or unsafe; say "Past date, check first".
- Costs are rough on purpose: "about $2 per serving", rounded to the nearest 50 cents.

## Color

- Put every screen and every sheet on `canvas`. Put lists, cards, tiles, and groups of rows on `surface`. White on linen is what separates things, so nothing in a sheet needs an outline.
- Set text in `ink`, list section headers included. Meta lines, helper text, and the values at the right of a sheet's rows are `ink-muted`.
- `accent` (persimmon) means the way forward: the one main action of a screen or a sheet. Besides that it marks only the check of a bought item, the active tab, and the line and cursor of a field being typed in. It never marks a choice, and it is never running text: accent-colored words use `accent-ink`.
- What is picked is filled with `ink`: a staple's level, a day in the calendar, a food ticked on a list. In a tray the picked piece turns white and bold instead.
- Show use-soon foods with an `accent-tint` pill and `accent-ink` text. Show past-date foods with `danger` text and the words "Past date". These two always differ by their words, not just their hue. A destructive button, such as Delete purchase, also uses `danger`, and its label says what it deletes.
- Draw dividers with `hairline`. `control-border` is only for the round check of a shopping row, the writing line under a number, and a secondary button on a screen.
- Show keyboard focus as a solid 2px `focus` ring, offset 2px.
- Dark mode is "Warm charcoal": the same token names with dark values, so components never pick colors by theme themselves. Text on an accent fill is always `on-accent`, and on an ink fill always `canvas`.

## Type

- Set screen titles in `large-title`. Set what a page is about in `title-1`: a dish, the food a sheet is open on, the sheet's one question, and the number being changed. Set empty-state headlines in `title-2`. These use the serif family (`ui-serif`, Apple's New York) and appear nowhere else.
- Set everything else in the system sans: `title-3` for list section headers, `body` for names, values, and steps, `headline` for button labels and the names on tiles, `subhead` for meta lines, the choices in a tray, and what a sheet says, `footnote` for small helper text such as the character count, `caption` for pills and tab labels.
- The sizes are the iOS defaults for Dynamic Type. Let text grow with the user's text size setting, and never fix a height that would clip it. Titles stop at the largest sizes iOS itself gives them: 60px for `large-title`, 58px for `title-1`, 56px for `title-2`, and 55px for `title-3`.
- Line up numbers in amounts and costs with tabular figures.

## Space and shape

- Work on a 4px grid. Keep a `space-4` (16px) gutter on both sides of every screen. The login page is the one exception: it is nearly empty, so it takes a `space-8` (32px) margin.
- Round list groups, cards, and tiles with `radius-lg`, the top of sheets with `radius-sheet`, and trays with `radius-md`.
- Shape says what a thing is. Only the main action is a filled capsule (`radius-pill`). Everything else you can press looks like what it is: a row with a chevron, a white tile, a piece in a tray, a round button with one symbol, or plain text. Pills and toasts are capsules too, and a screen may have one outlined button beside its main action. Never line up outlined capsules.
- Make anything pressable at least `tap-target` (44px) in both directions. List rows are at least `row-height`.
- No shadows and no glass inside content. Separation comes from `surface` on `canvas`. The system tab bar keeps Apple's own look.

## Layout

- The login page is laid out like a title page: the wok doodle on a short drawn shelf line, then the name and the tagline, all centered, with the group a little above the middle and Continue with Google at the bottom.
- Four tabs in the native iOS tab bar: Tonight, Kitchen, Shopping, Recipes.
- Every tab has the same title row: its `large-title` on the left and the Settings gear on the right. A tab that adds things, such as the Kitchen, puts its + button just left of the gear, so the gear never moves.
- Lists are inset grouped (`ListGroup`): one row per food, grouped by Fridge, Freezer, Pantry, and Staples.
- Focused tasks open in a `BottomSheet`, with one main action at its top right, where the keyboard never covers it.
- Show what a screen does even when empty: an `EmptyState` with one doodle, one line, and one action.

## What goes where in a sheet

A sheet has three levels, and they never look alike:

1. **What people came for,** at the top and big: the food's name or one question, then the tiles that act at once, or one large field.
2. **Details,** as quiet rows under it: a label at the left and its value at the right. The control that changes it appears only after a tap, one at a time.
3. **Rare and destructive,** at the very end, as plain text.

The way forward is always the one persimmon capsule at the top right.

- Before adding anything to a sheet, ask what the person came to do. A new need becomes a value in a row, a control inside a row, or a page of its own. It never becomes one more line of buttons under the others: by 2026-12-27 that habit had given Add food fifteen outlined boxes that all looked the same (`HW-89`).
- Squint at the drawing until its words blur. The main action and the first thing to do must still stand out. If they do not, take things away before making anything louder.

## Iconography and illustration

- Icons are SF Symbols, Apple's built-in set, at the system weights. Native tabs take them through the `sf` prop. No emoji anywhere, and no hand-drawn icons in controls. The one exception is the jar on an `ActionTile`: it is a gauge whose level shows what will be left, which no symbol does.
- Illustrations are the ink doodles in the Illustrations asset group: single-ink line drawings with round caps and no fills. Use them only on the login screen, empty screens, the setup flow, and badges. Show one doodle at a time with room around it; several in a row crowd a phone screen.
- Every empty screen has a doodle of its own, so no tab looks unfinished beside the others: eggs on Tonight, scallions on Kitchen, a grocery bag on Shopping, and a rice bowl on Recipes.
- In the app, render doodles as SVG components whose stroke is the `ink` token, so they stay visible in dark mode. The files themselves are drawn in the light `ink` value.
- Doodles are Homewok's own. Do not copy another brand's illustrations.
- The Continue with Google button follows Google's branding guidelines, not these tokens: the full-color G logo, a white fill with a #747775 outline and #1F1F1F text in light mode, and Google's dark style (#131314 fill, #8E918F outline, #E3E3E3 text) in dark mode. It may be a capsule, since it is the login page's main action.

## App icon

- The app icon is a roof over a wok on a linen tile: the name, drawn as a picture. The roof is `ink`, the wok is `accent`, and the tile is `canvas`, each with its dark value in dark mode. The source is `icon/AppIcon.icon`.
- Keep it flat, like ink on paper: no glass on the two layers and no shadow. iOS still rounds the tile and lights its edge.
- On clear and tinted Home Screens the wok is white and the roof is light gray, so the wok stays the brightest part.
- The icon stays outside the app. iOS already shows it on the Home Screen, in notifications, in search, and in the app switcher. Inside, no screen repeats it: the launch screen is plain `canvas`, and the login page keeps its steaming wok doodle.

## Motion

- Use the system animations for sheets, tabs, and lists; they follow Reduce Motion on their own. A checked-off shopping item shows its tick for a moment, then leaves the list without a slide.

## Building it in React Native

- Mirror `tokens.json` in one theme file in the app, and read colors by name for the current color scheme. Components never contain hex values.
- Use `fontFamily: 'ui-serif'` for titles; React Native supports the iOS generic families. Use the default system font for everything else.
- React Native grows all text by one factor, so cap titles with `maxFontSizeMultiplier`: 60/34 for `large-title`, 58/28 for `title-1`, 56/22 for `title-2`, and 55/20 for `title-3`.
- Build lists on `FlatList` or `SectionList`, sheets on the native sheet presentation, and tabs on Expo Router's native tabs.
- Put the screen gutter inside a scrolling view's content (`contentContainerStyle`), not around the view, so its scroll bar sits at the screen's edge.

## Components

- `Button`: the one main action, and the few plain buttons around it.
- `BottomSheet`: the frame every sheet shares, when it asks before closing, and the pages of the Kitchen and Settings.
- `AddSheet`: write down what you bought, check what it became, and add it all at once.
- `ActionTile`: the big tiles that act at once, Used some, Used up, and a staple's level.
- `DetailRow`: one quiet row per detail, which opens its control when tapped.
- `Stepper`: the number inside Amount, changed by a tap or by typing.
- `SegmentedControl`: a tray of choices, for units, storage, and spots.
- `Toast`: what just happened, with Undo.
- `ListGroup`: the inset grouped kitchen list.
- `UseSoonPill`: when a food needs using, and the past-date warning.
- `ShoppingRow`: one tap marks a food bought and moves it to the Kitchen, and the Shopping tab's sheets.
- `EmptyState`: doodle, one line, one action.
