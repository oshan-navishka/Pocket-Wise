import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";

const firebaseConfig = {
  apiKey: "AIzaSyDHlkCbAXdvgHlvhfn5IVnIZ2MShg61Dgs",
  authDomain: "pocketwise-7344f.firebaseapp.com",
  projectId: "pocketwise-7344f",
  storageBucket: "pocketwise-7344f.firebasestorage.app",
  messagingSenderId: "327583481207",
  appId: "1:327583481207:web:89110e0b547bb446eb7572",
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);
