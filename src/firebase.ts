import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { getDatabase, ref } from 'firebase/database';

export const firebaseConfig = {
  apiKey: "AIzaSyCbjdviI4dYlyvSuMYrqupU0TW-aMUntoA",
  authDomain: "escalas-do-plantao-81ae2.firebaseapp.com",
  databaseURL: "https://escalas-do-plantao-81ae2-default-rtdb.firebaseio.com",
  projectId: "escalas-do-plantao-81ae2",
  storageBucket: "escalas-do-plantao-81ae2.firebasestorage.app",
  messagingSenderId: "545888551770",
  appId: "1:545888551770:web:381cd7cbf5e138013c2963",
  measurementId: "G-VNDR0J2KC6"
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
export const db = getDatabase(app);
export const dbShiftsRef = ref(db, 'escala_dados');
export const dbUsersRef = ref(db, 'users');
