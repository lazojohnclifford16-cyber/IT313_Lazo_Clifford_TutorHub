import {
  CHECK_IN_RADIUS_METERS,
  formatDistance,
  haversineDistanceMeters,
  isWithinCheckInRadius,
} from '../distance';

describe('distance utilities', () => {
  it('uses a 200 meter check-in radius', () => {
    expect(CHECK_IN_RADIUS_METERS).toBe(200);
  });

  it('returns zero for the same point', () => {
    expect(haversineDistanceMeters(14.5995, 120.9842, 14.5995, 120.9842)).toBeCloseTo(0, 5);
  });

  it('computes a known short distance (about 111 m per 0.001 degree latitude)', () => {
    const distance = haversineDistanceMeters(14.5995, 120.9842, 14.6005, 120.9842);
    expect(distance).toBeGreaterThan(105);
    expect(distance).toBeLessThan(118);
  });

  it('accepts a position inside the 200 meter radius', () => {
    const room = { latitude: 14.5995, longitude: 120.9842 };
    const student = { latitude: 14.6005, longitude: 120.9842 }; // about 111 m away
    expect(isWithinCheckInRadius(student, room)).toBe(true);
  });

  it('rejects a position outside the 200 meter radius', () => {
    const room = { latitude: 14.5995, longitude: 120.9842 };
    const student = { latitude: 14.6045, longitude: 120.9842 }; // about 556 m away
    expect(isWithinCheckInRadius(student, room)).toBe(false);
  });

  it('formats distances in meters and kilometers', () => {
    expect(formatDistance(85)).toBe('85 m');
    expect(formatDistance(1540)).toBe('1.5 km');
  });
});
