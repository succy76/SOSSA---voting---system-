# DELSU Economics Department Election Portal

A single-page, responsive election portal prototype for the Delta State University Economics Department.

The supplied Economics Department artwork is included in `assets/economics-department-logo.jpg`. The administrator dashboard uses a navy sidebar, overview cards and responsive management panels.

## Run locally

Run `npm start` and open `http://localhost:8000`. The Node server stores election data and chat messages in `data/election.json` and `data/chat.json`. Set `DATA_DIR` to move these files to a persistent volume.

## Deploy permanently on Render

The `render.yaml` Blueprint creates a paid Node web service with a 1 GB persistent disk mounted at `/var/data`. Connect this GitHub repository in Render, choose **New + → Blueprint**, and confirm the service and disk creation. After the first deployment, open the service URL and set a strong administrator password. Keep the service to one instance while using its local persistent disk; the Render service and disk have ongoing charges. Render deploys future changes from the connected branch.

The first admin sign-in creates the shared administrator password. Separate administrators use the same password and see the same server-stored positions, candidates, rosters, results, qualification lists, and chat. Students are checked against the server-side voter roster, and ballots are validated and recorded on the server to prevent duplicate submissions across browsers. Public election data excludes administrator password hashes and voter identities. The dashboard allows up to 20 positions, 1,000 approved matriculation numbers, candidate portraits, a shared background image, and public qualified/disqualified student lists with downloadable HTML posters. Administrators can set election duration from 2 to 48 hours; a live countdown is shown and the server closes voting automatically when the timer expires.

Roster-photo OCR runs locally in the browser using the bundled Tesseract.js 7.0.0 engine, Tesseract.js Core 7.0.0, and English model 1.0.0; the selected photo is not uploaded. Their license notices are in `assets/ocr/`.

The live chat button provides a support conversation for students who cannot log in or vote. Messages are stored on the shared server, and an authenticated administrator can reply from the Student live chat panel.

After administrator sign-in, a three-dot menu in the admin dashboard links to final election results, student replies, and the portal's Our Story page. Results are available only after voting is stopped and ballots have been submitted; final results include the matriculation numbers of students who voted and are visible only to the administrator.

## Important

This is a demonstration, not an official election system. Shared election data is stored as JSON files on the server, and administrators use one shared password. Student matriculation numbers are checked against the configured roster but are not independently verified with university records. Use a managed database, individual administrator accounts, backups, and department-approved election controls before relying on it for an official election.