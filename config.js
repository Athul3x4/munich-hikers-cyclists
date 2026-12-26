// Everything you are likely to change lives here.
export const site = {
  name: 'Munich Cyclists & Hikers',
  planYear: 2027,
  // Links in the footer. Fill these in before going public; an empty one is not shown.
  legalNoticeUrl: '',   // Impressum
  privacyUrl: '',       // Datenschutzerklärung
};

// Web settings from Firebase console > Project settings > Your apps. They are meant to be public;
// firestore.rules decides who can read and change what.
export const firebaseConfig = {
  apiKey: 'AIzaSyCntKw-XJv4k-nmD0gQ0A4CnxBOqx1AADw',
  authDomain: 'munich-hikers-cyclists.firebaseapp.com',
  projectId: 'munich-hikers-cyclists',
  storageBucket: 'munich-hikers-cyclists.firebasestorage.app',
  messagingSenderId: '104430157337',
  appId: '1:104430157337:web:45c42e6a1a64f01d3cb488',
};

// true shows sample data and never contacts Firebase.
export const forceDemo = false;
