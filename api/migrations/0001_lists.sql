-- The shared lists, which used to be a Google Sheet.
--
-- Text that isn't known is '' and a number that isn't known is 0, except week,
-- where NULL means the piece isn't on the weekly plan.

-- One row per piece, however many lists it's on.
CREATE TABLE pieces (
  -- Made from the composer and title when the piece is added, and never changed
  -- after that: scores and notes in people's browsers are kept under it.
  id          TEXT PRIMARY KEY,
  title       TEXT NOT NULL CHECK (title <> ''),
  composer    TEXT NOT NULL CHECK (composer <> ''),
  -- Free text, because some are "early 1700s".
  year        TEXT NOT NULL DEFAULT '',
  era         TEXT NOT NULL DEFAULT ''
                CHECK (era IN ('','Renaissance','Baroque','Classical','Romantic','Impressionist','20th century on')),
  week        INTEGER CHECK (week BETWEEN 1 AND 53),
  -- The video's 11-character id, and where the music starts and ends in seconds.
  youtube     TEXT NOT NULL DEFAULT '',
  start_s     INTEGER NOT NULL DEFAULT 0,
  end_s       INTEGER NOT NULL DEFAULT 0,
  lead        TEXT NOT NULL DEFAULT '',
  instruments TEXT NOT NULL DEFAULT '',
  -- An English Wikipedia article's title, or a full address.
  wikipedia   TEXT NOT NULL DEFAULT '',
  recording   TEXT NOT NULL DEFAULT '',
  -- Beats a minute, for the Timeline orchestra.
  tempo       REAL NOT NULL DEFAULT 0,
  -- Milliseconds. A browser's own edit to a planned piece wins if it's newer.
  updated_at  INTEGER NOT NULL DEFAULT 0
);

-- What each tab of the sheet was.
CREATE TABLE lists (
  id   INTEGER PRIMARY KEY,
  name TEXT NOT NULL UNIQUE COLLATE NOCASE CHECK (name <> '')
);

CREATE TABLE list_pieces (
  list_id  INTEGER NOT NULL REFERENCES lists(id) ON DELETE CASCADE,
  piece_id TEXT    NOT NULL REFERENCES pieces(id) ON DELETE CASCADE,
  PRIMARY KEY (list_id, piece_id)
) WITHOUT ROWID;

CREATE INDEX idx_list_pieces_piece ON list_pieces (piece_id);

-- Things to listen for, shown as the piece plays.
CREATE TABLE notes (
  -- Milliseconds when it was written, as in the browser it came from.
  id       INTEGER PRIMARY KEY,
  piece_id TEXT    NOT NULL REFERENCES pieces(id) ON DELETE CASCADE,
  at_s     INTEGER NOT NULL,
  text     TEXT    NOT NULL CHECK (text <> '')
);

CREATE INDEX idx_notes_piece ON notes (piece_id);
