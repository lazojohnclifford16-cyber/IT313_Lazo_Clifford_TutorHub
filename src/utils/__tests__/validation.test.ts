import {
  hasErrors,
  isValidEmail,
  validateBookingForm,
  validateLoginForm,
  validateProfileForm,
  validateRegisterForm,
} from '../validation';

describe('validation utilities', () => {
  describe('isValidEmail', () => {
    it('accepts a normal school email', () => {
      expect(isValidEmail('student@university.edu')).toBe(true);
    });

    it('rejects an email without a domain dot', () => {
      expect(isValidEmail('student@university')).toBe(false);
    });
  });

  describe('validateLoginForm', () => {
    it('requires email and password', () => {
      const errors = validateLoginForm({ email: '', password: '' });
      expect(errors.email).toBe('Email address is required.');
      expect(errors.password).toBe('Password is required.');
      expect(hasErrors(errors)).toBe(true);
    });

    it('rejects an invalid email format', () => {
      const errors = validateLoginForm({ email: 'not-an-email', password: 'secret12' });
      expect(errors.email).toBe('Enter a valid email address.');
    });

    it('passes with valid values', () => {
      const errors = validateLoginForm({ email: 'student@university.edu', password: 'secret12' });
      expect(hasErrors(errors)).toBe(false);
    });
  });

  describe('validateRegisterForm', () => {
    const valid = {
      fullName: 'Juan Dela Cruz',
      email: 'juan@university.edu',
      studentNumber: '2024-00123',
      program: 'BS Computer Science',
      yearLevel: '2',
      password: 'tutorhub123',
      confirmPassword: 'tutorhub123',
    };

    it('passes with valid values', () => {
      expect(hasErrors(validateRegisterForm(valid))).toBe(false);
    });

    it('rejects short passwords without numbers', () => {
      const errors = validateRegisterForm({ ...valid, password: 'abcdefgh', confirmPassword: 'abcdefgh' });
      expect(errors.password).toBe('Password must contain at least one letter and one number.');
    });

    it('rejects mismatched passwords', () => {
      const errors = validateRegisterForm({ ...valid, confirmPassword: 'different1' });
      expect(errors.confirmPassword).toBe('Passwords do not match.');
    });

    it('rejects an invalid student number', () => {
      const errors = validateRegisterForm({ ...valid, studentNumber: '12' });
      expect(errors.studentNumber).toBeDefined();
    });

    it('rejects a year level outside 1 to 6', () => {
      const errors = validateRegisterForm({ ...valid, yearLevel: '7' });
      expect(errors.yearLevel).toBe('Year level must be a whole number from 1 to 6.');
    });
  });

  describe('validateBookingForm', () => {
    it('requires both student ID and topic', () => {
      const errors = validateBookingForm({ studentNumber: '', topic: '' });
      expect(errors.studentNumber).toBe('Student ID number is required.');
      expect(errors.topic).toBe('Topic is required.');
    });

    it('rejects a topic shorter than 5 characters', () => {
      const errors = validateBookingForm({ studentNumber: '2024-00123', topic: 'math' });
      expect(errors.topic).toBe('Describe your topic in at least 5 characters.');
    });

    it('passes with a valid student number and topic', () => {
      const errors = validateBookingForm({
        studentNumber: '2024-00123',
        topic: 'Derivatives of trigonometric functions',
      });
      expect(hasErrors(errors)).toBe(false);
    });
  });

  describe('validateProfileForm', () => {
    it('passes with valid profile values', () => {
      expect(
        hasErrors(
          validateProfileForm({
            fullName: 'Juan Dela Cruz',
            studentNumber: '2024-00123',
            program: 'BS Computer Science',
            yearLevel: '2',
          }),
        ),
      ).toBe(false);
    });

    it('flags an empty full name', () => {
      const errors = validateProfileForm({
        fullName: ' ',
        studentNumber: '2024-00123',
        program: 'BS Computer Science',
        yearLevel: '2',
      });
      expect(errors.fullName).toBeDefined();
    });
  });
});
