/**
 * PRODUCTION-SAFE COURSE SYNC SCRIPT
 *
 * This script ONLY updates Course and Tee tables.
 * It will NOT touch any other data (users, bookings, outings, etc.)
 *
 * Usage: node scripts/sync-courses-production.cjs
 *
 * What it does:
 * - Creates courses that don't exist
 * - Updates courses that do exist (name, location)
 * - Creates tees that don't exist
 * - Updates tees that do exist (ratings, holes, etc.)
 * - Uses a transaction - if anything fails, nothing changes
 */

const { PrismaClient } = require('@prisma/client')

const prisma = new PrismaClient()

// =============================================================================
// COURSE DATA - This is the source of truth
// =============================================================================

const courses = [
  {
    name: "Aberdour Golf Club",
    location: "Aberdour, Fife, Scotland",
    tees: [
      {
        name: "White",
        colour: "#FFFFFF",
        gender: "mens",
        courseRating: 66.6,
        slopeRating: 120,
        par: 67,
        holes: [
          { hole: 1, par: 3, strokeIndex: 10, yards: 160 },
          { hole: 2, par: 3, strokeIndex: 6, yards: 159 },
          { hole: 3, par: 4, strokeIndex: 4, yards: 347 },
          { hole: 4, par: 4, strokeIndex: 12, yards: 283 },
          { hole: 5, par: 4, strokeIndex: 16, yards: 338 },
          { hole: 6, par: 3, strokeIndex: 14, yards: 162 },
          { hole: 7, par: 4, strokeIndex: 18, yards: 247 },
          { hole: 8, par: 4, strokeIndex: 8, yards: 357 },
          { hole: 9, par: 4, strokeIndex: 2, yards: 367 },
          { hole: 10, par: 3, strokeIndex: 11, yards: 163 },
          { hole: 11, par: 4, strokeIndex: 1, yards: 457 },
          { hole: 12, par: 4, strokeIndex: 5, yards: 392 },
          { hole: 13, par: 5, strokeIndex: 7, yards: 524 },
          { hole: 14, par: 4, strokeIndex: 17, yards: 315 },
          { hole: 15, par: 3, strokeIndex: 13, yards: 168 },
          { hole: 16, par: 4, strokeIndex: 3, yards: 452 },
          { hole: 17, par: 4, strokeIndex: 15, yards: 360 },
          { hole: 18, par: 3, strokeIndex: 9, yards: 196 }
        ]
      },
      {
        name: "Yellow",
        colour: "#FFD700",
        gender: "mens",
        courseRating: 65.1,
        slopeRating: 118,
        par: 67,
        holes: [
          { hole: 1, par: 3, strokeIndex: 10, yards: 155 },
          { hole: 2, par: 3, strokeIndex: 6, yards: 155 },
          { hole: 3, par: 4, strokeIndex: 4, yards: 308 },
          { hole: 4, par: 4, strokeIndex: 12, yards: 274 },
          { hole: 5, par: 4, strokeIndex: 16, yards: 319 },
          { hole: 6, par: 3, strokeIndex: 14, yards: 148 },
          { hole: 7, par: 4, strokeIndex: 18, yards: 232 },
          { hole: 8, par: 4, strokeIndex: 8, yards: 338 },
          { hole: 9, par: 4, strokeIndex: 2, yards: 351 },
          { hole: 10, par: 3, strokeIndex: 11, yards: 153 },
          { hole: 11, par: 4, strokeIndex: 1, yards: 432 },
          { hole: 12, par: 4, strokeIndex: 5, yards: 372 },
          { hole: 13, par: 5, strokeIndex: 7, yards: 499 },
          { hole: 14, par: 4, strokeIndex: 17, yards: 295 },
          { hole: 15, par: 3, strokeIndex: 13, yards: 154 },
          { hole: 16, par: 4, strokeIndex: 3, yards: 427 },
          { hole: 17, par: 4, strokeIndex: 15, yards: 341 },
          { hole: 18, par: 3, strokeIndex: 9, yards: 178 }
        ]
      }
    ]
  },

  {
    name: "Glenbervie Golf Club",
    location: "Larbert, Falkirk, Scotland",
    tees: [
      {
        name: "White",
        colour: "#FFFFFF",
        gender: "mens",
        courseRating: 71.1,
        slopeRating: 130,
        par: 71,
        holes: [
          { hole: 1, par: 4, strokeIndex: 11, yards: 360 },
          { hole: 2, par: 5, strokeIndex: 5, yards: 533 },
          { hole: 3, par: 4, strokeIndex: 15, yards: 326 },
          { hole: 4, par: 3, strokeIndex: 17, yards: 152 },
          { hole: 5, par: 4, strokeIndex: 9, yards: 390 },
          { hole: 6, par: 4, strokeIndex: 3, yards: 404 },
          { hole: 7, par: 3, strokeIndex: 7, yards: 211 },
          { hole: 8, par: 4, strokeIndex: 13, yards: 347 },
          { hole: 9, par: 4, strokeIndex: 1, yards: 435 },
          { hole: 10, par: 3, strokeIndex: 12, yards: 167 },
          { hole: 11, par: 4, strokeIndex: 18, yards: 335 },
          { hole: 12, par: 4, strokeIndex: 2, yards: 423 },
          { hole: 13, par: 3, strokeIndex: 8, yards: 196 },
          { hole: 14, par: 4, strokeIndex: 4, yards: 409 },
          { hole: 15, par: 5, strokeIndex: 16, yards: 507 },
          { hole: 16, par: 4, strokeIndex: 10, yards: 374 },
          { hole: 17, par: 5, strokeIndex: 14, yards: 501 },
          { hole: 18, par: 4, strokeIndex: 6, yards: 368 }
        ]
      },
      {
        name: "Yellow",
        colour: "#FFD700",
        gender: "mens",
        courseRating: 69.3,
        slopeRating: 126,
        par: 71,
        holes: [
          { hole: 1, par: 4, strokeIndex: 11, yards: 355 },
          { hole: 2, par: 5, strokeIndex: 5, yards: 491 },
          { hole: 3, par: 4, strokeIndex: 15, yards: 319 },
          { hole: 4, par: 3, strokeIndex: 17, yards: 147 },
          { hole: 5, par: 4, strokeIndex: 9, yards: 360 },
          { hole: 6, par: 4, strokeIndex: 3, yards: 375 },
          { hole: 7, par: 3, strokeIndex: 7, yards: 182 },
          { hole: 8, par: 4, strokeIndex: 13, yards: 320 },
          { hole: 9, par: 4, strokeIndex: 1, yards: 424 },
          { hole: 10, par: 3, strokeIndex: 12, yards: 163 },
          { hole: 11, par: 4, strokeIndex: 18, yards: 292 },
          { hole: 12, par: 4, strokeIndex: 2, yards: 402 },
          { hole: 13, par: 3, strokeIndex: 8, yards: 171 },
          { hole: 14, par: 4, strokeIndex: 4, yards: 380 },
          { hole: 15, par: 5, strokeIndex: 16, yards: 475 },
          { hole: 16, par: 4, strokeIndex: 10, yards: 358 },
          { hole: 17, par: 5, strokeIndex: 14, yards: 496 },
          { hole: 18, par: 4, strokeIndex: 6, yards: 336 }
        ]
      }
    ]
  },

  {
    name: "West Kilbride Golf Club",
    location: "Seamill, North Ayrshire, Scotland",
    tees: [
      {
        name: "Blue",
        colour: "#0000FF",
        gender: "mens",
        courseRating: 71.3,
        slopeRating: 124,
        par: 71,
        holes: [
          { hole: 1, par: 4, strokeIndex: 12, yards: 335 },
          { hole: 2, par: 4, strokeIndex: 6, yards: 347 },
          { hole: 3, par: 5, strokeIndex: 10, yards: 520 },
          { hole: 4, par: 3, strokeIndex: 18, yards: 178 },
          { hole: 5, par: 4, strokeIndex: 2, yards: 392 },
          { hole: 6, par: 4, strokeIndex: 14, yards: 371 },
          { hole: 7, par: 5, strokeIndex: 8, yards: 556 },
          { hole: 8, par: 4, strokeIndex: 4, yards: 418 },
          { hole: 9, par: 3, strokeIndex: 16, yards: 187 },
          { hole: 10, par: 4, strokeIndex: 3, yards: 433 },
          { hole: 11, par: 4, strokeIndex: 17, yards: 255 },
          { hole: 12, par: 3, strokeIndex: 13, yards: 172 },
          { hole: 13, par: 4, strokeIndex: 1, yards: 428 },
          { hole: 14, par: 4, strokeIndex: 15, yards: 319 },
          { hole: 15, par: 4, strokeIndex: 7, yards: 440 },
          { hole: 16, par: 4, strokeIndex: 11, yards: 355 },
          { hole: 17, par: 4, strokeIndex: 5, yards: 438 },
          { hole: 18, par: 4, strokeIndex: 9, yards: 379 }
        ]
      },
      {
        name: "White",
        colour: "#FFFFFF",
        gender: "mens",
        courseRating: 69.7,
        slopeRating: 120,
        par: 71,
        holes: [
          { hole: 1, par: 4, strokeIndex: 12, yards: 326 },
          { hole: 2, par: 4, strokeIndex: 6, yards: 341 },
          { hole: 3, par: 5, strokeIndex: 10, yards: 479 },
          { hole: 4, par: 3, strokeIndex: 18, yards: 163 },
          { hole: 5, par: 4, strokeIndex: 2, yards: 384 },
          { hole: 6, par: 4, strokeIndex: 14, yards: 345 },
          { hole: 7, par: 5, strokeIndex: 8, yards: 527 },
          { hole: 8, par: 4, strokeIndex: 4, yards: 390 },
          { hole: 9, par: 3, strokeIndex: 16, yards: 179 },
          { hole: 10, par: 4, strokeIndex: 3, yards: 368 },
          { hole: 11, par: 4, strokeIndex: 17, yards: 253 },
          { hole: 12, par: 3, strokeIndex: 13, yards: 162 },
          { hole: 13, par: 4, strokeIndex: 1, yards: 406 },
          { hole: 14, par: 4, strokeIndex: 15, yards: 305 },
          { hole: 15, par: 4, strokeIndex: 7, yards: 392 },
          { hole: 16, par: 4, strokeIndex: 11, yards: 324 },
          { hole: 17, par: 4, strokeIndex: 5, yards: 431 },
          { hole: 18, par: 4, strokeIndex: 9, yards: 371 }
        ]
      }
    ]
  },

  {
    name: "Kilmarnock Barassie Golf Club",
    location: "Barassie, Troon, Ayrshire, Scotland",
    tees: [
      {
        name: "White",
        colour: "#FFFFFF",
        gender: "mens",
        courseRating: 73.8,
        slopeRating: 138,
        par: 72,
        holes: [
          { hole: 1, par: 5, strokeIndex: 13, yards: 512 },
          { hole: 2, par: 4, strokeIndex: 5, yards: 395 },
          { hole: 3, par: 4, strokeIndex: 3, yards: 430 },
          { hole: 4, par: 3, strokeIndex: 15, yards: 167 },
          { hole: 5, par: 4, strokeIndex: 11, yards: 367 },
          { hole: 6, par: 4, strokeIndex: 1, yards: 436 },
          { hole: 7, par: 5, strokeIndex: 7, yards: 539 },
          { hole: 8, par: 4, strokeIndex: 9, yards: 388 },
          { hole: 9, par: 4, strokeIndex: 17, yards: 355 },
          { hole: 10, par: 4, strokeIndex: 8, yards: 379 },
          { hole: 11, par: 4, strokeIndex: 4, yards: 443 },
          { hole: 12, par: 3, strokeIndex: 16, yards: 147 },
          { hole: 13, par: 4, strokeIndex: 14, yards: 380 },
          { hole: 14, par: 3, strokeIndex: 18, yards: 184 },
          { hole: 15, par: 4, strokeIndex: 2, yards: 428 },
          { hole: 16, par: 5, strokeIndex: 12, yards: 491 },
          { hole: 17, par: 4, strokeIndex: 6, yards: 406 },
          { hole: 18, par: 4, strokeIndex: 10, yards: 376 }
        ]
      },
      {
        name: "Yellow",
        colour: "#FFD700",
        gender: "mens",
        courseRating: 72.1,
        slopeRating: 135,
        par: 72,
        holes: [
          { hole: 1, par: 5, strokeIndex: 13, yards: 498 },
          { hole: 2, par: 4, strokeIndex: 5, yards: 378 },
          { hole: 3, par: 4, strokeIndex: 3, yards: 405 },
          { hole: 4, par: 3, strokeIndex: 15, yards: 155 },
          { hole: 5, par: 4, strokeIndex: 11, yards: 348 },
          { hole: 6, par: 4, strokeIndex: 1, yards: 412 },
          { hole: 7, par: 5, strokeIndex: 7, yards: 510 },
          { hole: 8, par: 4, strokeIndex: 9, yards: 365 },
          { hole: 9, par: 4, strokeIndex: 17, yards: 336 },
          { hole: 10, par: 4, strokeIndex: 8, yards: 358 },
          { hole: 11, par: 4, strokeIndex: 4, yards: 418 },
          { hole: 12, par: 3, strokeIndex: 16, yards: 135 },
          { hole: 13, par: 4, strokeIndex: 14, yards: 358 },
          { hole: 14, par: 3, strokeIndex: 18, yards: 168 },
          { hole: 15, par: 4, strokeIndex: 2, yards: 405 },
          { hole: 16, par: 5, strokeIndex: 12, yards: 465 },
          { hole: 17, par: 4, strokeIndex: 6, yards: 385 },
          { hole: 18, par: 4, strokeIndex: 10, yards: 355 }
        ]
      }
    ]
  },

  {
    name: "Dundonald Links",
    location: "Gailes, Irvine, Ayrshire, Scotland",
    tees: [
      {
        name: "White",
        colour: "#FFFFFF",
        gender: "mens",
        courseRating: 72.2,
        slopeRating: 130,
        par: 72,
        holes: [
          { hole: 1, par: 4, strokeIndex: 4, yards: 420 },
          { hole: 2, par: 4, strokeIndex: 12, yards: 374 },
          { hole: 3, par: 5, strokeIndex: 6, yards: 516 },
          { hole: 4, par: 3, strokeIndex: 14, yards: 172 },
          { hole: 5, par: 5, strokeIndex: 8, yards: 521 },
          { hole: 6, par: 3, strokeIndex: 18, yards: 139 },
          { hole: 7, par: 4, strokeIndex: 16, yards: 382 },
          { hole: 8, par: 4, strokeIndex: 10, yards: 346 },
          { hole: 9, par: 4, strokeIndex: 2, yards: 354 },
          { hole: 10, par: 4, strokeIndex: 3, yards: 374 },
          { hole: 11, par: 3, strokeIndex: 17, yards: 118 },
          { hole: 12, par: 4, strokeIndex: 15, yards: 337 },
          { hole: 13, par: 4, strokeIndex: 9, yards: 372 },
          { hole: 14, par: 5, strokeIndex: 13, yards: 506 },
          { hole: 15, par: 3, strokeIndex: 11, yards: 169 },
          { hole: 16, par: 4, strokeIndex: 1, yards: 407 },
          { hole: 17, par: 4, strokeIndex: 7, yards: 397 },
          { hole: 18, par: 5, strokeIndex: 5, yards: 518 }
        ]
      },
      {
        name: "Blue",
        colour: "#0000FF",
        gender: "mens",
        courseRating: 74.0,
        slopeRating: 135,
        par: 72,
        holes: [
          { hole: 1, par: 4, strokeIndex: 4, yards: 434 },
          { hole: 2, par: 4, strokeIndex: 12, yards: 383 },
          { hole: 3, par: 5, strokeIndex: 6, yards: 547 },
          { hole: 4, par: 3, strokeIndex: 14, yards: 207 },
          { hole: 5, par: 5, strokeIndex: 8, yards: 541 },
          { hole: 6, par: 3, strokeIndex: 18, yards: 150 },
          { hole: 7, par: 4, strokeIndex: 16, yards: 391 },
          { hole: 8, par: 4, strokeIndex: 10, yards: 386 },
          { hole: 9, par: 4, strokeIndex: 2, yards: 384 },
          { hole: 10, par: 4, strokeIndex: 3, yards: 432 },
          { hole: 11, par: 3, strokeIndex: 17, yards: 123 },
          { hole: 12, par: 4, strokeIndex: 15, yards: 344 },
          { hole: 13, par: 4, strokeIndex: 9, yards: 382 },
          { hole: 14, par: 5, strokeIndex: 13, yards: 515 },
          { hole: 15, par: 3, strokeIndex: 11, yards: 192 },
          { hole: 16, par: 4, strokeIndex: 1, yards: 467 },
          { hole: 17, par: 4, strokeIndex: 7, yards: 404 },
          { hole: 18, par: 5, strokeIndex: 5, yards: 549 }
        ]
      }
    ]
  },

  {
    name: "Cowglen Golf Club",
    location: "Glasgow, Scotland",
    tees: [
      {
        name: "White",
        colour: "#FFFFFF",
        gender: "mens",
        courseRating: 70.3,
        slopeRating: 132,
        par: 70,
        holes: [
          { hole: 1, par: 4, strokeIndex: 3, yards: 420 },
          { hole: 2, par: 4, strokeIndex: 13, yards: 325 },
          { hole: 3, par: 4, strokeIndex: 9, yards: 354 },
          { hole: 4, par: 4, strokeIndex: 7, yards: 344 },
          { hole: 5, par: 3, strokeIndex: 17, yards: 142 },
          { hole: 6, par: 4, strokeIndex: 1, yards: 447 },
          { hole: 7, par: 4, strokeIndex: 5, yards: 392 },
          { hole: 8, par: 5, strokeIndex: 15, yards: 508 },
          { hole: 9, par: 3, strokeIndex: 11, yards: 145 },
          { hole: 10, par: 4, strokeIndex: 6, yards: 344 },
          { hole: 11, par: 4, strokeIndex: 10, yards: 368 },
          { hole: 12, par: 3, strokeIndex: 12, yards: 194 },
          { hole: 13, par: 4, strokeIndex: 2, yards: 360 },
          { hole: 14, par: 5, strokeIndex: 18, yards: 494 },
          { hole: 15, par: 4, strokeIndex: 16, yards: 298 },
          { hole: 16, par: 3, strokeIndex: 14, yards: 168 },
          { hole: 17, par: 4, strokeIndex: 8, yards: 394 },
          { hole: 18, par: 4, strokeIndex: 4, yards: 408 }
        ]
      },
      {
        name: "Yellow",
        colour: "#FFD700",
        gender: "mens",
        courseRating: 69.3,
        slopeRating: 128,
        par: 70,
        holes: [
          { hole: 1, par: 4, strokeIndex: 3, yards: 420 },
          { hole: 2, par: 4, strokeIndex: 13, yards: 319 },
          { hole: 3, par: 4, strokeIndex: 9, yards: 346 },
          { hole: 4, par: 4, strokeIndex: 7, yards: 337 },
          { hole: 5, par: 3, strokeIndex: 17, yards: 136 },
          { hole: 6, par: 4, strokeIndex: 1, yards: 435 },
          { hole: 7, par: 4, strokeIndex: 5, yards: 375 },
          { hole: 8, par: 5, strokeIndex: 15, yards: 489 },
          { hole: 9, par: 3, strokeIndex: 11, yards: 145 },
          { hole: 10, par: 4, strokeIndex: 6, yards: 333 },
          { hole: 11, par: 4, strokeIndex: 10, yards: 361 },
          { hole: 12, par: 3, strokeIndex: 12, yards: 176 },
          { hole: 13, par: 4, strokeIndex: 2, yards: 303 },
          { hole: 14, par: 5, strokeIndex: 18, yards: 480 },
          { hole: 15, par: 4, strokeIndex: 16, yards: 287 },
          { hole: 16, par: 3, strokeIndex: 14, yards: 157 },
          { hole: 17, par: 4, strokeIndex: 8, yards: 371 },
          { hole: 18, par: 4, strokeIndex: 4, yards: 397 }
        ]
      }
    ]
  },

  {
    name: "The Carrick at Cameron House",
    location: "Alexandria, Loch Lomond, Scotland",
    tees: [
      {
        name: "Black",
        colour: "#000000",
        gender: "mens",
        courseRating: 74.0,
        slopeRating: 131,
        par: 71,
        holes: [
          { hole: 1, par: 4, strokeIndex: 12, yards: 429 },
          { hole: 2, par: 3, strokeIndex: 18, yards: 174 },
          { hole: 3, par: 4, strokeIndex: 6, yards: 428 },
          { hole: 4, par: 4, strokeIndex: 4, yards: 409 },
          { hole: 5, par: 5, strokeIndex: 14, yards: 548 },
          { hole: 6, par: 3, strokeIndex: 16, yards: 172 },
          { hole: 7, par: 4, strokeIndex: 8, yards: 455 },
          { hole: 8, par: 5, strokeIndex: 2, yards: 611 },
          { hole: 9, par: 4, strokeIndex: 10, yards: 437 },
          { hole: 10, par: 4, strokeIndex: 13, yards: 394 },
          { hole: 11, par: 5, strokeIndex: 1, yards: 581 },
          { hole: 12, par: 3, strokeIndex: 5, yards: 231 },
          { hole: 13, par: 4, strokeIndex: 9, yards: 449 },
          { hole: 14, par: 3, strokeIndex: 17, yards: 199 },
          { hole: 15, par: 5, strokeIndex: 3, yards: 546 },
          { hole: 16, par: 3, strokeIndex: 15, yards: 172 },
          { hole: 17, par: 4, strokeIndex: 11, yards: 425 },
          { hole: 18, par: 4, strokeIndex: 7, yards: 422 }
        ]
      },
      {
        name: "White",
        colour: "#FFFFFF",
        gender: "mens",
        courseRating: 72.4,
        slopeRating: 127,
        par: 71,
        holes: [
          { hole: 1, par: 4, strokeIndex: 12, yards: 407 },
          { hole: 2, par: 3, strokeIndex: 18, yards: 161 },
          { hole: 3, par: 4, strokeIndex: 6, yards: 410 },
          { hole: 4, par: 4, strokeIndex: 4, yards: 382 },
          { hole: 5, par: 5, strokeIndex: 14, yards: 524 },
          { hole: 6, par: 3, strokeIndex: 16, yards: 152 },
          { hole: 7, par: 4, strokeIndex: 8, yards: 432 },
          { hole: 8, par: 5, strokeIndex: 2, yards: 588 },
          { hole: 9, par: 4, strokeIndex: 10, yards: 413 },
          { hole: 10, par: 4, strokeIndex: 13, yards: 375 },
          { hole: 11, par: 5, strokeIndex: 1, yards: 559 },
          { hole: 12, par: 3, strokeIndex: 5, yards: 208 },
          { hole: 13, par: 4, strokeIndex: 9, yards: 432 },
          { hole: 14, par: 3, strokeIndex: 17, yards: 190 },
          { hole: 15, par: 5, strokeIndex: 3, yards: 531 },
          { hole: 16, par: 3, strokeIndex: 15, yards: 151 },
          { hole: 17, par: 4, strokeIndex: 11, yards: 407 },
          { hole: 18, par: 4, strokeIndex: 7, yards: 407 }
        ]
      },
      {
        name: "Yellow",
        colour: "#FFD700",
        gender: "mens",
        courseRating: 70.3,
        slopeRating: 122,
        par: 71,
        holes: [
          { hole: 1, par: 4, strokeIndex: 12, yards: 378 },
          { hole: 2, par: 3, strokeIndex: 18, yards: 138 },
          { hole: 3, par: 4, strokeIndex: 6, yards: 383 },
          { hole: 4, par: 4, strokeIndex: 4, yards: 352 },
          { hole: 5, par: 5, strokeIndex: 14, yards: 498 },
          { hole: 6, par: 3, strokeIndex: 16, yards: 142 },
          { hole: 7, par: 4, strokeIndex: 8, yards: 398 },
          { hole: 8, par: 5, strokeIndex: 2, yards: 557 },
          { hole: 9, par: 4, strokeIndex: 10, yards: 383 },
          { hole: 10, par: 4, strokeIndex: 13, yards: 350 },
          { hole: 11, par: 5, strokeIndex: 1, yards: 531 },
          { hole: 12, par: 3, strokeIndex: 5, yards: 175 },
          { hole: 13, par: 4, strokeIndex: 9, yards: 406 },
          { hole: 14, par: 3, strokeIndex: 17, yards: 184 },
          { hole: 15, par: 5, strokeIndex: 3, yards: 498 },
          { hole: 16, par: 3, strokeIndex: 15, yards: 132 },
          { hole: 17, par: 4, strokeIndex: 11, yards: 381 },
          { hole: 18, par: 4, strokeIndex: 7, yards: 379 }
        ]
      }
    ]
  },

  {
    name: "The Kittocks Course",
    location: "Fairmont St Andrews, Fife, Scotland",
    tees: [
      {
        name: "White",
        colour: "#FFFFFF",
        gender: "mens",
        courseRating: 72.2,
        slopeRating: 133,
        par: 72,
        holes: [
          { hole: 1, par: 5, strokeIndex: 9, yards: 520 },
          { hole: 2, par: 4, strokeIndex: 13, yards: 366 },
          { hole: 3, par: 3, strokeIndex: 17, yards: 145 },
          { hole: 4, par: 5, strokeIndex: 1, yards: 447 },
          { hole: 5, par: 5, strokeIndex: 15, yards: 529 },
          { hole: 6, par: 3, strokeIndex: 18, yards: 142 },
          { hole: 7, par: 4, strokeIndex: 7, yards: 403 },
          { hole: 8, par: 4, strokeIndex: 12, yards: 372 },
          { hole: 9, par: 4, strokeIndex: 5, yards: 440 },
          { hole: 10, par: 4, strokeIndex: 8, yards: 320 },
          { hole: 11, par: 5, strokeIndex: 3, yards: 556 },
          { hole: 12, par: 4, strokeIndex: 10, yards: 413 },
          { hole: 13, par: 3, strokeIndex: 16, yards: 187 },
          { hole: 14, par: 4, strokeIndex: 6, yards: 428 },
          { hole: 15, par: 4, strokeIndex: 4, yards: 428 },
          { hole: 16, par: 3, strokeIndex: 14, yards: 171 },
          { hole: 17, par: 4, strokeIndex: 2, yards: 445 },
          { hole: 18, par: 4, strokeIndex: 11, yards: 440 }
        ]
      },
      {
        name: "Yellow",
        colour: "#FFD700",
        gender: "mens",
        courseRating: 71.1,
        slopeRating: 128,
        par: 71,
        holes: [
          { hole: 1, par: 5, strokeIndex: 9, yards: 504 },
          { hole: 2, par: 4, strokeIndex: 13, yards: 345 },
          { hole: 3, par: 3, strokeIndex: 17, yards: 125 },
          { hole: 4, par: 4, strokeIndex: 1, yards: 423 },
          { hole: 5, par: 5, strokeIndex: 8, yards: 504 },
          { hole: 6, par: 3, strokeIndex: 18, yards: 119 },
          { hole: 7, par: 4, strokeIndex: 7, yards: 381 },
          { hole: 8, par: 4, strokeIndex: 12, yards: 351 },
          { hole: 9, par: 4, strokeIndex: 5, yards: 414 },
          { hole: 10, par: 4, strokeIndex: 14, yards: 292 },
          { hole: 11, par: 5, strokeIndex: 3, yards: 524 },
          { hole: 12, par: 4, strokeIndex: 10, yards: 393 },
          { hole: 13, par: 3, strokeIndex: 16, yards: 167 },
          { hole: 14, par: 4, strokeIndex: 6, yards: 400 },
          { hole: 15, par: 4, strokeIndex: 4, yards: 406 },
          { hole: 16, par: 3, strokeIndex: 15, yards: 150 },
          { hole: 17, par: 4, strokeIndex: 2, yards: 409 },
          { hole: 18, par: 4, strokeIndex: 11, yards: 420 }
        ]
      }
    ]
  }
]

