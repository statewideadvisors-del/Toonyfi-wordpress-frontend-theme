import { run } from './operations.js';

export const artworkImages = Object.freeze({ Caricature: '/assets/home-style-caricature.webp', 'Bobble Head': '/assets/home-style-bobble-head.webp' });

export const isReference = (value) => typeof value === 'string' && /^[\w-]{1,96}$/.test(value);

export function perform(operation, input, signal) {
  const deadline = AbortSignal.timeout(2800);
  return run(operation, input, signal ? AbortSignal.any([signal, deadline]) : deadline);
}

export function recoveryMessage(error, activity) {
  if (error?.name === 'TimeoutError') return `${activity} took too long. Try again.`;
  if (!navigator.onLine) return `You’re offline. Reconnect and retry ${activity.toLowerCase()}.`;
  return `${activity} is temporarily unavailable. Try again.`;
}
