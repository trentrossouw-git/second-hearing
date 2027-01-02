# Second Hearing

Plain HTML, CSS and JavaScript. No build step.

**Google Sheet:** the link at the top of `sheet.js` is read each time someone opens the site. Share it as Anyone with the link, Viewer. The link is public, so keep private things out of the sheet. Every tab with Piece and Composer columns is a list. A YouTube link in any column makes the row playable. Rows with a Week go on the plan. Year, Era, Start, End, Lead, Instruments, Wikipedia and Tempo (beats a minute) columns are optional. Connecting another sheet in Add changes it for that browser only.

**Without a sheet:** Add > paste rows > Pieces > paste YouTube links > Download pieces.js > replace the file in the repo.

**Run locally:** `python3 -m http.server`, then http://localhost:8000. YouTube won't play if index.html is opened directly.

- `pieces.js`: pieces and notes
- `orchestra.js`: the Timeline orchestra
- `lists.js`: a backup copy of the lists, used if the sheet can't be read
- `reference.js`: fills in instruments and Wikipedia articles for planned pieces
- `curtain.js`: makes the curtain sway. SWAY and SPEED at the top set how much
- `sheet.js`: reads the Google Sheet
- `lib/`: SheetJS 0.18.5, Apache 2.0 licence
- `img/`: the curtain
- `fonts/`: Hanken Grotesk, SIL Open Font License

Scores stay in the browser.
