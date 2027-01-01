# DELSU Economics Department Election Portal

A single-page, responsive election portal prototype for the Delta State University Economics Department.

The supplied Economics Department artwork is included in `assets/economics-department-logo.jpg`. The administrator dashboard uses a navy sidebar, overview cards and responsive management panels.

## Run locally

Run `npm start` and open `http://localhost:8000`. Election information, the administrator password hash, and chat messages are stored in that browser's local storage.

## Free website

GitHub Pages serves the static portal at <https://succy76.github.io/SOSSA---voting---system-/>. It does not run a server or synchronize data.

Every browser/device has its own separate positions, candidates, roster, password, chat, and ballots. Students using another device will not see the administrator's changes or send votes to the administrator's results. The local password and ballot data are not secure against browser inspection or editing. This version is for a same-browser demonstration only, not for conducting or certifying an official election.

Roster-photo OCR runs locally in the browser using the bundled Tesseract.js 7.0.0 engine, Tesseract.js Core 7.0.0, and English model 1.0.0; the selected photo is not uploaded. Their license notices are in `assets/ocr/`.

The support chat is also local to the current browser. The qualification-list download can be shared manually as an HTML file.

After administrator sign-in, the dashboard provides local results, support chat, and the Our Story page. Results and submitted matriculation numbers remain only in that browser.