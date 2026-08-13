/**
 * Utility for mobile haptic feedback using Web Vibration API.
 */
export const triggerHaptic = (duration = 15) => {
  if (typeof window !== 'undefined' && 'navigator' in window && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(duration);
    } catch {
      // Ignored if unsupported
    }
  }
};

export const triggerHapticSuccess = () => {
  if (typeof window !== 'undefined' && 'navigator' in window && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate([20, 40, 20]);
    } catch {
      // Ignored
    }
  }
};

export const triggerHapticError = () => {
  if (typeof window !== 'undefined' && 'navigator' in window && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate([40, 50, 40]);
    } catch {
      // Ignored
    }
  }
};
