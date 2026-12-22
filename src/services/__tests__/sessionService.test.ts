import { createSampleSessions } from '../../data/sampleSessions';
import { filterSessions } from '../sessionService';

describe('sample sessions', () => {
  it('creates eight sessions', () => {
    expect(createSampleSessions()).toHaveLength(8);
  });

  it('creates sessions with unique ids and valid time ranges', () => {
    const sessions = createSampleSessions();
    expect(new Set(sessions.map((session) => session.id)).size).toBe(8);
    for (const session of sessions) {
      expect(new Date(session.schedule_end).getTime()).toBeGreaterThan(
        new Date(session.schedule_start).getTime(),
      );
      expect(session.enrolled).toBeLessThanOrEqual(session.capacity);
    }
  });
});

describe('filterSessions', () => {
  const sessions = createSampleSessions();

  it('returns all sessions with the default filter', () => {
    expect(filterSessions(sessions, {})).toHaveLength(8);
  });

  it('filters by category', () => {
    const math = filterSessions(sessions, { category: 'Mathematics' });
    expect(math).toHaveLength(2);
    expect(math.every((session) => session.category === 'Mathematics')).toBe(true);
  });

  it('searches by subject', () => {
    const result = filterSessions(sessions, { search: 'calculus' });
    expect(result.length).toBeGreaterThan(0);
    expect(result.every((session) => session.subject.toLowerCase().includes('calculus'))).toBe(true);
  });

  it('searches by tutor name (case-insensitive)', () => {
    const result = filterSessions(sessions, { search: 'MIGUEL' });
    expect(result.length).toBe(2);
    expect(result.every((session) => session.tutor_name === 'Miguel Santos')).toBe(true);
  });

  it('combines search and category', () => {
    const result = filterSessions(sessions, { search: 'miguel', category: 'Mathematics' });
    expect(result).toHaveLength(2);
    const none = filterSessions(sessions, { search: 'miguel', category: 'Science' });
    expect(none).toHaveLength(0);
  });
});
