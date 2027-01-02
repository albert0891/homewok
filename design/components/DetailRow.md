# DetailRow

One quiet row per detail of a food. It says what is decided, and a tap opens the control that changes it, right there.

- The label is at the left in `body` and `ink`, the value at the right in `body` and `ink-muted` with tabular numbers. An empty one says "Not set".
- ⌄ (`chevron.down`) means it opens here, and it turns around while the row is open. › (`chevron.right`) means it opens another page of the sheet.
- One row is open at a time: opening one closes the other, and a second tap closes it. Opening a row changes nothing by itself, except an item's empty Amount, which starts one (`ShoppingRow.md`).
- The rows sit in one white group with `radius-lg`, `hairline` between them, each at least `row-height`.
- A long value wraps at the right, and the label stays whole. At the accessibility text sizes the value goes under the label.

| Row | Its value | What it opens |
| --- | --------- | ------------- |
| Amount | "2 lb", "~1 bunch", "2 blocks", "12". Left out while the row is open, because the number is right below | The `Stepper`, and the unit tray under it |
| Kept in | "Fridge", or "Freezer, Drawer 2" with a spot | The storage tray, and the spots tray under it (`SegmentedControl.md`) |
| Use by | "Wed, Dec 30", or "about Jan 4" for a guess. The `UseSoonPill` stands beside it, and "Past date, check first" under the label | The calendar, at once. A picked day is no longer a guess |
| Price | "$8.50" | Nothing below it: the value itself becomes a field after a "$", with the decimal keyboard and its Done (`Stepper.md`) |

- **Kept in** estimates the date again while the date is the app's guess. A date someone picked stays, and going back to a purchase's own storage brings its own date back (`HW-13`).
- **The calendar** is iOS's own inline one. It replaces the old Tomorrow, In 3 days, and In a week, which said less than a calendar and took a line of their own.
- **Price** takes "4", "4.99", or ".5". Anything else says "Type a price such as 4.99." under the row when Save is tapped, and is never saved as a made-up price.
- A staple has only Kept in, and it may stay "Not set". A shopping item has only Amount.

The consumer provides the label, the value, whether it is open, and what is inside. In React Native, `LayoutAnimation` with its ease-in-ease-out preset opens a row. It does not follow Reduce Motion by itself, so the app asks for that setting and skips the animation when it is on.
