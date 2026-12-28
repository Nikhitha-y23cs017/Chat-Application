import { isValidObjectId } from 'mongoose';

export class AppError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
export const text = (value, label, max, min = 1) => {
  const v = typeof value === 'string' ? value.trim() : '';
  if (v.length < min || v.length > max) throw new AppError(422, `${label} must be ${min} to ${max} characters.`);
  return v;
};
export const id = (value) => {
  if (typeof value !== 'string' || value.length !== 24 || !isValidObjectId(value)) throw new AppError(400, 'Invalid ID.');
  return value;
};
export const image = (value = '') => {
  if (value !== '' && !(typeof value === 'string' && value.length <= 60000 && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(value))) {
    throw new AppError(422, 'Invalid profile photo.');
  }
  return value;
};
