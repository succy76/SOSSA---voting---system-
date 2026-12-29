# DELSU Economics Department Election Portal

A single-page, responsive election portal prototype for the Delta State University Economics Department.

The supplied Economics Department artwork is included in `assets/economics-department-logo.jpg` and cropped into the portal header.

## Run locally

Open `index.html` in a browser, or serve this directory with `python3 -m http.server 8000`.

The first admin sign-in creates a browser-local password. From the admin dashboard, add or rename positions one at a time (8–10 positions total); editing a position preserves its ID and candidates, so all other positions remain unchanged. Add up to 1,000 approved student matriculation numbers (one per line, or extracted from a roster photo when selected, then reviewed before approval), register candidates with optional portraits, and choose a shared background photo for the candidate list and student ballot before starting the election. Students must enter a matriculation number on the local roster and submit one ballot for each position. Candidate vote totals are shown on the student ballot and update across tabs in the same browser.

Roster-photo OCR runs locally in the browser using the bundled Tesseract.js 7.0.0 engine, Tesseract.js Core 7.0.0, and English model 1.0.0; the selected photo is not uploaded. Their license notices are in `assets/ocr/`.

The live chat button provides a support conversation for students who cannot log in or vote. Messages update across tabs in the same browser, and an authenticated administrator can reply from the Student live chat panel. The static portal does not connect separate devices or browsers.

After administrator sign-in, a three-dot menu in the admin dashboard links to final election results, student replies, and the portal's Our Story page. Results are available only after voting is stopped and ballots have been submitted; final results include the matriculation numbers of students who voted and are visible only to the administrator.

## Important

This is a front-end demonstration, not an official or secure voting system. Candidate details, the approved matriculation roster, password hash, ballots, and results are stored in browser `localStorage`; student identities are not verified, data is not shared across devices, and the roster and vote totals can be tampered with. Do not use for an official election without a secure server-side identity provider, shared ballot storage, access controls, and an election process approved by the department.