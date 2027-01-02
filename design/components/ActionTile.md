# ActionTile

A big white tile for what people open a sheet to do: one tap acts, closes the sheet, and leaves a `Toast` with Undo.

- `surface` with `radius-lg` and `space-4` padding, tiles side by side at equal width with `space-3` between them (`space-2` when there are three). No outline.
- Inside, top to bottom: the jar, a `headline` label, and a `subhead` line in `ink-muted` that says the result: "~1 lb left", "None left". It is worked out before the tap, so nobody has to guess what the tap will do.
- **The jar is a gauge.** Its level shows what will be left: half after Used some, empty after Used up; and full, low, and empty for Have, Low, and Out. It is drawn in `ink` lines with `accent-tint` contents, in the doodles' style, with `react-native-svg`. It is the only drawing used as a control's icon.
- At the accessibility text sizes the tiles stack, one per line.

## A food: Used some and Used up

They act on the whole Kitchen row, every purchase of the food in that storage. Nothing asks how much was used.

- **Used some** halves what is left and marks it as a guess ("~"), an egg and a block of tofu included.
- **Used up** removes the row's purchases and keeps the food with its usual purchase. When nothing of it is left in any storage and it is not on the list yet, a system alert then asks "Add Milk to the shopping list?", with Not now and Add to list (`HW-15`).
- Changes made on the page before the tap are saved with it, so nothing is lost and nothing is asked. When the page cannot be saved, because the name is taken or the price cannot be read, the tap does nothing but say so.

## A staple: Have, Low, and Out

- Three tiles, centered, with no result line. The level now is filled with `ink`, its label and the jar's lines turn `canvas`, and the jar's contents turn `accent`.
- On a staple's own sheet a tap sets the level and closes the sheet. Out then asks "Add Soy sauce to the shopping list?", unless it is listed already (`HW-17`). The level it already has closes the sheet with no toast, since nothing changed.
- On a page that adds food, the same three tiles only pick, because nothing is saved there before Add. A new staple starts at Have.

The consumer provides the label, the jar's level, the result, whether it is the one picked, and the press handler. A spoken label holds the result too: "Used some, about 1 lb left".
