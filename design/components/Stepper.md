# Stepper

How an amount is changed: a round −, the number, and a round +, inside the Amount row (`DetailRow.md`).

- The number is `title-1` with tabular figures, on a short writing line in `control-border`. Its unit, or a counted food's own word, stands beside it in `body` and `ink-muted`: 1½ lb, 2 blocks. A plain count has nothing beside it.
- **Tap the number to type an exact one** (`HW-63`). The decimal keyboard opens with the amount in it, selected, so typing replaces it, and the line turns `accent`. Done, above the keys, puts the keyboard away, and so does a tap on Save. An empty field or 0 goes back to what it was, its "~" included. The number keyboard has no return key of its own: `returnKeyType="done"` adds the Done.
- **− and + need no keyboard.** A step follows the unit: ½ lb or 2 oz, ½ gal, ½ cup, or 4 fl oz, and 1 for a count. From 1¾ lb, + goes to 2 and − to 1½, so taps always land on whole steps.
- − never makes the amount bigger: at one step or less it fades and does nothing.
- There are no one-tap amounts under it. The usual amount is filled in already, and typing fits every other one.
- A guess shows its "~" here too. Any change, a new unit included, makes the amount exact.
- − and + are `canvas` circles of 48px, and they grow with the text up to 1.4 times their size, so the number between them keeps its room.
- The consumer provides the value, the unit, the step, and the change handler. Everything here runs on the phone with no AI call.
