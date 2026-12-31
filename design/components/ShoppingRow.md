# ShoppingRow

A shopping list row with a round check: one tap marks the food bought and moves it into the Kitchen.

- The check is at least `tap-target` including its padding. Checked: `accent` fill with an `on-accent` tick.
- After the tap, the row leaves the list and a `Toast` says "Tofu moved to Kitchen", with Undo. Nothing else is asked.
- The new kitchen batch takes the row's amount. With no amount, it takes the last amount bought for that food, or the typical pack size the AI guessed when the food was first added, shown with "~". The use-by date is estimated from the food's shelf life.
- Staples move back to Have instead of creating a batch.
- The reverse is one tap too: a food marked used up or a staple marked Out offers "Add to list".
- The consumer provides the row and the move handler; the move itself is one database call that runs in code, with no AI.

## The Shopping tab

The tab was drawn whole on 2026-12-18 (`HW-70`), and its two sheets again on 2026-12-28 (`HW-89`). The preview shows it with Ground pork, 1 lb (weighed), Oat milk, ½ gal (liquid), Eggs, 12 (counted), Soy sauce (staple), and Scallions (no amount).

- **The screen:** "Shopping" as the large title, with the + just left of the Settings gear, as on the Kitchen. One inset group of rows, in the order things were added, with no headers.
- **A row:** the check, the food's name, and the amount at the right in the Kitchen list's place: "1 lb", "½ gal", "12". A staple shows "Staple" there in `ink-muted`, and an item with no amount shows nothing. Tapping the check marks it bought; tapping anywhere else on the row opens its sheet.
- **Empty:** the `EmptyState` with the grocery bag doodle, "Nothing to buy yet", "Things you need from the store will be listed here.", and an "Add to list" button that does what the + does.
- **Checked off:** the check fills with its tick for about 0.3 seconds, then the row leaves the list, and the toast at the bottom says "Ground pork moved to Kitchen" with Undo. A staple goes back to Have instead, and its toast says "Soy sauce back to Have" (`HW-18`).
- **The toast** follows `Toast.md`.

## Its sheets

They share the frame of `BottomSheet.md` and ask before closing in the same way. They ask no storage, spot, or date: those are set when the food is bought, from where it is usually kept.

**Adding,** from the + or the empty state. The name is the headline, empty, with the placeholder "What do you need?" and the cursor in it. Under it is one row, Amount, "Not set", and **Add** is at the top right.

- **Amount is optional.** A name the household knows fills in its last amount. For a new food, opening the row starts it at 1 lb, with all six units in its tray. "Clear amount", in quiet text inside the open row, takes it away and closes the row. It then stays away, whatever name is typed after, until the row is opened again.
- **A staple** has no amount. Under a known staple's name it says "A staple. Checking it off sets it back to Have." in `ink-muted`, and there is no row.
- **A food already on the list** is not added twice: Add says "Eggs is already on the list." under the name and saves nothing. To change its amount, open its row.

**Changing,** from a row: the name with its pencil, the same Amount row, open already when the item has an amount, and Save. Renaming an item changes only the item, never the Kitchen's food (`HW-65`). It opens on exactly what the row says, so an item without an amount says "Not set".

- **Remove from list** is red text at the end. It asks nothing: the sheet closes, the row leaves the list, nothing goes to the Kitchen, and the toast has Undo.
