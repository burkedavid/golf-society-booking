const { PrismaClient } = require('@prisma/client')
const bcrypt = require('bcryptjs')
const { checkDatabaseSafety } = require('../lib/db-safety.cjs')

const prisma = new PrismaClient()

async function main() {
  // Safety check - ONLY allow in production
  const isSafe = await checkDatabaseSafety('seed-production.js', {
    allowProduction: true,
    requireConfirmation: true
  })

  if (!isSafe) {
    process.exit(1)
  }

  console.log('🚀 Starting production seed...')

  // Get admin details from environment variables
  const adminEmail = process.env.ADMIN_EMAIL
  const adminPassword = process.env.ADMIN_PASSWORD
  const adminName = process.env.ADMIN_NAME || 'IGSS Administrator'

  if (!adminPassword) {
    throw new Error('ADMIN_PASSWORD environment variable is required for production seed')
  }

  // Check if admin already exists (by email or member number)
  const existingAdminByEmail = await prisma.user.findUnique({
    where: { email: adminEmail }
  })

  const existingAdminByMemberNumber = await prisma.user.findUnique({
    where: { memberNumber: 'ADM001' }
  })

  if (existingAdminByEmail || existingAdminByMemberNumber) {
    console.log('✅ Admin user already exists, skipping creation')
    if (existingAdminByEmail) {
      console.log(`   Existing admin email: ${existingAdminByEmail.email}`)
      console.log(`   Existing admin member #: ${existingAdminByEmail.memberNumber}`)
    }
    if (existingAdminByMemberNumber && existingAdminByMemberNumber.id !== existingAdminByEmail?.id) {
      console.log(`   Note: Member number ADM001 is already in use by: ${existingAdminByMemberNumber.email}`)
    }
  } else {
    // Create admin user
    const adminPasswordHash = await bcrypt.hash(adminPassword, 12)
    const admin = await prisma.user.create({
      data: {
        email: adminEmail,
        passwordHash: adminPasswordHash,
        name: adminName,
        memberNumber: 'ADM001',
        handicap: 18,
        role: 'admin',
        phone: process.env.ADMIN_PHONE || '07700 900000'
      }
    })

    console.log('✅ Production admin user created successfully!')
    console.log(`   Email: ${admin.email}`)
    console.log(`   Name: ${admin.name}`)
    console.log(`   Member #: ${admin.memberNumber}`)
  }

  // Seed common menu options for reuse (safe - uses upsert)
  const starterOptions = [
    {
      name: 'Soup of the Day',
      description: 'Homemade soup served with crusty bread',
      allergens: JSON.stringify(['gluten']),
      sortOrder: 1
    },
    {
      name: 'Prawn Cocktail',
      description: 'Prawns with Marie Rose sauce',
      allergens: JSON.stringify(['shellfish', 'eggs']),
      sortOrder: 2
    },
    {
      name: 'Chicken Liver Pâté',
      description: 'Smooth pâté with toast and chutney',
      allergens: JSON.stringify(['gluten']),
      sortOrder: 3
    },
    {
      name: 'Melon & Parma Ham',
      description: 'Fresh melon with Italian ham',
      allergens: JSON.stringify([]),
      sortOrder: 4
    }
  ]

  for (const starter of starterOptions) {
    await prisma.commonStarter.upsert({
      where: { name: starter.name },
      update: {},
      create: starter
    })
  }

  const mainCourseOptions = [
    {
      name: 'Roast Chicken',
      description: 'Roast chicken with vegetables and potatoes',
      allergens: JSON.stringify([]),
      sortOrder: 1
    },
    {
      name: 'Grilled Salmon',
      description: 'Salmon fillet with vegetables and potatoes',
      allergens: JSON.stringify(['fish']),
      sortOrder: 2
    },
    {
      name: 'Sirloin Steak',
      description: 'Grilled steak with chips and vegetables',
      allergens: JSON.stringify([]),
      sortOrder: 3
    },
    {
      name: 'Fish & Chips',
      description: 'Battered fish with chips and peas',
      allergens: JSON.stringify(['gluten', 'fish']),
      sortOrder: 4
    },
    {
      name: 'Vegetarian Option (V)',
      description: 'Vegetable pasta or risotto',
      allergens: JSON.stringify(['gluten', 'dairy']),
      sortOrder: 5
    }
  ]

  const existingMainCourses = await prisma.commonMainCourse.findMany()
  const existingMainCourseNames = existingMainCourses.map(mc => mc.name)
  const newMainCourses = mainCourseOptions.filter(mc => !existingMainCourseNames.includes(mc.name))

  if (newMainCourses.length > 0) {
    await prisma.commonMainCourse.createMany({
      data: newMainCourses,
      skipDuplicates: true
    })
  }

  const dessertOptions = [
    {
      name: 'Ice Cream',
      description: 'Vanilla, chocolate or strawberry',
      allergens: JSON.stringify(['dairy']),
      sortOrder: 1
    },
    {
      name: 'Cheesecake',
      description: 'Creamy cheesecake with fruit',
      allergens: JSON.stringify(['dairy', 'eggs', 'gluten']),
      sortOrder: 2
    },
    {
      name: 'Chocolate Brownie',
      description: 'Warm brownie with ice cream',
      allergens: JSON.stringify(['gluten', 'dairy', 'eggs']),
      sortOrder: 3
    },
    {
      name: 'Fruit Salad',
      description: 'Fresh seasonal fruit',
      allergens: JSON.stringify([]),
      sortOrder: 4
    }
  ]

  const existingDesserts = await prisma.commonDessert.findMany()
  const existingDessertNames = existingDesserts.map(d => d.name)
  const newDesserts = dessertOptions.filter(d => !existingDessertNames.includes(d.name))

  if (newDesserts.length > 0) {
    await prisma.commonDessert.createMany({
      data: newDesserts,
      skipDuplicates: true
    })
  }

  console.log('✅ Common menu options seeded successfully!')
  console.log('   - 4 Starter options')
  console.log('   - 5 Main course options')
  console.log('   - 4 Dessert options')

  // Create Christmas Dinner Outing (using upsert for production safety)
  const christmasDinner = await prisma.outing.upsert({
    where: {
      // Use a unique identifier - we'll match on name + date combo
      id: 'christmas-dinner-2025'
    },
    update: {}, // Don't update if it already exists
    create: {
      id: 'christmas-dinner-2025',
      name: 'Christmas Dinner 2025',
      description: 'Annual Christmas Dinner at the Radisson Blu Hotel on Edinburgh\'s Royal Mile. Festive three-course meal in elegant surroundings. Smart dress code.',
      date: new Date('2025-12-05'),
      time: '12:00',
      venue: 'Radisson Blu Hotel, The Royal Mile, 80 High St, Edinburgh EH1 1TH',
      memberPrice: 55,
      guestPrice: 55,
      capacity: 60,
      registrationDeadline: new Date('2025-11-17T23:59:59'),
      eventType: 'christmas_dinner',
      mealOrderingEnabled: true,
      mealOrderingDeadline: new Date('2025-11-17T23:59:59')
    }
  })

  // Check if menu already exists for Christmas Dinner
  const existingXmasMenu = await prisma.menu.findUnique({
    where: { outingId: christmasDinner.id }
  })

  if (!existingXmasMenu) {
    // Create menu for Christmas Dinner
    const xmasStarters = [
      {
        id: 'prawn-marie-rose',
        name: 'Prawn Marie Rose',
        description: 'Lemongrass and Citrus Poached Shetland Salmon Ballotine, Prawn, Marie Rose, Caviar, Micro Greens & Avocado Puree',
        allergens: ['shellfish', 'fish', 'eggs']
      },
      {
        id: 'roast-butternut-soup',
        name: 'Roast Butternut Soup',
        description: 'Roast Butternut, Rosemary and Apple Soup with Crostini',
        allergens: ['gluten']
      }
    ]

    const xmasMains = [
      {
        id: 'roast-turkey-parcel',
        name: 'Roast Turkey Parcel',
        description: 'Smoked Bacon Wrapped, Winter Berry Stuffing, Pigs in Blankets, Sea Salted Roast Potatoes, Baby Sprouts, Rustic Roots with Pan Jus',
        allergens: ['gluten']
      },
      {
        id: 'slow-braised-scotch-beef',
        name: 'Slow Braised Scotch Beef',
        description: 'Puff Pastry Wrapped, Mushroom Duxelles, Roast Potatoes, Port Jus',
        allergens: ['gluten', 'dairy']
      },
      {
        id: 'cannellini-bean-ragu',
        name: 'Cannellini Bean & Vegetable Ragu (V)',
        description: 'Cannellini Bean & Vegetable Ragu, Beetroot and Chickpea Balls, Vegan Cheese, Rocket',
        allergens: []
      }
    ]

    const xmasDesserts = [
      {
        id: 'chocolate-orange-torte',
        name: 'Chocolate and Orange Torte',
        description: 'Chocolate and Orange Torte, Raspberry Aquafaba, Honeycomb Crunch',
        allergens: ['eggs', 'dairy']
      },
      {
        id: 'clementine-tart',
        name: 'Clementine Tart',
        description: 'Clementine Tart, Banoffee Cream, Meringue Crumble, Berry Compote',
        allergens: ['gluten', 'dairy', 'eggs']
      }
    ]

    await prisma.menu.create({
      data: {
        outingId: christmasDinner.id,
        starterOptions: JSON.stringify(xmasStarters),
        mainCourseOptions: JSON.stringify(xmasMains),
        dessertOptions: JSON.stringify(xmasDesserts)
      }
    })

    console.log('✅ Christmas Dinner 2025 created successfully!')
    console.log('   Date: Friday, 5th December 2025 at 12:00')
    console.log('   Venue: Radisson Blu Hotel, The Royal Mile, Edinburgh')
    console.log('   Price: £55 per person (members & guests)')
    console.log('   Capacity: 60 guests')
    console.log('   Registration Deadline: 17th November 2025')
    console.log('   Menu: 2 Starters, 3 Mains, 2 Desserts')
  } else {
    console.log('✅ Christmas Dinner 2025 already exists, skipping creation')
  }

  console.log('')
  console.log('🎉 Production seed completed successfully!')
}

main()
  .catch((e) => {
    console.error('❌ Production seed failed:', e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
