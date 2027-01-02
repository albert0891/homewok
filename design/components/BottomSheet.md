# BottomSheet

The frame every sheet shares, and the pages of the Kitchen and Settings. Adding food is in `AddSheet.md`, and the shopping list's sheets are in `ShoppingRow.md`.

Everything that opens in a sheet was redrawn at once on 2026-12-28 (`HW-89`). The old sheets had grown one line of capsules at a time, until nothing in them stood out. Read "What goes where in a sheet" in the brand book first.

## The frame

- **Surface:** `canvas` with `radius-sheet` top corners, and white groups on it. No grabber, since the close button says the same in plain sight. The screen behind it dims.
- **The bar,** 60px high, stays in place while the page scrolls under it, with a `hairline` below it once it has. At the left is a round button: ✕ (`xmark`) closes the sheet, and one page deeper it is ‹ (`chevron.left`), which goes back. At the right is the main action, such as Save, faded until there is something to save (`Button.md`). A page with nothing to save, such as Settings, has none.
- **The headline** in `title-1`: the food's name or a question, never the name of a form.
- **A name** has a small pencil after it. A tap puts the cursor in it, right there. What is wrong with it is said under it, in `subhead` and `ink`.
- **One sheet at a time.** Something deeper, such as one purchase of several, is another page of the same sheet, never a second sheet on top of the first.
- **Height:** as tall as its content, up to the top of the screen. Then the page scrolls. With the keyboard up, iOS lifts the sheet, and the field being typed in stays in view.

## Closing

Nothing typed or changed is dropped without asking (the user, 2026-12-28). ✕, a pull down, and a tap outside all close the whole sheet: at once when nothing would be lost, and after a question when something would. ‹ goes back one page, and asks only when that page's changes would be lost.

| What would be lost | The question | Under it |
| ------------------ | ------------ | -------- |
| Changes to a food, a purchase, a staple, or a shopping item | "Discard your changes?" | "The changes to Ground pork are not saved." |
| The Add sheet's text, its ticked foods, or its checked list | "Discard this list?" | "Nothing on it is in the Kitchen yet." |
| One food typed by hand | "Discard this item?" | "Lotus root is not in the Kitchen yet." |
| One thing typed for the shopping list | "Discard this item?" | "Lotus root is not on the list yet." |

The answers are Keep editing, which changes nothing, and Discard in red.

## A food

A Kitchen row with one purchase opens this page. Top to bottom:

1. **The name.** Saving a new one renames the food everywhere it shows. A name another food has is refused with "Another food is already called Eggs.", because two foods are never merged.
2. **Used some and Used up** (`ActionTile.md`).
3. **Amount, Kept in, Use by, and Price** (`DetailRow.md`). Save keeps these and the name together.
4. **Delete purchase.** It asks "Delete this purchase?", with "Delete is for mistakes. For food you ate, tap Used up." Deleting a food's last purchase removes the food too, so a mistake leaves nothing behind.

It is the same page for every kind of food. Only Amount differs:

| Kind | Amount says | Open, it shows |
| ---- | ----------- | -------------- |
| Weighed, Ground pork | 2 lb | the number, and lb or oz |
| Liquid, Milk | ½ gal | the number, and gal, cup, or fl oz |
| Counted, Eggs | 12 | the number |
| Counted with its own word, Firm tofu | 2 blocks | the number, with "blocks" beside it |

## Several purchases

A Kitchen row with more than one purchase opens on the food's name, "2 purchases in the fridge" under it, the two tiles, which act on all of them, and one row per purchase: its amount, its spot and date, and ›. A tap opens that purchase as the next page, with ‹ and without the tiles.

Save and ‹ come back to the list, which shows the change. When a move leaves only one purchase there, or none, the sheet closes by itself. Delete always closes it, however many are left, so its toast with Undo shows at once (the user, 2026-12-31).

## A staple

1. **The name.**
2. **Have, Low, and Out** (`ActionTile.md`), which act at once.
3. **Kept in,** which may stay "Not set". It is only shown, under the staple's name in the Kitchen, and the staple stays under Staples.
4. **Delete staple.** It asks "Delete this staple?".

Save is there for a new name or place.

## Settings

The headline "Settings", then rows in white groups: "Signed in as" with the address under it, and Sign out. Development builds add Load sample kitchen under a small "Developer" label (`subhead`, bold, `ink-muted`), and a line saying what the kitchen holds. Milestone 5's settings become rows with their value at the right.

## Building it

- Use the native form sheet, with `sheetGrabberVisible` off and `canvas` behind the content. Everything runs on the phone, so a sheet opens at once, and a save shows before the database confirms it.
- The bar is the first child inside the `ScrollView`, with `stickyHeaderIndices={[0]}` and one extra `View` around its row. Beside the `ScrollView` it covers the page, because the native sheet expects the `ScrollView` to be its only child.
- Each time the page's height changes, the native sheet sends a scrolled page back to its top. `SheetPage` puts it back where it was. It shows at the largest text sizes, where opening a row used to lose the row.
- `usePreventRemove` from `expo-router` holds the sheet for ✕, the pull, and the tap outside, and hands over `repeat()`, which Discard calls to close it. ‹ is our own button, so it asks through our own function. Tried on the Simulator on 2026-12-28.
