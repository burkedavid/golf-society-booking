/**
 * Dress code for the meal / clubhouse after an outing.
 * Stored as the label text on Outing.dressCode (null = not specified, shown nowhere),
 * so new options can be added here without a schema change.
 */
export const DRESS_CODE_OPTIONS = ['Smart golf attire', 'Jacket and tie'] as const

/** Select sentinel for "no dress code" (Radix Select cannot use an empty string value). */
export const DRESS_CODE_NONE = 'none'
