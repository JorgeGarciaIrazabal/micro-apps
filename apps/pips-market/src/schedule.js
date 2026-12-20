export const roundSize = 5
export const total = 3 * roundSize
export const legacyTotal = 4 * roundSize

// A saved day that has already reached the old market keeps its original route.
export const dailyTotal = game => game.dailyTotal ?? legacyTotal
