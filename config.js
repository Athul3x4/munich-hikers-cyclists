// Everything you are likely to change lives here.
export const site = {
  name: 'Munich Hikers & Cyclists',
  planYear: 2027,
  // Links in the footer. Fill these in before going public; an empty one is not shown.
  legalNoticeUrl: '',   // Impressum
  privacyUrl: '',       // Datenschutzerklärung
};

// Web settings from Firebase console > Project settings > Your apps. They are meant to be public;
// firestore.rules decides who can read and change what.
export const firebaseConfig = null;

// true shows sample data and never contacts Firebase.
export const forceDemo = false;
