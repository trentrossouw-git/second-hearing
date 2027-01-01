# Second Hearing

Blind listening tests and games for the classical plan. Plain HTML, CSS and JavaScript, no build step.

**Host it:** push these files to a repo, then Settings > Pages > Deploy from a branch > main, / (root).

**Run it locally:** `python3 -m http.server`, then open http://localhost:8000. YouTube refuses to play if you open index.html directly.

**Each week:** Add pieces > paste the week's rows > paste a YouTube link beside each piece > Download pieces.js > replace the file in the repo.

- `pieces.js`: your pieces and timestamped notes
- `house.js`: the drawings (auditorium and curtain)
- `fonts/`: Rozha One and Libre Caslon Text, both under the SIL Open Font License
- `reference.js`: autofill for instruments and Wikipedia articles. Pieces here don't show up until you add them
- Test history stays in the browser you took the test in
