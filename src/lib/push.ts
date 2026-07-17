import { useCallback } from 'react';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import Constants from 'expo-constants';
import { useMutation } from 'convex/react';

import { api } from '@/lib/api';

/**
 * Ask for permission (if needed) and return the Expo push token, or null when
 * unavailable (simulator, permission denied, missing projectId). Never throws.
 */
export async function getPushToken(): Promise<string | null> {
  try {
    if (!Device.isDevice) return null;
    let { status } = await Notifications.getPermissionsAsync();
    if (status !== 'granted') {
      status = (await Notifications.requestPermissionsAsync()).status;
    }
    if (status !== 'granted') return null;
    const projectId = Constants.expoConfig?.extra?.eas?.projectId as string | undefined;
    if (!projectId) return null;
    const token = await Notifications.getExpoPushTokenAsync({ projectId });
    return token.data;
  } catch {
    return null;
  }
}

/** Register this device for push and store the token on the user row. */
export function useRegisterForPush() {
  const setPushToken = useMutation(api.users.setPushToken);
  return useCallback(async () => {
    const token = await getPushToken();
    if (token) {
      try {
        await setPushToken({ token });
      } catch {
        // Non-fatal — never block navigation on token storage.
      }
    }
  }, [setPushToken]);
}
