# Munich Cyclists & Hikers

Website and installable app for trips, plans and member insights. Plain HTML, CSS and JavaScript on GitHub Pages,
with Firebase for sign-in and data (project `munich-hikers-cyclists`). There is no build step: a push to `main` updates the site.

- `config.js`: name, plan year, legal links and Firebase web settings
- `app.js`, `styles.css`, `scenes.js`: pages and look
- `firestore.rules`: who can do what. After a change, publish it in the Firebase console under Firestore > Rules
- Admins add other admins under Admin > Members. They are stored in the Firestore collection `admins`, named after the person's user ID
- Photos and videos are shrunk in the browser and kept in Firestore (`photos` for previews, `photoFiles` for large pictures, `photos/*/chunks` for videos), because Firebase Storage needs a paid plan
- `vendor/video.js` is a bundle of [Mediabunny](https://github.com/Vanilagy/mediabunny) (MPL-2.0) with a small wrapper

The trip file with people's names is private and does not belong in this public repository.
