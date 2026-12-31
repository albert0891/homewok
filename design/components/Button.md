# Button

The one main action of a screen or a sheet, and the few plain buttons around it.

- **Main** (`accent` fill, `on-accent` label, capsule): at most one per screen or sheet, for the way forward ("Cook this", "Add 3 items", "Save"). In a sheet it sits at the top right of the bar (`BottomSheet.md`), where the keyboard never covers it.
- **Before it can do anything,** a sheet's main action is faded `ink-muted` text with no fill: nothing has changed yet, nothing is typed yet, or the list is too long, which the text card then says. Once something is wrong with what was typed, it stays filled, and a tap says what under the field: "Another food is already called Eggs."
- **Secondary** (`surface` fill, `control-border` outline, capsule): one other choice beside the main action of a screen ("Another idea"). Never in a sheet.
- **Round** (a `surface` circle of `tap-target`, one SF Symbol in `ink`): ✕ and ‹ in a sheet's bar. The − and + of an amount are the same button on a white group, so they are `canvas` circles of 48px. A round button always has a spoken label, "Close" or "More".
- **Text** (no fill, no outline): quiet ways out. `accent-ink` on a screen ("Not tonight"), and `ink-muted` in a sheet ("Add one by hand", "Clear amount"), where persimmon is kept for the main action.
- **Destructive** (`danger` text): "Delete purchase", "Delete staple", and "Remove from list", alone at the very end of a sheet. Delete asks first in iOS's own dialog, whose Delete is red. Remove asks nothing, because its toast has Undo.
- Labels use the `headline` style, or `body` for a text button, start with a verb, and stay in sentence case. No symbol beside a label, except the › of a text button that opens another page.
- Height is at least `tap-target` (44px).
- The consumer provides the label and the press handler. In React Native, build it on `Pressable`.
