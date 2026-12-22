export const CHECK_IN_RADIUS_METERS = 200;

const EARTH_RADIUS_METERS = 6_371_000;

function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

/** Great-circle distance in meters between two coordinates (haversine formula). */
export function haversineDistanceMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const dLat = toRadians(lat2 - lat1);
  const dLon = toRadians(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(lat1)) * Math.cos(toRadians(lat2)) * Math.sin(dLon / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_METERS * c;
}

export function isWithinCheckInRadius(
  student: { latitude: number; longitude: number },
  room: { latitude: number; longitude: number },
  radiusMeters: number = CHECK_IN_RADIUS_METERS,
): boolean {
  return (
    haversineDistanceMeters(
      student.latitude,
      student.longitude,
      room.latitude,
      room.longitude,
    ) <= radiusMeters
  );
}

export function formatDistance(meters: number): string {
  if (!Number.isFinite(meters)) return 'Unknown distance';
  if (meters < 1000) return `${Math.round(meters)} m`;
  return `${(meters / 1000).toFixed(1)} km`;
}
