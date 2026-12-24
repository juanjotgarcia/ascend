/* Firebase project settings for Google sign-in + cloud backup.
   These values are public by design (security comes from the Firestore rules in firestore.rules).
   Set to null to run Galeo fully offline without accounts. */
const FIREBASE_CONFIG = {
  apiKey: 'AIzaSyDr7fCO5DoBfuSZ_WuvY7A55fpXQ1zMOPc',
  authDomain: 'ledger-f4042.firebaseapp.com',
  projectId: 'ledger-f4042',
  storageBucket: 'ledger-f4042.firebasestorage.app',
  messagingSenderId: '971517539361',
  appId: '1:971517539361:web:ec9329b2df84037bdd5f60',
};
/* The project's web client id: Google's account window in the Android app makes its proof for it (public too) */
const GOOGLE_CLIENT = '971517539361-qf66fm31e0k41elijag17aovtl98pp0c.apps.googleusercontent.com';
