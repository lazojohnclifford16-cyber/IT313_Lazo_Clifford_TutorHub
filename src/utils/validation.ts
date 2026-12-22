export interface LoginFormValues {
  email: string;
  password: string;
}

export interface RegisterFormValues {
  fullName: string;
  email: string;
  studentNumber: string;
  program: string;
  yearLevel: string;
  password: string;
  confirmPassword: string;
}

export interface BookingFormValues {
  studentNumber: string;
  topic: string;
}

export type FormErrors<T> = Partial<Record<keyof T, string>>;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const STUDENT_NUMBER_PATTERN = /^[A-Za-z0-9-]{5,20}$/;

export function isValidEmail(email: string): boolean {
  return EMAIL_PATTERN.test(email.trim());
}

export function validateLoginForm(values: LoginFormValues): FormErrors<LoginFormValues> {
  const errors: FormErrors<LoginFormValues> = {};
  const email = values.email.trim();

  if (!email) {
    errors.email = 'Email address is required.';
  } else if (!isValidEmail(email)) {
    errors.email = 'Enter a valid email address.';
  }

  if (!values.password) {
    errors.password = 'Password is required.';
  }

  return errors;
}

export function validateRegisterForm(
  values: RegisterFormValues,
): FormErrors<RegisterFormValues> {
  const errors: FormErrors<RegisterFormValues> = {};
  const fullName = values.fullName.trim();
  const email = values.email.trim();
  const studentNumber = values.studentNumber.trim();
  const program = values.program.trim();
  const yearLevel = values.yearLevel.trim();

  if (fullName.length < 3) {
    errors.fullName = 'Enter your full name (at least 3 characters).';
  }

  if (!email) {
    errors.email = 'Email address is required.';
  } else if (!isValidEmail(email)) {
    errors.email = 'Enter a valid email address.';
  }

  if (!studentNumber) {
    errors.studentNumber = 'Student ID number is required.';
  } else if (!STUDENT_NUMBER_PATTERN.test(studentNumber)) {
    errors.studentNumber = 'Use 5 to 20 letters, numbers or hyphens (example: 2024-00123).';
  }

  if (program.length < 2) {
    errors.program = 'Program is required (example: BS Computer Science).';
  }

  const yearNumber = Number(yearLevel);
  if (!yearLevel) {
    errors.yearLevel = 'Year level is required.';
  } else if (!Number.isInteger(yearNumber) || yearNumber < 1 || yearNumber > 6) {
    errors.yearLevel = 'Year level must be a whole number from 1 to 6.';
  }

  if (!values.password) {
    errors.password = 'Password is required.';
  } else if (values.password.length < 8) {
    errors.password = 'Password must be at least 8 characters.';
  } else if (!/[A-Za-z]/.test(values.password) || !/[0-9]/.test(values.password)) {
    errors.password = 'Password must contain at least one letter and one number.';
  }

  if (!values.confirmPassword) {
    errors.confirmPassword = 'Confirm your password.';
  } else if (values.confirmPassword !== values.password) {
    errors.confirmPassword = 'Passwords do not match.';
  }

  return errors;
}

export function validateBookingForm(
  values: BookingFormValues,
): FormErrors<BookingFormValues> {
  const errors: FormErrors<BookingFormValues> = {};
  const studentNumber = values.studentNumber.trim();
  const topic = values.topic.trim();

  if (!studentNumber) {
    errors.studentNumber = 'Student ID number is required.';
  } else if (!STUDENT_NUMBER_PATTERN.test(studentNumber)) {
    errors.studentNumber = 'Use 5 to 20 letters, numbers or hyphens (example: 2024-00123).';
  }

  if (!topic) {
    errors.topic = 'Topic is required.';
  } else if (topic.length < 5) {
    errors.topic = 'Describe your topic in at least 5 characters.';
  } else if (topic.length > 200) {
    errors.topic = 'Keep the topic under 200 characters.';
  }

  return errors;
}

export interface ProfileFormValues {
  fullName: string;
  studentNumber: string;
  program: string;
  yearLevel: string;
}

export function validateProfileForm(values: ProfileFormValues): FormErrors<ProfileFormValues> {
  const errors: FormErrors<ProfileFormValues> = {};
  const fullName = values.fullName.trim();
  const studentNumber = values.studentNumber.trim();
  const program = values.program.trim();
  const yearLevel = values.yearLevel.trim();

  if (fullName.length < 3) {
    errors.fullName = 'Enter your full name (at least 3 characters).';
  }
  if (!studentNumber) {
    errors.studentNumber = 'Student ID number is required.';
  } else if (!STUDENT_NUMBER_PATTERN.test(studentNumber)) {
    errors.studentNumber = 'Use 5 to 20 letters, numbers or hyphens (example: 2024-00123).';
  }
  if (program.length < 2) {
    errors.program = 'Program is required (example: BS Computer Science).';
  }
  const yearNumber = Number(yearLevel);
  if (!yearLevel) {
    errors.yearLevel = 'Year level is required.';
  } else if (!Number.isInteger(yearNumber) || yearNumber < 1 || yearNumber > 6) {
    errors.yearLevel = 'Year level must be a whole number from 1 to 6.';
  }
  return errors;
}

export function hasErrors<T>(errors: FormErrors<T>): boolean {
  return Object.values(errors).some(Boolean);
}
