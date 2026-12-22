// Firebase browser SDK bootstrap for WOWKAT.
// This module is intentionally separate from the demo storefront until config
// and Firestore rules have been reviewed. Never put Admin SDK credentials here.
import { initializeApp } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";

const required = ["apiKey", "authDomain", "projectId", "appId"];
const missing = required.filter(key =>
  !firebaseConfig[key] ||
  String(firebaseConfig[key]).startsWith("REPLACE_")
);

if (missing.length) {
  throw new Error(`WOWKAT Firebase config is incomplete: ${missing.join(", ")}`);
}

export const firebaseApp = initializeApp(firebaseConfig);
export const auth = getAuth(firebaseApp);
export const db = getFirestore(firebaseApp);
