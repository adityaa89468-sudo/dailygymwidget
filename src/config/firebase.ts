import AsyncStorage from '@react-native-async-storage/async-storage';
import { FirebaseApp, getApp, getApps, initializeApp } from 'firebase/app';
import * as FirebaseAuth from 'firebase/auth';
import {
  Auth,
  GoogleAuthProvider,
  Persistence,
  UserCredential,
  deleteUser,
  getAuth,
  initializeAuth,
  signInAnonymously,
  signInWithCredential,
  signInWithPopup,
  signOut as firebaseSignOut,
} from 'firebase/auth';
import { Platform } from 'react-native';

export const firebaseConfig = {
  projectId: 'gym-widget-app',
  appId: '1:1093102631040:web:0dec3afa9c6b3c27958e65',
  storageBucket: 'gym-widget-app.firebasestorage.app',
  apiKey: 'AIzaSyBNQasD_qg0LFKQazDRLML-8ZS-Yq3i0Rk',
  authDomain: 'gym-widget-app.firebaseapp.com',
  messagingSenderId: '1093102631040',
  measurementId: 'G-DPTKRPDRQL',
};

export const GOOGLE_OAUTH_CONFIG = {
  webClientId:
    process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID ??
    '1093102631040-sk7clqtsvmb371c474pt9hcu9nfmg0hr.apps.googleusercontent.com',
  androidClientId:
    process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID ??
    '1093102631040-2s7927dvi7bkoet6degudtpfsp7unsjk.apps.googleusercontent.com',
  iosClientId: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID,
};

function createFirebaseApp(): FirebaseApp {
  return getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
}

function createFirebaseAuth(app: FirebaseApp): Auth {
  if (Platform.OS === 'web') {
    return getAuth(app);
  }

  // Metro resolves firebase/auth to @firebase/auth/dist/rn which exposes getReactNativePersistence
  const getRNPersistence = (
    FirebaseAuth as unknown as {
      getReactNativePersistence?: (storage: typeof AsyncStorage) => Persistence;
    }
  ).getReactNativePersistence;

  if (typeof getRNPersistence === 'function') {
    try {
      return initializeAuth(app, {
        persistence: getRNPersistence(AsyncStorage),
      });
    } catch {
      return getAuth(app);
    }
  }

  return getAuth(app);
}

export const firebaseApp = createFirebaseApp();
export const auth = createFirebaseAuth(firebaseApp);

export async function signInWithGoogleIdToken(idToken: string): Promise<UserCredential> {
  const credential = GoogleAuthProvider.credential(idToken);
  return signInWithCredential(auth, credential);
}

export async function signInWithGoogleWebPopup(): Promise<UserCredential> {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  return signInWithPopup(auth, provider);
}

export async function signInAsGuest(): Promise<UserCredential> {
  return signInAnonymously(auth);
}

export async function signOutFirebase(): Promise<void> {
  await firebaseSignOut(auth);
}

export async function deleteCurrentFirebaseUser(): Promise<void> {
  const currentUser = auth.currentUser;
  if (!currentUser) return;
  await deleteUser(currentUser);
}
