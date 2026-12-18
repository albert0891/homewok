# ShoppingRow

A shopping list row with a round check: one tap marks the food bought and moves it into the Kitchen.

- The check is at least `tap-target` including its padding. Checked: `accent` fill with an `on-accent` tick.
- After the tap, the row leaves the list and a toast says "Tofu moved to Kitchen" with Undo for a few seconds. Nothing else is asked.
- The new kitchen batch takes the row's amount. With no amount, it takes the last amount bought for that food, or the typical pack size the AI guessed when the food was first added, shown with "~". The use-by date is estimated from the food's shelf life.
- Staples move back to Have instead of creating a batch.
- The reverse is one tap too: a food marked used up or a staple marked Out offers "Add to list".
- The consumer provides the row and the move handler; the move itself is one database call that runs in code, with no AI.

## The Shopping tab

The whole tab was drawn on 2026-12-18 (`HW-70`), for every kind of food, before its cards are built (`HW-19`, `HW-18`, `HW-65`, `HW-76`). The preview draws ten frames with Ground pork, 1 lb (weighed), Oat milk, ½ gal (liquid), Eggs, 12 (counted), Soy sauce (staple), and Scallions (no amount).

- **The screen:** "Shopping" as the large title, with the + just left of the Settings gear, as on the Kitchen. One inset group of rows, in the order things were added, with no headers.
- **A row:** the check, the food's name, and the amount at the right in the Kitchen list's place: "1 lb", "½ gal", "12". A staple shows "Staple" there in `ink-muted`, and an item with no amount shows nothing. Tapping the check marks it bought; tapping anywhere else on the row opens the change sheet.
- **Empty:** the `EmptyState` with the grocery bag doodle, "Nothing to buy yet", "Things you need from the store will be listed here.", and an "Add to list" button that does what the + does.
- **Checked off:** the check fills with its tick for about 0.3 seconds, then the row leaves the list, and the toast at the bottom says "Ground pork moved to Kitchen" with Undo. A staple goes back to Have instead, and its toast says "Soy sauce back to Have" (`HW-18`).
- **The toast** is the dark `ink` pill above the tab bar, with the words in `canvas` and a bold Undo at the right. It stays about 5 seconds; a new one takes its place, so Undo takes back the latest action only, and leaving the tab hides it. At the accessibility text sizes it becomes a `radius-lg` box with Undo under the words, since a pill that tall turns round.
- **The add sheet,** from the + or the empty state, titled "Add to list". It asks no storage, spot, or date: those are set when the food is bought, from where the food is usually kept.
  1. **Name:** a text field.
  2. **Amount:** optional. A new food starts with an "Add amount" text button and nothing else. Tapping it shows the edit sheet's kind and amount rows (`BottomSheet.md`, rows 4 and 5) with Weight, Volume, and Count, and no Staple. A name the household knows fills in its last amount with no kind to pick, as the edit sheet does. Once an amount shows, a "No amount" text button under it takes it away again.
  3. **A staple** has no amount: a known staple's name shows the `subhead` line "A staple. Checking it off sets it back to Have." in `ink-muted`, and no Add amount.
  4. **Save:** the one primary button. A food already on the list is not added twice: Save shows "Eggs is already on the list." under the name in `subhead`, saves nothing, and the sheet stays open, as a rename to a taken name does in the edit sheet. To change its amount, open its row.
- **The change sheet,** from a row, titled "Edit item": the same name and amount rows and Save, then a destructive "Remove from list" text button at the very bottom, where the edit sheet has Delete purchase. Removing asks nothing: the sheet closes, the row leaves the list, nothing goes to the Kitchen, and the toast says "Scallions removed from list" with Undo.
