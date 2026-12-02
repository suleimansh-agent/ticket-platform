import { field, type FormBody, type FormErrors } from './forms.ts'

export interface SignupValues {
  name: string
  email: string
}
export interface LoginValues {
  email: string
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
export const MIN_PASSWORD_LENGTH = 8

function checkEmail(email: string, errors: FormErrors) {
  if (!email) errors.email = 'Enter your email address.'
  else if (email.length > 254 || !EMAIL_PATTERN.test(email)) errors.email = 'Enter a valid email address.'
}

/** Reads and checks the sign-up form. The password is never sent back to the form. */
export function readSignupForm(body: FormBody) {
  const values: SignupValues = { name: field(body, 'name'), email: field(body, 'email').toLowerCase() }
  // Passwords are not trimmed: spaces are allowed and count.
  const password = typeof body.password === 'string' ? body.password : ''
  const errors: FormErrors = {}
  if (!values.name) errors.name = 'Enter your name or your organization’s name.'
  else if (values.name.length > 100) errors.name = 'Keep the name under 100 characters.'
  checkEmail(values.email, errors)
  if (password.length < MIN_PASSWORD_LENGTH) errors.password = `Use at least ${MIN_PASSWORD_LENGTH} characters.`
  else if (password.length > 200) errors.password = 'Use at most 200 characters.'
  return { values, password, errors }
}

export function readLoginForm(body: FormBody) {
  const values: LoginValues = { email: field(body, 'email').toLowerCase() }
  const password = typeof body.password === 'string' ? body.password : ''
  const errors: FormErrors = {}
  checkEmail(values.email, errors)
  if (!password) errors.password = 'Enter your password.'
  return { values, password, errors }
}
