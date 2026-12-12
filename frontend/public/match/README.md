# Berry Match tile art

The six tiles — berry, daisy, cake, cherry, basket, bow — are the flat style of
Microsoft's **Fluent Emoji**, vendored here rather than installed, so the game
fetches nothing at run time and the party can be run from a laptop with no
internet.

* Source: <https://github.com/microsoft/fluentui-emoji> (`assets/<Name>/Flat`)
* Licence: MIT — see `LICENSE.txt` beside this file.
* Mapping: berry ← Strawberry · daisy ← Blossom · cake ← Birthday cake ·
  cherry ← Cherries · basket ← Basket · bow ← Ribbon

The file names are the engine's `PIECE_KINDS`, which is how `board.ts` finds
them: a new kind is a new name in that list and a file of the same name here.
