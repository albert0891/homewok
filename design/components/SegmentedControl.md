# SegmentedControl

A tray with a few choices in it, one of them picked: units, storage, and spots. It only ever appears inside an open `DetailRow`.

- The tray is `canvas` with `radius-md` on a white group. The picked piece is `surface` and bold, the others are plain `ink` text. No outline and no color, so a tray never looks like a row of buttons.
- Pieces are 38px high in a 44px tray, and their touch area fills it. They share its width equally. Six units are as wide as their words instead, and lb and oz share a short tray in the middle.
- A label stays on one line. With very large text it shrinks to fit its piece, as in iOS's own controls. Six units stop growing at 1.3 times, so they stay one size.

**Units.** A food the household knows shows only its own kind's units, the largest first: lb and oz, or gal, cup, and fl oz. A counted food shows no tray, since there is nothing to pick. A new food shows all six, lb, oz, gal, cup, fl oz, and count, and the unit says how the food is kept track of, so nobody is asked about weight, volume, or count first. Changing the unit keeps the number.

**Storage.** Always Fridge, Freezer, and Pantry. A food has one picked at all times. For a staple it is optional: nothing is picked at first, and a second tap on the picked one clears it.

**Spots,** a second tray right under storage, because the spots offered depend on it.

- Its pieces are as wide as their words and wrap onto new lines. They are the spots already used in that storage, so the spelling stays the same: those of the purchases there now, and each food's last one when the food is usually kept there (`HW-14`). A to Z, each once whatever its capitals. A long one is cut with an ellipsis.
- A second tap on the picked spot clears it: a spot is optional. Picking another storage clears a spot that is not used there.
- The last piece, in `ink-muted`, is "New spot", or "Add a spot" when there are none. It becomes a field with the placeholder "Shelf or drawer", for 1 to 30 characters. Typing one that exists, whatever its capitals and spaces, picks that one.
- A purchase shows its own spot. Adding a known food starts with that food's last spot, and only adding sets the last spot.

The consumer provides the options, the picked value or none, and the change handler.
