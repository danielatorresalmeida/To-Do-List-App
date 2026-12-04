import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  OAuthProvider,
  signInWithEmailAndPassword,
  signInWithPopup,
  reauthenticateWithPopup,
  signOut as firebaseSignOut
} from "firebase/auth";
import { auth, googleProvider, isFirebaseConfigured } from "./firebase";
import { browserCalendarStorage, writeCalendarSession } from "./calendarSession";

const ensureFirebase = () => {
  if (!auth || !googleProvider || !isFirebaseConfigured) {
    throw new Error("Firebase is not configured. Fill in the Vite env variables.");
  }
};

export const signInWithGoogle = async () => {
  ensureFirebase();
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
};

export const signInWithApple = async () => {
  ensureFirebase();
  const provider = new OAuthProvider("apple.com");
  provider.addScope("email");
  provider.addScope("name");
  const result = await signInWithPopup(auth, provider);
  return result.user;
};

export const signInWithEmail = async (email: string, password: string) => {
  ensureFirebase();
  const result = await signInWithEmailAndPassword(auth, email, password);
  return result.user;
};

export const signUpWithEmail = async (email: string, password: string) => {
  ensureFirebase();
  const result = await createUserWithEmailAndPassword(auth, email, password);
  return result.user;
};

export const signOut = async () => {
  if (!auth || !isFirebaseConfigured) {
    return;
  }
  writeCalendarSession(browserCalendarStorage(), null, null);
  await firebaseSignOut(auth);
};

export const getIdToken = async () => {
  ensureFirebase();
  if (!auth?.currentUser) {
    throw new Error("Sign in to continue.");
  }
  return auth.currentUser.getIdToken();
};

export const connectGoogleCalendar = async () => {
  ensureFirebase();
  const user = auth?.currentUser;
  if (!user || !user.providerData.some(provider => provider.providerId === "google.com")) {
    throw new Error("Client-only calendar sync requires a signed-in Google-linked account. Use server sync for other accounts.");
  }
  const provider = new GoogleAuthProvider();
  provider.addScope("https://www.googleapis.com/auth/calendar");
  provider.setCustomParameters({ prompt: "consent" });
  const result = await reauthenticateWithPopup(user, provider);
  if (auth?.currentUser?.uid !== user.uid || result.user.uid !== user.uid) throw new Error("Account changed during calendar authorization.");
  const credential = GoogleAuthProvider.credentialFromResult(result);
  if (!credential?.accessToken) {
    throw new Error("No Google access token returned. Please try again.");
  }
  return { user: result.user, accessToken: credential.accessToken };
};
