import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { createSampleSessions } from '../../data/sampleSessions';
import { SessionCard } from '../SessionCard';

describe('SessionCard', () => {
  const session = createSampleSessions()[0];

  it('shows session title, tutor, category and seats left', async () => {
    const { getByText } = await render(<SessionCard session={session} onPress={jest.fn()} />);
    expect(getByText(session.title)).toBeTruthy();
    expect(getByText(session.tutor_name)).toBeTruthy();
    expect(getByText(session.category)).toBeTruthy();
    const left = session.capacity - session.enrolled;
    expect(getByText(`${left} seats left`)).toBeTruthy();
  });

  it('calls onPress with the session when tapped', async () => {
    const onPress = jest.fn();
    const { getByTestId } = await render(<SessionCard session={session} onPress={onPress} />);
    await fireEvent.press(getByTestId(`session-card-${session.id}`));
    expect(onPress).toHaveBeenCalledWith(session);
  });

  it('shows the booked badge only when booked', async () => {
    const { queryByText, rerender } = await render(
      <SessionCard session={session} onPress={jest.fn()} />,
    );
    expect(queryByText('Booked')).toBeNull();

    await rerender(<SessionCard session={session} onPress={jest.fn()} isBooked />);
    expect(queryByText('Booked')).toBeTruthy();
  });

  it('shows "Session full" when there are no seats left', async () => {
    const fullSession = { ...session, enrolled: session.capacity };
    const { getByText } = await render(<SessionCard session={fullSession} onPress={jest.fn()} />);
    expect(getByText('Session full')).toBeTruthy();
  });
});
