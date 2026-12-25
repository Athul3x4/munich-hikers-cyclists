# Munich Hikers & Cyclists

Website and installable app for trips, plans and member insights. Plain HTML, CSS and JavaScript on GitHub Pages,
with Firebase for sign-in and data (project `munich-hikers-cyclists`). There is no build step: a push to `main` updates the site.

- `config.js`: name, plan year, legal links and Firebase web settings
- `app.js`, `styles.css`, `scenes.js`: pages and look
- `firestore.rules`: who can do what. After a change, publish it in the Firebase console under Firestore > Rules
- Admins are documents in the Firestore collection `admins`, named after the person's user ID (shown on their Account page)

The trip file with people's names is private and does not belong in this public repository.
