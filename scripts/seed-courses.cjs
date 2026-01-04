const { PrismaClient } = require('@prisma/client')

const prisma = new PrismaClient()

// =============================================================================
// COURSE DATA - Add new courses here
// =============================================================================

const courses = [
  // Dundonald Links already exists in DB with White + Blue tees

  // ==========================================================================
  // TEMPLATE - Copy this for each new course (White + Blue tees only)
  // ==========================================================================
  /*
  {
    name: "Course Name",
    location: "Town, Region, Scotland",
    tees: [
      {
        name: "White",
        colour: "#FFFFFF",
        gender: "mens",
        courseRating: 70.0,
        slopeRating: 125,
        par: 72,
        holes: [
          { hole: 1, par: 4, strokeIndex: 1, yards: 400 },
          { hole: 2, par: 4, strokeIndex: 2, yards: 380 },
          // ... holes 3-18
        ]
      },
      {
        name: "Blue",
        colour: "#0000FF",
        gender: "mens",
        courseRating: 72.0,
        slopeRating: 130,
        par: 72,
        holes: [
          { hole: 1, par: 4, strokeIndex: 1, yards: 420 },
          { hole: 2, par: 4, strokeIndex: 2, yards: 400 },
          // ... holes 3-18
        ]
      }
    ]
  },
  */

  // ==========================================================================
  // ADD MORE COURSES BELOW - Copy the template above
  // ==========================================================================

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
  },

]

// =============================================================================
// SEED FUNCTION - Don't modify below unless needed
// =============================================================================

async function seedCourses() {
  console.log('🏌️ Starting course seed...\n')

  let coursesAdded = 0
  let teesAdded = 0
  let coursesSkipped = 0

  for (const courseData of courses) {
    // Check if course already exists
    const existing = await prisma.course.findFirst({
      where: { name: { equals: courseData.name, mode: 'insensitive' } }
    })

    if (existing) {
      console.log(`⏭️  Skipping "${courseData.name}" - already exists`)
      coursesSkipped++
      continue
    }

    // Create course
    const course = await prisma.course.create({
      data: {
        name: courseData.name,
        location: courseData.location || null
      }
    })
    console.log(`✅ Created course: ${courseData.name}`)
    coursesAdded++

    // Create tees
    for (const teeData of courseData.tees) {
      await prisma.tee.create({
        data: {
          courseId: course.id,
          name: teeData.name,
          colour: teeData.colour || null,
          gender: teeData.gender || 'mens',
          courseRating: teeData.courseRating || null,
          slopeRating: teeData.slopeRating || null,
          par: teeData.par,
          holes: teeData.holes
        }
      })
      console.log(`   └─ Added tee: ${teeData.name} (${teeData.par} par, ${teeData.holes.reduce((sum, h) => sum + (h.yards || 0), 0)} yards)`)
      teesAdded++
    }
    console.log('')
  }

  console.log('─'.repeat(50))
  console.log(`\n🏁 Seed complete!`)
  console.log(`   Courses added: ${coursesAdded}`)
  console.log(`   Courses skipped: ${coursesSkipped}`)
  console.log(`   Tees added: ${teesAdded}\n`)
}

seedCourses()
  .catch((e) => {
    console.error('❌ Seed failed:', e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
