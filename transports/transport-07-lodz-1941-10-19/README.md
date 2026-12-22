# Transport 7: Vienna to Łódź (Litzmannstadt), 19 October 1941

Arolsen Archives 1.2.1.1, documents 130501010 to 130501035 (26 pages).
The list's header reads "2. Transport nach Litzmannstadt". It has no
addresses: list number, surname, given names (with the forced
"Sara"/"Israel"), birth date, and an RM amount per person (not
transcribed). Arolsen's signature for this transport was not checked.

- `transport-07_transcription.csv`: hand transcription from the page
  scans, checked against Arolsen's name index. 1,005 rows: list
  numbers 1-1000, plus five late additions typed on page 26 under
  earlier numbers (282b, 533b, 540b, 547b, 710b), each taking the place
  of a person struck through on the list. 6 rows are struck through
  (`flags` starts with `scan_note:struck through on the list`: nos. 13,
  282, 533, 540, 547, 710). Four people have only a birth year; for
  no. 641 the list and the index both give a year that cannot be right,
  so the birth date is left empty.
- `people.json`: directory candidates per person for the map's research
  layer, built with `pipeline/build_transport_people.py`. The 6 struck
  people are left out, so it holds the 999 people on the final list.
  Unreviewed: 189 with one address, 308 with several, 502 with none.

Scans are not in this repository (see ../README.md).
