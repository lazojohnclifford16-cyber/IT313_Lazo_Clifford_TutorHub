import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { LoginScreen } from '../LoginScreen';

const mockSignIn = jest.fn(async () => undefined);

jest.mock('../../hooks/useAuth', () => ({
  useAuth: () => ({
    user: null,
    initialized: true,
    signIn: mockSignIn,
    signUp: jest.fn(),
    signOut: jest.fn(),
  }),
  usingLiveBackend: false,
}));

const navigation = { navigate: jest.fn() } as never;
const route = { key: 'Login', name: 'Login' } as never;

describe('LoginScreen', () => {
  beforeEach(() => {
    mockSignIn.mockClear();
  });

  it('shows validation errors when submitted empty', async () => {
    const { getByTestId, getByText } = await render(
      <LoginScreen navigation={navigation} route={route} />,
    );

    await fireEvent.press(getByTestId('login-submit-button'));

    await waitFor(() => {
      expect(getByText('Email address is required.')).toBeTruthy();
      expect(getByText('Password is required.')).toBeTruthy();
    });
    expect(mockSignIn).not.toHaveBeenCalled();
  });

  it('shows an email format error for an invalid email', async () => {
    const { getByTestId, getByText } = await render(
      <LoginScreen navigation={navigation} route={route} />,
    );

    await fireEvent.changeText(getByTestId('login-email-input'), 'not-an-email');
    await fireEvent.changeText(getByTestId('login-password-input'), 'secret12');
    await fireEvent.press(getByTestId('login-submit-button'));

    await waitFor(() => {
      expect(getByText('Enter a valid email address.')).toBeTruthy();
    });
    expect(mockSignIn).not.toHaveBeenCalled();
  });

  it('calls signIn with trimmed email and password for valid input', async () => {
    const { getByTestId } = await render(
      <LoginScreen navigation={navigation} route={route} />,
    );

    await fireEvent.changeText(getByTestId('login-email-input'), '  student@university.edu ');
    await fireEvent.changeText(getByTestId('login-password-input'), 'secret12');
    await fireEvent.press(getByTestId('login-submit-button'));

    await waitFor(() => {
      expect(mockSignIn).toHaveBeenCalledWith({
        email: 'student@university.edu',
        password: 'secret12',
      });
    });
  });
});
