# AddSheet

The sheet the Kitchen's + opens: type everything you bought in one line, check the rows it becomes, and add them all at once.

It was drawn whole on 2026-12-27 (`HW-89`), for every kind of food, before its cards are built (`HW-29`, `HW-31`, `HW-30`). Nothing reaches the Kitchen until Add is tapped. The empty Kitchen's "Add food" button opens the same sheet.

## Its rows, top to bottom

1. **Title:** "Add food".
2. **The line:** a text field that grows with its text up to five lines, then scrolls. Its placeholder is an example, "ground pork 1 lb, 10 eggs". The arrow (SF Symbol `arrow.up`) sits in its bottom right corner, a 32px circle in a `tap-target`. It is filled with `accent` while there are no rows, and outlined once there are, because Add is then the sheet's one primary button. The text is read only after a tap on the arrow, never while typing. With nothing typed, the tap says "Type what you bought first."
3. **The message,** right under the line, only when there is something to say, one at a time: see Messages below.
4. **Recent:** the `footnote` label "Recent", then up to six `Chip`s with the names of foods bought before, so about two lines. It needs no AI. A new household has no Recent part at all, and a staple has no chip, because it has no purchases.
5. **Add by hand:** a secondary button that opens the edit sheet (`BottomSheet.md`) on top, as the + did before, with no AI. Milestone 6 adds Photo and Voice to its right, so nothing moves.
6. **To add:** the rows to confirm under a `title-3` header, only when there are any. They come last, so a tapped chip stays under the finger while its row appears below.
7. **Add 2 items:** the one primary button, only when there are rows. It counts them: "Add 1 item".

## A row to confirm

A row has the food's name, its amount at the right, and a chevron, as in the edit sheet's list of purchases. The quiet line under the name says where it goes and its date.

| Food | Known | New |
| ---- | ----- | --- |
| Weighed | Ground pork, "Freezer, Drawer 2, use by about Mar 27", 1 lb | Chicken thighs, "Fridge, use by Fri, Jan 1", 3 lb |
| Liquid | Oat milk, ½ gal | Coconut water, ½ gal |
| Counted, with its own word | Firm tofu, 2 blocks | Silken tofu, 2 blocks |
| Counted, without one | Eggs, 10 | Avocados, 4 |
| Staple | Soy sauce, "Back to Have", Staple | Fish sauce, "Starts at Have", Staple |
| Typed without an amount | Scallions, ~2 bunches (the last amount bought) | Bok choy, ~1 lb (the AI's guess) |

- The storage comes first in the quiet line, because these rows have no storage headers. The spot follows when the food has one, then the date in the Kitchen's words: "about" for a guess, the weekday for a date the text named.
- No use-soon pill here. The row gets one in the Kitchen.
- Amounts are in the app's own units, whatever was typed. A guess starts with "~".
- A staple says "Staple" in `ink-muted` where the amount goes, as in Shopping. A new staple's place stays empty unless the text names one, as in the edit sheet.
- Each row is a purchase of its own, so the same food can be there twice.

**Fixing one:** tapping a row opens it on top, titled "Edit item", with the edit sheet's rows for that kind of food: the name, how a new food is kept track of, the amount, storage, spot, date, and price, or a staple's level and place. Save comes back to the rows and changes nothing in the Kitchen.

**Removing one:** "Remove item" in `danger` at the very bottom of that sheet, where Shopping has "Remove from list". It asks nothing, because nothing was saved yet.

**A Recent chip** adds its food's usual purchase as a row: the amount, the storage, the last spot, and a new estimated date. The chip stays selected while its row is there, and a second tap takes the row away again.

## Messages

In `subhead` and `ink`, right under the line. Never `danger`: nothing was lost. After a failure the text stays in the line, the rows already there stay too, and the arrow tries again.

| When | What it says |
| ---- | ------------ |
| Reading | "Reading your list…", with a spinner in the arrow's place. The line is locked; the rest still works. Closing the sheet stops it |
| Some parts were not food | "Not read as food: paper towels, asdf". The line is empty again, ready for more |
| From 800 characters | "850 of 1,000 characters", in `footnote` and `ink-muted` |
| Past 1,000 characters | "1,040 of 1,000 characters. Shorten the list." Typing and pasting go on and nothing is cut, but the arrow sends nothing |
| No food found | "No food found. Change the text, or add by hand." |
| The server is off, busy, too slow, or answers something unreadable, or there is no connection | "The list can't be read right now. Your text is still here. Tap the arrow to try again." |
| The day's limit is used up | "No more lists can be read today. Add by hand, or try again tomorrow." |
| The sign-in is refused | "Your sign-in could not be checked. Sign out in Settings, then sign in again." |
| Rows were added while text waited in the line | "This is not read yet. Tap the arrow to read it." |

The message goes away when the text changes or the arrow is tapped, except the count, which follows the text.

## Closing

- A read that works empties the line, and its rows join the ones already there.
- After Add, or Save in Add by hand, the sheet closes by itself when nothing is left waiting in it: no text and no rows. Otherwise it stays, so typed text is never lost. Add saves every row as one action, and Add by hand saves its food at once.
- Swiping the sheet away drops its text and rows without asking, as the edit sheet does, and the Kitchen has not changed.

The preview draws fifteen frames: the empty sheet with and without Recent, the wait, known and new foods of each kind, Recent chips, a food and a staple opened from their rows, more text while rows wait, the count and the limit, three failures, and milestone 6's Photo and Voice.
