# minimick50's games

One page with the Windows, Linux and browser links for every game: https://minimick50.github.io/

The page asks GitHub for the list each time it is opened, so new builds, new games and new versions for other systems show up without editing it.

A game is listed when its repository is public and has one of these:

- a branch with `download`, `build`, `release`, `play`, `dist`, `windows` or `linux` in its name, holding a zip with `windows` or `linux` in its name, or the unzipped game itself
- the unzipped game in the main branch, at the top or in a folder such as `PLAY`
- a working GitHub Pages site, which goes in the browser column

A game that is too big for one zip can have a second one with the same name and `_Part2` at its end, on the same branch. The page then links both.

The name shown is the first heading in the game's README.

The pictures are each game's main screen, 960 by 540, in `images/`, named after the game. `KEPT` at the top of `games.js` says which game each belongs to, by the repository's number, so renaming a repository doesn't lose its picture. A game that isn't in `KEPT` uses `screenshots/title.jpg` from its own repository, if it has it.

The story and design boards are PDFs in `boards/`, named the same way. `KEPT` holds each one's size in MB, and a game with 0 there has no board yet. The boards and pictures don't update themselves.
