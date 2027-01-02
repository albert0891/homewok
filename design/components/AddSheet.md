# AddSheet

The sheet the Kitchen's + opens: write down what you bought, check what it became, and add it all at once.

It has two pages with one question each (`HW-89`, redrawn 2026-12-28), and always takes the full height. Nothing reaches the Kitchen before the last Add. The empty Kitchen's "Add food" button opens the same sheet. The frame and the question before closing are in `BottomSheet.md`.

## 1. What did you buy?

The cursor is in the text card, with the keyboard up. Top to bottom:

1. **The question,** as the headline.
2. **The text card:** `surface` with `radius-lg`, in `body`. It is four lines high, grows to eight, then scrolls. Larger text gets fewer lines and not a higher card, so the line being typed stays above the keyboard. Its placeholder is an example, "ground pork 1 lb, 10 eggs, soy sauce". In milestone 6 the camera and the microphone go in its bottom left corner, so nothing moves.
3. **A message** right under the card, only when there is something to say: see Messages.
4. **Add one by hand ›** in quiet text, for the page of the same name below. It needs no AI.
5. **Bought before:** up to six foods as rows, with the name, the last amount in `ink-muted`, and a round + that turns into a tick on `ink`. A second tap takes the food off again. It needs no AI either. A new household has no such list, and a staple is not on it, because it has no purchases.

**Next** at the top right is faded until something is typed or ticked, or rows are waiting. With rows waiting and nothing typed it goes straight back to them. Only this tap reads the text, never the typing. It opens the second page with what was read and what was ticked.

## 2. Does this look right?

1. **The question,** with "Tap a food to change it." under it.
2. **One row per food:** its name, where it goes and its date under that, its amount, and ›.
3. **+ Add more,** the group's last row, goes back to the first page, which now asks "What else?" with "8 items so far" under it. ‹ does the same. The rows are kept.
4. "Not read as food: paper towels", under the group, when parts of the text were no food.

**Add 8 items** at the top right saves every row as one action, closes the sheet, and asks nothing more. With one row it says "Add 1 item".

| Food | Known | New |
| ---- | ----- | --- |
| Weighed | Ground pork, "Freezer, Drawer 2, use by about Mar 28", 1 lb | Pork ribs, "Fridge, use by Fri, Jan 1", 3 lb |
| Liquid | Milk, "Fridge, Door, use by about Jan 4", ½ gal | Coconut water, ½ gal |
| Counted with its own word | Firm tofu, 2 blocks | Silken tofu, 2 blocks |
| Counted | Eggs, 10 | Avocados, 4 |
| Staple | Soy sauce, "Back to Have", Staple | Fish sauce, "New staple", Staple |
| Typed without an amount | Scallions, ~1 bunch (the last amount bought) | Lotus root, ~1 lb (the AI's guess) |

- The quiet line has the storage first, then the food's spot, then the date in the Kitchen's words: "about" for a guess, and the weekday for a date the text named. There is no use-soon pill here. The row gets one in the Kitchen.
- Amounts are in the app's own units, whatever was typed: 500 g is 17.6 oz. A known food typed in another kind of unit keeps it, so Firm tofu can say 1 lb, and one typed with only a number takes its own word: "firm tofu 3" says 3 blocks. A staple says "Staple" in `ink-muted` where the amount goes, as in Shopping, and its quiet line follows the level: "Back to Have", or "Set to Low" once that was picked.
- Each row is a purchase of its own, so the same food can be there twice.

**Changing one:** a tap opens it as the next page, the same rows as a food's or a staple's page in the Kitchen. Nothing there acts at once, and ‹ keeps the changes, because nothing is saved yet. "Remove from this list" at its end asks nothing, for the same reason. Removing the last food goes back to the first page.

## Add one by hand

One page for a single food, with the rows of a food's page in the Kitchen: an empty headline with the placeholder "Food name" and the cursor in it, Amount already open, Kept in, Use by, and Price. **Add** is at the top right.

- **A new food** starts at 1 lb in the fridge, and its unit tray has all six units. A **Staple** switch in a group of its own, with "No amount, just Have, Low, or Out" under it, puts the three level tiles in the place of Amount, Use by, and Price. A new staple starts at Have, with no place.
- **A food the household knows** fills in its usual purchase as its name is typed, and "Filled in from last time." shows under the name. It keeps its own kind: only that kind's units, and no switch, so the page never turns a counted food into a staple, or back. A known staple shows its level and its place.
- **Add** saves the food and closes the sheet. When a list is waiting on the first page (text, ticked foods, or rows), the food joins that list instead, and one Add at the end adds everything.
- Adding a staple at Out asks "Add Fish sauce to the shopping list?", as a staple's own page does.

## Messages

In `subhead` and `ink`, right under the card. Never `danger`, because nothing was lost: after a failure the text, the ticks, and the rows stay, and Next tries again.

| When | What it says |
| ---- | ------------ |
| Reading | "Reading your list…", with a spinner in Next. The text is locked meanwhile. Closing the sheet stops it |
| No food found | "No food found. Change the text, or add one by hand." |
| The server is off, busy, too slow, or answers something unreadable, or there is no connection | "The list can't be read right now. Your text is still here. Tap Next to try again." |
| The day's limit is used up | "No more lists can be read today. Add one by hand, or try again tomorrow." |
| The sign-in is refused | "Your sign-in could not be checked. Sign out in Settings, then sign in again." |

A message goes away when the text changes or Next is tapped.

**The 1,000-character limit** shows inside the card, at its bottom right: "850 of 1,000" from 800 characters, in `footnote` and `ink-muted`. Past the limit it says "Shorten the list. 1,050 of 1,000" in `ink`, and Next is faded until the list is shorter. Typing and pasting always go on, and nothing is cut.