// =============================================================================
// SYNC FUNCTION
// =============================================================================

async function syncCourses() {
  console.log('='.repeat(60))
  console.log('PRODUCTION COURSE SYNC')
  console.log('='.repeat(60))
  console.log('\nThis script ONLY modifies Course and Tee tables.')
  console.log('No other data will be affected.\n')

  const stats = {
    coursesCreated: 0,
    coursesUpdated: 0,
    teesCreated: 0,
    teesUpdated: 0
  }

  try {
    // Use a transaction for safety
    await prisma.$transaction(async (tx) => {
      for (const courseData of courses) {
        console.log(`\nProcessing: ${courseData.name}`)
        console.log('─'.repeat(40))

        // Find existing course
        let course = await tx.course.findFirst({
          where: { name: { equals: courseData.name, mode: 'insensitive' } },
          include: { tees: true }
        })

        if (course) {
          // Update existing course
          await tx.course.update({
            where: { id: course.id },
            data: {
              name: courseData.name,
              location: courseData.location
            }
          })
          console.log(`  ✓ Updated course`)
          stats.coursesUpdated++
        } else {
          // Create new course
          course = await tx.course.create({
            data: {
              name: courseData.name,
              location: courseData.location
            },
            include: { tees: true }
          })
          console.log(`  + Created course`)
          stats.coursesCreated++
        }

        // Process tees
        for (const teeData of courseData.tees) {
          const existingTee = course.tees.find(t =>
            t.name.toLowerCase() === teeData.name.toLowerCase()
          )

          if (existingTee) {
            // Update existing tee
            await tx.tee.update({
              where: { id: existingTee.id },
              data: {
                name: teeData.name,
                colour: teeData.colour,
                gender: teeData.gender,
                courseRating: teeData.courseRating,
                slopeRating: teeData.slopeRating,
                par: teeData.par,
                holes: teeData.holes
              }
            })
            const yards = teeData.holes.reduce((sum, h) => sum + h.yards, 0)
            console.log(`  ✓ Updated ${teeData.name}: ${yards}y, Par ${teeData.par}, CR ${teeData.courseRating}/${teeData.slopeRating}`)
            stats.teesUpdated++
          } else {
            // Create new tee
            await tx.tee.create({
              data: {
                courseId: course.id,
                name: teeData.name,
                colour: teeData.colour,
                gender: teeData.gender,
                courseRating: teeData.courseRating,
                slopeRating: teeData.slopeRating,
                par: teeData.par,
                holes: teeData.holes
              }
            })
            const yards = teeData.holes.reduce((sum, h) => sum + h.yards, 0)
            console.log(`  + Created ${teeData.name}: ${yards}y, Par ${teeData.par}, CR ${teeData.courseRating}/${teeData.slopeRating}`)
            stats.teesCreated++
          }
        }
      }
    })

    console.log('\n' + '='.repeat(60))
    console.log('SYNC COMPLETE')
    console.log('='.repeat(60))
    console.log(`\nCourses created: ${stats.coursesCreated}`)
    console.log(`Courses updated: ${stats.coursesUpdated}`)
    console.log(`Tees created:    ${stats.teesCreated}`)
    console.log(`Tees updated:    ${stats.teesUpdated}`)
    console.log('\nAll changes committed successfully.\n')

  } catch (error) {
    console.error('\n❌ SYNC FAILED - NO CHANGES MADE')
    console.error('Error:', error.message)
    process.exit(1)
  }
}

syncCourses()
  .finally(async () => {
    await prisma.$disconnect()
  })
