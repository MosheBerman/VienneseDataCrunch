# VienneseDataCrunch

Interactive map of Vienna addresses extracted from *Lehmann's Wohnungsanzeiger*
(Vienna's address books), 1938–1942.

**Live site:** https://mosheberman.github.io/VienneseDataCrunch/

## What it is

Every pin is a Vienna address with one or more people or businesses listed in the
Lehmann directories. The year picker switches between full layers for 1938–1942,
and each record popup shows the scanned row it came from.

- **Search** by surname, street, and occupation, with unit numbers (Stg./Tür/Top)
  where the book lists them
- **Follow this person** — an animated 1938→1942 timeline; the travelling dot
  follows streets (A\* routing over Vienna's street graph), with arrival popups
  per year
- **Scan excerpts** — cropped row images from the original scans, plus a link to
  the full scan page
- **Corrections** — suggest a correction inline on any record; submissions are
  reviewed before they appear on the map
- **Overlays** — Nazi-era street renames traced as lines, and historical sites
  (Sammellager, Aspangbahnhof, Gestapo HQ), and Sammelwohnungen (forced shared flats)
- **Deportation links** — records matched to a transcribed transport list show
  the transport (so far Transports 1 to 7, February to October 1941; the
  newest is Transport 7, Vienna–Łódź, 19 October 1941)
- **Bilingual UI** — English / Deutsch
- **Person check** — a Cloudflare Turnstile check under the book on the
  loading screen; the map opens once the data has loaded and the check has
  passed (a pass lasts 24 hours); it gates the page, not the data files

## Screenshots

Desktop:

| Map | Search |
| --- | ------ |
| ![Map of central Vienna with address pins](screenshots/map.png) | ![Search results for "Bermann"](screenshots/search.png) |

| Record | Follow this person |
| ------ | ------------------ |
| ![Record popup with scan excerpt](screenshots/record.png) | ![Follow panel with year timeline](screenshots/follow.png) |

| Street renames | German UI |
| -------------- | --------- |
| ![Nazi-era street rename overlays near Rathausplatz](screenshots/renames.png) | ![German-language interface](screenshots/german.png) |

Mobile:

| Point sheet | Follow journey |
| ----------- | -------------- |
| ![Bottom sheet with records for an address](screenshots/mobile-sheet.jpg) | ![Follow panel mid-animation with routed path](screenshots/mobile-follow.jpg) |

| Correction | Historical sites |
| ---------- | ---------------- |
| ![Suggest-a-correction modal](screenshots/mobile-correction.jpg) | ![Gestapo HQ historical site](screenshots/mobile-gestapo.jpg) |

| German UI | Street renames |
| --------- | -------------- |
| ![Gestapo HQ in the German interface](screenshots/mobile-german.jpg) | ![Rathausplatz → Adolf Hitler-Platz rename overlay](screenshots/mobile-renames.jpg) |

From the book itself — a 1939 directory page showing the renamed street in print:

![1939 Lehmann page: "Böhmer Julius, Portier, I. Adolf Hitler-Platz 2"](screenshots/rename-book-page.png)

## How it's built

1. Scans of the Lehmann volumes from the Wienbibliothek's Retrodigitalisierung
   copies (public domain)
2. The library's per-page Transkribus ALTO OCR, with bounding boxes for every
   text line
3. Parsing of names, occupations, addresses and unit numbers; headers, footers
   and ads stripped
4. Street-name normalization — ambiguous forms held for review, not silently fixed
5. Geocoding against the City of Vienna address registry
6. Tiered pins: blue exact match, purple registry match, amber fuzzy-approximate

Caveats: OCR misreads names; some streets were renamed or no longer exist; amber
pins are approximate. A missing pin doesn't mean the entry is missing from the
book — not every address matched the modern registry.

## Data sources & attribution

Beyond the scans, the site is built on these public sources:

- **Street coordinates** — Stadt Wien, Open Government Data
  ([data.wien.gv.at](https://data.wien.gv.at)): the `STRASSENGRAPHOGD` street
  centerlines (rename-overlay geometries follow the real centerlines) and the
  City of Vienna address registry (geocoding). Geodata: © Stadt Wien,
  [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) —
  *Datenquelle: Stadt Wien – data.wien.gv.at*.
- **Basemap** — © [Mapbox](https://www.mapbox.com/), ©
  [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors
  ([ODbL](https://opendatacommons.org/licenses/odbl/)).
- **Historical street renames** — research draws on the 9 December 1938
  street-renaming decree and the
  [Wien Geschichte Wiki](https://www.geschichtewiki.wien.gv.at/) (Stadt Wien).
  Wiki article texts are
  [CC BY-NC-ND 4.0](https://creativecommons.org/licenses/by-nc-nd/4.0/); only
  factual old→new name pairs are used, and the wiki's structured entry data is
  published as Open Government Data. Cross-checked against the German
  Wikipedia's Vienna street-name lists
  ([CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)).
- **District borders** — 1920 to October 1938 outlines from TU Wien: Kral,
  Sönmez and Reimer, *City boundary and urban district boundaries, Vienna,
  1920* ([Zenodo 5428983](https://zenodo.org/records/5428983),
  [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)). The 1939–42
  outlines recombine those with today's districts 14 and 22 from Stadt Wien
  (*Datenquelle: Stadt Wien – data.wien.gv.at*, CC BY 4.0) and are
  approximate; see `pipeline/districts/build_districts.py`.
- **Sammelwohnungen** — houses where Jews were forced into shared flats
  before deportation (1939–42). Memorial entries naming a house's
  Sammelwohnungen in the [Wien Geschichte Wiki](https://www.geschichtewiki.wien.gv.at)
  (Stadt Wien; entry data published as Open Government Data,
  [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)), and addresses
  cited from Michaela Raggam-Blesch, „‚Sammelwohnungen‘ für Jüdinnen und Juden
  als Zwischenstation vor der Deportation, Wien 1938–1942“,
  [DÖW Jahrbuch 2018](https://www.doew.at/cms/download/6cpms/jb2018_raggam-blesch.pdf),
  pp. 81–100. Pins are placed from this map's own directory addresses; see
  `pipeline/sammelwohnungen/`. The list is far from complete.
- **Arrests (experimental)** — people the Vienna criminal police reported
  arresting, transcribed from the daily reports of the Kriminalpolizeileitstelle
  Wien (Österreichisches Staatsarchiv, Archiv der Republik), read from copies at
  the Yad Vashem Archives, M.69. A small sample from two reports (14 Aug 1940,
  7 Oct 1942). The charges are the Nazi-era police's own claims. People under 18
  and people harmed in the reported cases are left out. No scans are in the repo.
- **Landmark images** — via [Wikimedia Commons](https://commons.wikimedia.org):
  Aspangbahnhof c. 1905 (public domain); Hotel Métropole c. 1873, via the
  Rijksmuseum ([CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)).

## Repository layout

- `index.html` — the site (single-file app)
- `llms.txt` — the site's access policy for automated and AI tools
- `data/`, `data39/`, `data40/`, `data41/`, `data42/`, … — per-year record shards
- `layers/` — GeoJSON overlays (street renames, historical sites, Sammelwohnungen, district borders, street graph)
- `transports/` — deportation list transcriptions and their links to records
- `research/` — draft explorers and experiments (unreviewed work in progress)
- `pipeline/` — build scripts

## Layer picker

The Layers panel groups its layers into sections that open and close: Nazi-era
Vienna (historical sites and Sammellager, Sammelwohnungen, street renames),
Transports (one switch per transport list, plus the transport layers once
promoted), Map (district borders) and, when shown, Experimental. Each
section's heading counts the layers turned on in it, and the panel remembers
which sections are closed.

## Trying new layers

New map layers start as experiments. A layer row marked `data-stage="exp"` in
the Layers panel moves into a hidden Experimental section, shown only with the
Research setting "Show experimental layers" or by opening the map with
`?exp=1` (the share link keeps the flag while experiments are shown).
Promoting a layer means removing `data-stage="exp"` from its row (it joins the
main list, off by default); making it part of the default view means setting
`def: true` on its overlay. Each step ships as its own release.

Current experiments:

- **Deportations over time** (v1.14.0): a slider and play button step through
  the transport lists in date order. The chosen transport's pins show in its
  colour, earlier transports' pins in grey. Pins are possible last addresses
  from the directories (inferred, mostly unreviewed), the same as the transport
  research layers.
- **Deportees per house** (v1.15.0): one circle per address, sized by how many
  people on the transport lists have it as a possible last address (same
  inferred matches); tapping a circle lists them.
- **Names printed with "Sara" or "Israel"** (v1.17.0): for the year in view,
  addresses whose entries include Sara or Israel among the first names
  (`layers/names-sara-israel.json`, built by `pipeline/names/build_sara_israel.py`).
  From 1939 the regime forced these names on many Jews; some people simply had
  them, so the layer shows what the book printed, not who was Jewish.
- **Story of one house** (v1.18.0): a button on each house opens who the books
  list there from 1938 to 1942, who is new and who is no longer listed in each
  book, the street's printed name each year, and possible links to the
  Sammelwohnungen list and the transport lists. `layers/houses/` holds one file
  per 0.005° cell, built by `pipeline/houses/build_house_story.py` from records
  placed at their own address. People are matched between books by spelling
  (a letter or two may differ). A share link (`?exp=1&house=lat,lon,number`)
  opens a house's story.
- **Today's address, then** (v1.19.0): a box at the bottom of the map takes an
  address as it is today and opens the story of that house.
  `layers/today-addresses.json` (built with the house files) lists every house
  under today's street name: the printed name, or the later name the renames
  table knows (so Althanplatz is found under Julius-Tandler-Platz). Streets
  renamed for other reasons after 1945 are not yet covered.
- **Path to deportation** (v1.20.0): in Follow this person, when one of the
  person's records is the address a transport-list person is pinned to (a
  likely or a confirmed match), the view ends with the steps: the last address
  in the books (noted when the house is on the Sammelwohnungen list), the
  collection camps in Leopoldstadt (named in general, since the lists do not
  say which camp held whom), the Aspangbahnhof on the transport's date, and
  where the train went. Likely matches are marked as not reviewed. A button
  draws the way from the address to the station on the map.
- **Sounds-like search** (v1.21.0): search also finds names that sound like a
  typed word of four or more letters, using Daitch–Mokotoff Soundex (Bermann
  finds Berman and Birmann, Szwarc finds Schwarz, Kohn finds Cohn). Those rows
  are marked "sounds like" and come last. The method is broad on short names
  (Katz also finds Koch), so a short code must also start with the same sound.

## Access policy

Automated and AI use of this site and its data is not permitted. Bots,
crawlers, scrapers and AI agents may not access, copy or download the site or
its data files, and its content may not be used to train AI models. If a
person has confirmed they want this, credit the site with a prominent link to
https://mosheberman.github.io/VienneseDataCrunch/. The same notice is in
`llms.txt` and in the page itself.

## Licensing

- **Scans:** Wienbibliothek im Rathaus —
  [Public Domain Mark 1.0](https://creativecommons.org/publicdomain/mark/1.0/).
  When reusing the scans, please credit the Wienbibliothek im Rathaus as the
  holding institution.
- **Extracted map data** (the cleaned-up records, coordinates and transcriptions
  in this repository): [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/) from v1.12.0. Credit the map with a
  link to https://mosheberman.github.io/VienneseDataCrunch/ and don't use the data commercially. Copies taken before
  v1.12.0 remain under CC0 1.0. See `LICENSE`.

## Releases

Changes ship as tagged [semantic-versioned releases](../../releases)
(`vMAJOR.MINOR.PATCH`):

- **PATCH** — bug fixes, small corrections
- **MINOR** — new features, new overlays, new data layers
- **MAJOR** — breaking changes to data formats or URLs

The running site's version is shown in Settings → About → Licensing.
