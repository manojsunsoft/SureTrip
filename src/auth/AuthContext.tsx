import React, {createContext, useCallback, useContext, useEffect, useMemo, useState} from 'react';
import appleAuth from '@invertase/react-native-apple-authentication';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {Platform} from 'react-native';
import {
  AppleAuthProvider,
  createUserWithEmailAndPassword,
  deleteUser,
  FirebaseAuthTypes,
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithCredential,
  signInWithEmailAndPassword as firebaseSignInWithEmailAndPassword,
  signOut as firebaseSignOut,
  updateProfile,
} from '@react-native-firebase/auth';
import {GoogleSignin} from '@react-native-google-signin/google-signin';
import {firebaseAuthConfig} from '../config/auth';
import {syncRailwayReferenceDataOncePerMonth} from '../services/firebaseCacheService';

type AppUser = {
  uid: string;
  name: string;
  email?: string;
  phone?: string;
  photoURL?: string;
  isGuest?: boolean;
};

type SignUpProfile = {
  name: string;
};

type AuthContextValue = {
  user: AppUser | null;
  initializing: boolean;
  authError: string | null;
  firebaseReady: boolean;
  signInAsGuest: () => void;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  signUpWithEmail: (email: string, password: string, profile: SignUpProfile) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  signInWithApple: () => Promise<void>;
  signOut: () => Promise<void>;
  deleteAccount: () => Promise<void>;
  clearAuthError: () => void;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const guestUser: AppUser = {
  uid: 'guest',
  name: 'Guest Traveller',
  email: 'guest@suretrip.app',
  isGuest: true,
};

const profileStorageKey = (uid: string) => `suretrip:user-profile:${uid}`;

const googleWebClientIdConfigured =
  firebaseAuthConfig.googleWebClientId.trim().length > 0 &&
  !firebaseAuthConfig.googleWebClientId.includes('REPLACE_WITH');

const saveLocalProfile = async (uid: string, profile: SignUpProfile) => {
  const normalizedProfile = {
    name: profile.name.trim(),
  };

  await AsyncStorage.setItem(profileStorageKey(uid), JSON.stringify(normalizedProfile));
  return normalizedProfile;
};

const getLocalProfile = async (uid: string): Promise<Partial<SignUpProfile>> => {
  const stored = await AsyncStorage.getItem(profileStorageKey(uid));

  if (!stored) {
    return {};
  }

  try {
    return JSON.parse(stored) as Partial<SignUpProfile>;
  } catch {
    return {};
  }
};

const mapFirebaseUser = async (firebaseUser: FirebaseAuthTypes.User | null): Promise<AppUser | null> => {
  if (!firebaseUser) {
    return null;
  }

  const localProfile = await getLocalProfile(firebaseUser.uid);

  return {
    uid: firebaseUser.uid,
    name: localProfile.name ?? firebaseUser.displayName ?? 'SureTrip User',
    email: firebaseUser.email ?? undefined,
    phone: firebaseUser.phoneNumber ?? undefined,
    photoURL: firebaseUser.photoURL ?? undefined,
  };
};

const friendlyAuthError = (error: unknown) => {
  if (error instanceof Error) {
    if (error.message.includes('missing support for the following URL schemes')) {
      return (
        'Google Sign-In native setup needs a fresh iOS rebuild. The required URL scheme is configured; ' +
        'stop the app and run iOS again so the updated Info.plist is installed.'
      );
    }

    if (error.message.includes('DEVELOPER_ERROR')) {
      if (Platform.OS === 'ios') {
        return (
          'Google Sign-In iOS configuration was updated. Fully rebuild the app so the new URL scheme is installed.'
        );
      }

      return (
        'Google Sign-In Android configuration is incomplete. Add the debug SHA-1 fingerprint in Firebase Console, ' +
        'download a fresh google-services.json, then rebuild the app.'
      );
    }

    if (error.message.includes('[auth/internal-error]')) {
      return (
        'Firebase Auth returned an internal error. Please confirm Email/Password sign-in is enabled ' +
        'in Firebase Console for project suretrip-14d8b, then rebuild the app.'
      );
    }

    if (error.message.includes('[auth/operation-not-allowed]')) {
      return 'Email/Password sign-in is not enabled in Firebase Console yet.';
    }

    if (error.message.includes('[auth/email-already-in-use]')) {
      return 'This email already has an account. Switch to Login instead.';
    }

    if (error.message.includes('[auth/invalid-email]')) {
      return 'Enter a valid email address.';
    }

    if (error.message.includes('[auth/weak-password]')) {
      return 'Use a stronger password with at least 6 characters.';
    }

    if (error.message.includes('1000') || error.message.includes('canceled') || error.message.includes('cancelled')) {
      return 'Sign-in was cancelled. On simulator, sign in to an Apple ID in Settings and try again.';
    }

    if (error.message.includes('AppleAuth is not supported')) {
      return 'Apple Sign-In is not available on this device.';
    }

    return error.message;
  }

  return 'Authentication failed. Please try again.';
};

export function AuthProvider({children}: {children: React.ReactNode}) {
  const [user, setUser] = useState<AppUser | null>(null);
  const [initializing, setInitializing] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [firebaseReady, setFirebaseReady] = useState(true);

  useEffect(() => {
    try {
      const firebaseAuth = getAuth();

      if (googleWebClientIdConfigured) {
        GoogleSignin.configure({
          iosClientId: firebaseAuthConfig.googleIosClientId,
          webClientId: firebaseAuthConfig.googleWebClientId,
        });
      }

      const unsubscribe = onAuthStateChanged(firebaseAuth, firebaseUser => {
        mapFirebaseUser(firebaseUser).then(mappedUser => {
          setUser(current => (current?.isGuest ? current : mappedUser));
        });
        setInitializing(false);
      });

      return unsubscribe;
    } catch {
      setFirebaseReady(false);
      setInitializing(false);
      setAuthError(
        'Firebase is not configured yet. Rebuild the app after adding GoogleService files; guest mode is available for testing.',
      );
      return undefined;
    }
  }, []);

  useEffect(() => {
    if (user && !user.isGuest && firebaseReady) {
      syncRailwayReferenceDataOncePerMonth().catch(() => undefined);
    }
  }, [firebaseReady, user]);

  const signInAsGuest = useCallback(() => {
    setAuthError(null);
    setUser(guestUser);
  }, []);

  const signInWithEmail = useCallback(async (email: string, password: string) => {
    try {
      setAuthError(null);
      if (!firebaseReady) {
        throw new Error('Firebase is not configured yet. Continue as guest for now.');
      }
      await firebaseSignInWithEmailAndPassword(getAuth(), email.trim(), password);
    } catch (error) {
      setAuthError(friendlyAuthError(error));
    }
  }, [firebaseReady]);

  const signUpWithEmail = useCallback(async (email: string, password: string, profile: SignUpProfile) => {
    try {
      setAuthError(null);
      if (!firebaseReady) {
        throw new Error('Firebase is not configured yet. Continue as guest for now.');
      }

      const name = profile.name.trim();

      if (name.length < 2) {
        throw new Error('Enter your full name.');
      }

      const credential = await createUserWithEmailAndPassword(getAuth(), email.trim(), password);
      const localProfile = await saveLocalProfile(credential.user.uid, {name});

      await updateProfile(credential.user, {displayName: localProfile.name});
      setUser({
        uid: credential.user.uid,
        name: localProfile.name,
        email: credential.user.email ?? undefined,
        phone: credential.user.phoneNumber ?? undefined,
        photoURL: credential.user.photoURL ?? undefined,
      });
    } catch (error) {
      setAuthError(friendlyAuthError(error));
    }
  }, [firebaseReady]);

  const signInWithGoogle = useCallback(async () => {
    try {
      setAuthError(null);
      if (!firebaseReady) {
        throw new Error('Firebase is not configured yet. Continue as guest for now.');
      }
      if (!googleWebClientIdConfigured) {
        throw new Error('Google Sign-In needs a Firebase Web client ID in src/config/auth.ts.');
      }
      if (Platform.OS === 'android') {
        await GoogleSignin.hasPlayServices({showPlayServicesUpdateDialog: true});
      }
      const googleUser = await GoogleSignin.signIn();
      const idToken = googleUser.type === 'success' ? googleUser.data.idToken : null;

      if (!idToken) {
        throw new Error('Google sign-in did not return an ID token.');
      }

      const credential = GoogleAuthProvider.credential(idToken);
      await signInWithCredential(getAuth(), credential);
    } catch (error) {
      setAuthError(friendlyAuthError(error));
    }
  }, [firebaseReady]);

  const signInWithApple = useCallback(async () => {
    try {
      setAuthError(null);
      if (!firebaseReady) {
        throw new Error('Firebase is not configured yet. Continue as guest for now.');
      }
      if (!appleAuth.isSupported) {
        throw new Error('Apple Sign-In is not available on this device.');
      }
      const appleResponse = await appleAuth.performRequest({
        requestedOperation: appleAuth.Operation.LOGIN,
        requestedScopes: [appleAuth.Scope.FULL_NAME, appleAuth.Scope.EMAIL],
      });

      if (!appleResponse.identityToken) {
        throw new Error('Apple sign-in did not return an identity token.');
      }

      const credential = AppleAuthProvider.credential(
        appleResponse.identityToken,
        appleResponse.nonce,
      );
      const userCredential = await signInWithCredential(getAuth(), credential);
      const appleName = [
        appleResponse.fullName?.givenName,
        appleResponse.fullName?.familyName,
      ].filter(Boolean).join(' ').trim();

      if (appleName) {
        const localProfile = await saveLocalProfile(userCredential.user.uid, {
          name: appleName,
        });
        await updateProfile(userCredential.user, {displayName: localProfile.name});
        setUser({
          uid: userCredential.user.uid,
          name: localProfile.name,
          email: userCredential.user.email ?? appleResponse.email ?? undefined,
          phone: userCredential.user.phoneNumber ?? undefined,
          photoURL: userCredential.user.photoURL ?? undefined,
        });
      }
    } catch (error) {
      setAuthError(friendlyAuthError(error));
    }
  }, [firebaseReady]);

  const signOut = useCallback(async () => {
    setAuthError(null);
    setUser(null);
    await GoogleSignin.signOut().catch(() => undefined);
    await firebaseSignOut(getAuth()).catch(() => undefined);
  }, []);

  const deleteAccount = useCallback(async () => {
    try {
      setAuthError(null);

      if (user?.isGuest) {
        setUser(null);
        return;
      }

      if (!firebaseReady) {
        setUser(null);
        return;
      }

      const firebaseUser = getAuth().currentUser;

      if (!firebaseUser) {
        setUser(null);
        return;
      }

      await deleteUser(firebaseUser);
      await AsyncStorage.removeItem(profileStorageKey(firebaseUser.uid)).catch(() => undefined);
      await GoogleSignin.signOut().catch(() => undefined);
      setUser(null);
    } catch (error) {
      setAuthError(
        'For security, please sign in again before deleting your account. ' +
          friendlyAuthError(error),
      );
      throw error;
    }
  }, [firebaseReady, user?.isGuest]);

  const clearAuthError = useCallback(() => setAuthError(null), []);

  const value = useMemo(
    () => ({
      user,
      initializing,
      authError,
      firebaseReady,
      signInAsGuest,
      signInWithEmail,
      signUpWithEmail,
      signInWithGoogle,
      signInWithApple,
      signOut,
      deleteAccount,
      clearAuthError,
    }),
    [
      authError,
      clearAuthError,
      deleteAccount,
      firebaseReady,
      initializing,
      signInAsGuest,
      signInWithEmail,
      signInWithApple,
      signInWithGoogle,
      signUpWithEmail,
      signOut,
      user,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error('useAuth must be used inside AuthProvider');
  }

  return context;
}
