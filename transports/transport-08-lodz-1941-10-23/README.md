# Transport 8: Vienna to Łódź (Litzmannstadt), 23 October 1941

Arolsen Archives 1.2.1.1, documents 130501037 to 130501063 (27 pages).
The list's header reads "3. Transport nach Litzmannstadt". It has no
addresses: list number, surname, given names (with the forced
"Sara"/"Israel"), birth date, and an RM amount per person (not
transcribed). Arolsen's signature for this transport was not checked.

- `transport-08_transcription.csv`: hand transcription from the page
  scans, checked against Arolsen's name index. 1,006 rows: list
  numbers 1-1000, plus six replacements typed on supplementary page 27
  under earlier numbers (13b, 290b, 528b, 567b, 684b, 768b), each
  taking the place of a person struck through on the list. 6 rows are
  struck through (`flags` starts with `scan_note:struck through on the
  list`: nos. 13, 290, 528, 567, 684, 768). Pages 25 and 26 are very
  faint carbon copies: 70 rows there are flagged and were read with the
  index's help. Nos. 965 and 967 have no readable birth year, so their
  birth dates are left empty.
- `people.json`: directory candidates per person for the map's research
  layer, built with `pipeline/build_transport_people.py`. The 6 struck
  people are left out, so it holds the 1,000 people on the final list.
  Unreviewed: 231 with one address, 305 with several, 464 with none.
  Each person's flags, including the faint-copy notes, are kept.

Scans are not in this repository (see ../README.md).
