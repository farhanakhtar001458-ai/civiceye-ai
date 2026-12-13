import React, { useEffect, useState } from 'react';
import { router } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { useAuth } from '../src/stores/useAuth';
// Platform-split opening animation:
//  - web: the exact "Welcome to Civic AI" HTML splash (public/splash.html)
//  - native: the original CivicEye logo reveal (HTML cannot run on RN)
import SplashIntro from '../src/components/splash/SplashIntro';

const ONBOARDED_KEY = 'civiceye.onboarded';

/**
 * Opening route: plays the platform's intro animation, then routes to
 * onboarding (first run), auth, or the dashboard — only after both the
 * intro has finished AND the session state is known.
 */
export default function Splash() {
  const { session, loading } = useAuth();
  const [introDone, setIntroDone] = useState(false);

  useEffect(() => {
    if (!introDone || loading) return;
    let alive = true;
    (async () => {
      try {
        const onboarded = await AsyncStorage.getItem(ONBOARDED_KEY);
        if (!alive) return;
        if (!onboarded) {
          router.replace('/onboarding');
        } else if (session) {
          router.replace('/(tabs)');
        } else {
          router.replace('/(auth)/login');
        }
      } catch {
        if (alive) router.replace('/(auth)/login');
      }
    })();
    return () => {
      alive = false;
    };
  }, [introDone, loading, session]);

  return <SplashIntro onDone={() => setIntroDone(true)} />;
}
