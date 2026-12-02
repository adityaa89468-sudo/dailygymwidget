import { User, onAuthStateChanged } from 'firebase/auth';
import { create } from 'zustand';
import {
  auth,
  deleteCurrentFirebaseUser,
  signInAsGuest,
  signInWithGoogleIdToken,
  signInWithGoogleWebPopup,
  signOutFirebase,
} from '../config/firebase';
import { useGymStore } from './useGymStore';

export interface AuthUserSummary {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
  isAnonymous: boolean;
}

interface AuthState {
  isInitialized: boolean;
  isBusy: boolean;
  user: AuthUserSummary | null;
  error: string | null;

  startAuthListener: () => () => void;
  loginWithGoogleIdToken: (idToken: string) => Promise<boolean>;
  loginWithGooglePopup: () => Promise<boolean>;
  loginAsGuest: () => Promise<boolean>;
  logout: () => Promise<void>;
  deleteAccount: () => Promise<{ ok: boolean; error?: string }>;
  clearError: () => void;
}

function mapFirebaseUser(fbUser: User | null): AuthUserSummary | null {
  if (!fbUser) return null;
  return {
    uid: fbUser.uid,
    email: fbUser.email,
    displayName: fbUser.displayName,
    photoURL: fbUser.photoURL,
    isAnonymous: fbUser.isAnonymous,
  };
}

function syncUserNameToProfile(fbUser: User | null) {
  if (!fbUser?.displayName) return;
  const gymStore = useGymStore.getState();
  if (gymStore.isHydrated && gymStore.profile?.displayName === 'Athlete') {
    const firstName = fbUser.displayName.split(' ')[0];
    gymStore.updateProfile({ displayName: firstName }).catch(() => undefined);
  }
}

export const useAuthStore = create<AuthState>((set) => ({
  isInitialized: false,
  isBusy: false,
  user: null,
  error: null,

  startAuthListener: () => {
    const unsubscribe = onAuthStateChanged(auth, (fbUser) => {
      syncUserNameToProfile(fbUser);
      set({
        user: mapFirebaseUser(fbUser),
        isInitialized: true,
      });
    });
    return unsubscribe;
  },

  loginWithGoogleIdToken: async (idToken: string) => {
    set({ isBusy: true, error: null });
    try {
      const res = await signInWithGoogleIdToken(idToken);
      syncUserNameToProfile(res.user);
      set({ user: mapFirebaseUser(res.user), isBusy: false });
      return true;
    } catch (err) {
      set({
        isBusy: false,
        error: err instanceof Error ? err.message : 'Google sign-in failed.',
      });
      return false;
    }
  },

  loginWithGooglePopup: async () => {
    set({ isBusy: true, error: null });
    try {
      const res = await signInWithGoogleWebPopup();
      syncUserNameToProfile(res.user);
      set({ user: mapFirebaseUser(res.user), isBusy: false });
      return true;
    } catch (err) {
      set({
        isBusy: false,
        error: err instanceof Error ? err.message : 'Google sign-in failed.',
      });
      return false;
    }
  },

  loginAsGuest: async () => {
    set({ isBusy: true, error: null });
    try {
      const res = await signInAsGuest();
      set({ user: mapFirebaseUser(res.user), isBusy: false });
      return true;
    } catch (err) {
      set({
        isBusy: false,
        error: err instanceof Error ? err.message : 'Guest sign-in failed.',
      });
      return false;
    }
  },

  logout: async () => {
    set({ isBusy: true, error: null });
    try {
      await signOutFirebase();
      set({ user: null, isBusy: false });
    } catch (err) {
      set({
        isBusy: false,
        error: err instanceof Error ? err.message : 'Sign-out failed.',
      });
    }
  },

  deleteAccount: async () => {
    set({ isBusy: true, error: null });
    try {
      await deleteCurrentFirebaseUser();
      await useGymStore.getState().clearAllData();
      set({ user: null, isBusy: false });
      return { ok: true };
    } catch (err) {
      const code = (err as { code?: string } | null)?.code;
      const message =
        code === 'auth/requires-recent-login'
          ? 'For security, please sign out and sign back in before deleting your account.'
          : err instanceof Error
            ? err.message
            : 'Failed to delete account.';
      set({ isBusy: false, error: message });
      return { ok: false, error: message };
    }
  },

  clearError: () => set({ error: null }),
}));
