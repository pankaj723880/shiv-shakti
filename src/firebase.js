import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  setPersistence,
  browserLocalPersistence
} from "https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js";
import {
  getFirestore,
  collection,
  doc,
  setDoc,
  getDoc,
  deleteDoc,
  query,
  where,
  addDoc,
  updateDoc,
  onSnapshot
} from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyCyooQwhh9B2Usmf2Pp3dnHjmLoeRiouvk",
  authDomain: "rojgarsathi-1dd87.firebaseapp.com",
  projectId: "rojgarsathi-1dd87",
  storageBucket: "rojgarsathi-1dd87.firebasestorage.app",
  messagingSenderId: "781774093880",
  appId: "1:781774093880:android:b876c2eceff4176c83b0cd"
};

let app = null;
let auth = null;
let db = null;

try {
  app = initializeApp(firebaseConfig);
  auth = getAuth(app);
  setPersistence(auth, browserLocalPersistence).catch((err) => {
    console.warn("Auth persistence notice:", err);
  });
  db = getFirestore(app);
} catch (error) {
  console.error("Firebase Initialization Error:", error);
}

// Reference to prevent unused warnings
void deleteDoc;
void query;
void where;
void addDoc;
void updateDoc;

export {
  auth,
  db,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  setPersistence,
  browserLocalPersistence,
  collection,
  doc,
  setDoc,
  getDoc,
  deleteDoc,
  query,
  where,
  addDoc,
  updateDoc,
  onSnapshot
};
