/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { auth, ensureUserProfile, signInWithGoogle, signOutUser } from '../lib/firebase';
import { toast } from 'sonner';

interface FirebaseContextValue {
  user: User | null;
  authReady: boolean;
  isSigningIn: boolean;
  signIn: () => Promise<void>;
  signOut: () => Promise<void>;
}

const FirebaseContext = createContext<FirebaseContextValue>({
  user: null,
  authReady: false,
  isSigningIn: false,
  signIn: async () => {},
  signOut: async () => {},
});

export const FirebaseProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isSigningIn, setIsSigningIn] = useState(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async currentUser => {
      if (currentUser && currentUser.emailVerified) {
        try {
          await ensureUserProfile(currentUser);
        } catch (err) {
          console.warn('[FirebaseProvider] Profile sync notice:', err);
        }
      }
      setUser(currentUser);
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  const signIn = useCallback(async () => {
    setIsSigningIn(true);
    try {
      const signedInUser = await signInWithGoogle();
      toast.success(`Signed in as ${signedInUser.displayName || signedInUser.email}`);
    } catch (err: any) {
      const code = err?.code || '';
      if (code === 'auth/popup-closed-by-user') {
        return;
      }
      if (code === 'auth/unauthorized-domain') {
        toast.error('Add this domain under Firebase Console -> Authentication -> Authorized domains.');
      } else {
        toast.error(`Google Sign-In failed: ${err?.message || 'Please try again.'}`);
      }
    } finally {
      setIsSigningIn(false);
    }
  }, []);

  const signOut = useCallback(async () => {
    try {
      await signOutUser();
      toast.success('Signed out of Firebase cloud sync.');
    } catch (err: any) {
      toast.error(`Sign out failed: ${err?.message || 'Please try again.'}`);
    }
  }, []);

  return (
    <FirebaseContext.Provider value={{ user, authReady, isSigningIn, signIn, signOut }}>
      {children}
    </FirebaseContext.Provider>
  );
};

export function useFirebase(): FirebaseContextValue {
  return useContext(FirebaseContext);
}
