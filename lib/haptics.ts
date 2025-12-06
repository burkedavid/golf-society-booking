/**
 * Haptic Feedback Utilities for iOS and Android
 * Provides vibration feedback for touch interactions
 */

export type HapticFeedbackType = 'light' | 'medium' | 'heavy' | 'success' | 'warning' | 'error'

/**
 * Trigger haptic feedback if supported by the device
 * @param type - The type of haptic feedback to trigger
 */
export function triggerHaptic(type: HapticFeedbackType = 'light') {
  // Check if the device supports vibration
  if (!('vibrate' in navigator)) {
    return
  }

  // Haptic patterns for different feedback types
  const patterns: Record<HapticFeedbackType, number | number[]> = {
    light: 10,        // Quick tap
    medium: 20,       // Standard tap
    heavy: 30,        // Strong tap
    success: [10, 50, 10],  // Double tap for success
    warning: [20, 100, 20], // Warning pattern
    error: [30, 100, 30, 100, 30], // Error shake pattern
  }

  try {
    navigator.vibrate(patterns[type])
  } catch (error) {
    // Silently fail if vibration is not supported
    console.debug('Haptic feedback not supported:', error)
  }
}

/**
 * Hook for adding haptic feedback to button clicks
 */
export function useHapticFeedback(type: HapticFeedbackType = 'light') {
  return () => triggerHaptic(type)
}
