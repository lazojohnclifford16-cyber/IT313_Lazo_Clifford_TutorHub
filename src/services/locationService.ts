import * as Location from 'expo-location';

export interface Coords {
  latitude: number;
  longitude: number;
}

export type LocationPermissionResult =
  | { granted: true }
  | { granted: false; canAskAgain: boolean; message: string };

/**
 * Ask for foreground location permission. Returns a clear message when the
 * student denies access, so the screen can explain what to do next.
 */
export async function requestLocationPermission(): Promise<LocationPermissionResult> {
  const current = await Location.getForegroundPermissionsAsync();
  if (current.granted) return { granted: true };

  if (!current.canAskAgain) {
    return {
      granted: false,
      canAskAgain: false,
      message: 'Location access is turned off for TutorHub. Enable it in your device settings to check in.',
    };
  }

  const requested = await Location.requestForegroundPermissionsAsync();
  if (requested.granted) return { granted: true };

  return {
    granted: false,
    canAskAgain: requested.canAskAgain,
    message: 'Location permission is needed to verify that you are inside the tutoring room area.',
  };
}

/** Reads the current GPS position. Throws a friendly error when location is unavailable. */
export async function getCurrentCoords(): Promise<Coords> {
  try {
    const position = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.Balanced,
    });
    return {
      latitude: position.coords.latitude,
      longitude: position.coords.longitude,
    };
  } catch {
    throw new Error('Could not read your location. Make sure GPS or location services are on, then try again.');
  }
}
