# ListGroup

The inset grouped list used for the Kitchen and most other lists: white rounded groups on the `canvas`, one row per food.

- A group is `surface` with `radius-lg`, inset by the `space-4` screen gutter. Rows are at least `row-height` tall, separated by `hairline` dividers, with no divider after the last row.
- A row has the food name (`body`), an optional meta line (`subhead` in `ink-muted`: the spot, the batch count, and the date, in that order, as in "Drawer 2, 2 purchases, use by Fri, Nov 20"). The spot shows only when every purchase in the row has the same one; beside a pill or warning it stands alone, an optional `UseSoonPill`, and the amount on the right with tabular numbers.
- One row per food, never one per purchase. Separate purchases (batches) appear when the row is opened.
- Section headers sit above a group in `title-3` and `ink`, sentence case: "Fridge", "Freezer", "Pantry", "Staples", with `space-6` above and `space-2` below. A header is a size above the food names under it and closer to its own group than to the one before, so it reads as that group's heading, as in iOS's own content lists such as the Files app. Small gray headers suit a settings form, not a list people browse. A header has no outline or capsule: in this app those mean something you can press.
- Staples show Have, Low, or Out instead of a number, and stay under Staples. A staple's place, when it has one, is its meta line ("Fridge"). Amounts that are guesses start with "~".
- When the name, the pill or warning, and the amount don't fit on one line, the name wraps; the amount never breaks inside a word. At the accessibility text sizes the row stacks, as iOS's own lists do: the name and meta line, then the pill or warning and the amount on the line below.
- A long list scrolls under the glass tab bar, and its last row still ends above it. When there is nothing to list, the screen shows its `EmptyState` in the same place as the other tabs.
- The list runs to the screen's edges and keeps the `space-4` gutter inside its content, so the scroll bar sits at the edge, where a thumb can hold it to drag through a long list.
- In React Native, build lists on `FlatList` or `SectionList`; the consumer provides the rows and the press handler that opens the edit sheet (`BottomSheet`): a food's row with one purchase opens it for that purchase, a row with several opens the list of them first, and a staple's row opens it for the staple.
