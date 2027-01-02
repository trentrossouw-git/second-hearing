# Second Hearing

Plain HTML, CSS and JavaScript. No build step.

**Google Sheet:** share it so anyone with the link can view, then paste the link in Add. Every tab with Piece and Composer columns is a list. A YouTube link in any column makes the row playable. Rows with a Week go on the plan. Year, Era, Start, End, Lead, Instruments and Wikipedia columns are optional. The link is saved in your browser, not in this repo.

**Sharing the lists:** other people see the copy in `lists.js`. After changing the sheet, press Download lists.js on the Pieces page and replace the file in the repo.

**Without a sheet:** Add > paste rows > Pieces > paste YouTube links > Download pieces.js > replace the file in the repo.

**Run locally:** `python3 -m http.server`, then http://localhost:8000. YouTube won't play if index.html is opened directly.

- `pieces.js`: pieces and notes
- `lists.js`: a copy of the sheet's lists
- `reference.js`: fills in instruments and Wikipedia articles for planned pieces
- `curtain.js`: makes the curtain sway. SWAY and SPEED at the top set how much
- `sheet.js`: reads the Google Sheet
- `lib/`: SheetJS 0.18.5, Apache 2.0 licence
- `img/`: the curtain
- `fonts/`: Hanken Grotesk, SIL Open Font License

Scores stay in the browser.
