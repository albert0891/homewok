# Toast

The dark line above the tab bar that says what just happened, with Undo for about 5 seconds.

- An `ink` capsule with the words in `subhead` and `canvas`, and a bold Undo at the right. At the accessibility text sizes it becomes a `radius-lg` box with Undo under the words, since a capsule that tall turns round.
- It says what happened, the food first, in plain words:

| Where | After | It says |
| ----- | ----- | ------- |
| Kitchen | Used some | "Ground pork, ~1 lb left" |
| Kitchen | Used up | "Ground pork used up" |
| Kitchen | A staple's Have, Low, or Out | "Soy sauce set to Low" |
| Kitchen | Delete | "Ground pork deleted" |
| Shopping | Checking a food off | "Ground pork moved to Kitchen" |
| Shopping | Checking a staple off | "Soy sauce back to Have" |
| Shopping | Remove from list | "Scallions removed from list" |

- **Undo takes back everything the tap did:** the amount and its "~", changes on the page that were saved with it, and the item on the shopping list, if the question after Used up or Out was answered with Add to list.
- When a question follows, the toast waits behind it, and its 5 seconds start with the answer.
- A new toast takes the old one's place, so Undo is always for the latest action. Leaving the tab hides it.
- Save and Add show none, because the list itself shows the change.
- The consumer provides the words and the undo. VoiceOver reads the words out, because it does not move to the toast by itself.
