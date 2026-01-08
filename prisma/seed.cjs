const { PrismaClient } = require('@prisma/client')
const bcrypt = require('bcryptjs')

const prisma = new PrismaClient()

// Generate subscription reference - Format: SUB26-BURKE-001
function generateSubscriptionReference(name, memberNumber, year = 2026) {
  const parts = name.trim().split(' ')
  const surname = parts[parts.length - 1] || 'MEMBER'
  const cleanSurname = surname.replace(/['\-\s]/g, '').toUpperCase().slice(0, 6)
  const memberSuffix = memberNumber.replace(/[^0-9]/g, '').padStart(3, '0')
  const yearSuffix = String(year).slice(-2)

  return `SUB${yearSuffix}-${cleanSurname}-${memberSuffix}`
}

async function main() {
  // Safety check - block production, require confirmation for development
  const { checkDatabaseSafety } = require('../lib/db-safety.cjs')
  const isSafe = await checkDatabaseSafety('npm run db:seed', {
    allowProduction: false,
    requireConfirmation: true
  })

  if (!isSafe) {
    process.exit(1)
  }
  // Create admin user
  const adminPassword = await bcrypt.hash('admin123', 12)
  const adminName = 'IGSS Administrator'
  const admin = await prisma.user.upsert({
    where: { email: 'admin@irishgolfsocietyscotland.com' },
    update: {},
    create: {
      email: 'admin@irishgolfsocietyscotland.com',
      passwordHash: adminPassword,
      name: adminName,
      memberNumber: 'ADM001',
      handicap: 18,
      role: 'admin',
      phone: '07700 900000',
      subscriptionReference: generateSubscriptionReference(adminName, 'ADM001')
    }
  })

  // Create member users
  const memberPassword = await bcrypt.hash('member123', 12)

  const seamusName = "Seamus O'Connor"
  const seamus = await prisma.user.upsert({
    where: { email: 'seamus@email.com' },
    update: {},
    create: {
      email: 'seamus@email.com',
      passwordHash: memberPassword,
      name: seamusName,
      memberNumber: 'IGS001',
      handicap: 12,
      phone: '07700 900123',
      subscriptionReference: generateSubscriptionReference(seamusName, 'IGS001')
    }
  })

  const paddyName = 'Paddy Murphy'
  const paddy = await prisma.user.upsert({
    where: { email: 'paddy@email.com' },
    update: {},
    create: {
      email: 'paddy@email.com',
      passwordHash: memberPassword,
      name: paddyName,
      memberNumber: 'IGS002',
      handicap: 24,
      phone: '07700 900124',
      subscriptionReference: generateSubscriptionReference(paddyName, 'IGS002')
    }
  })

  const brendanName = 'Brendan Kelly'
  const brendan = await prisma.user.upsert({
    where: { email: 'brendan@email.com' },
    update: {},
    create: {
      email: 'brendan@email.com',
      passwordHash: memberPassword,
      name: brendanName,
      memberNumber: 'IGS003',
      handicap: 8,
      phone: '07700 900125',
      subscriptionReference: generateSubscriptionReference(brendanName, 'IGS003')
    }
  })

  const liamName = "Liam O'Sullivan"
  const liam = await prisma.user.upsert({
    where: { email: 'liam@email.com' },
    update: {},
    create: {
      email: 'liam@email.com',
      passwordHash: memberPassword,
      name: liamName,
      memberNumber: 'IGS004',
      handicap: 16,
      phone: '07700 900126',
      subscriptionReference: generateSubscriptionReference(liamName, 'IGS004')
    }
  })

  const declanName = 'Declan Walsh'
  const declan = await prisma.user.upsert({
    where: { email: 'declan@email.com' },
    update: {},
    create: {
      email: 'declan@email.com',
      passwordHash: memberPassword,
      name: declanName,
      memberNumber: 'IGS005',
      handicap: 20,
      phone: '07700 900127',
      subscriptionReference: generateSubscriptionReference(declanName, 'IGS005')
    }
  })

  // Seed common starter options for easy reuse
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

  // Create starter options if they don't exist
  for (const starter of starterOptions) {
    await prisma.commonStarter.upsert({
      where: { name: starter.name },
      update: {}, // Don't update if it exists
      create: starter
    })
  }

  // Seed common main course options for easy reuse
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

  // Create main course options if they don't exist
  const existingMainCourses = await prisma.commonMainCourse.findMany()
  const existingMainCourseNames = existingMainCourses.map(mc => mc.name)
  
  const newMainCourses = mainCourseOptions.filter(mc => !existingMainCourseNames.includes(mc.name))
  
  if (newMainCourses.length > 0) {
    await prisma.commonMainCourse.createMany({
      data: newMainCourses,
      skipDuplicates: true
    })
  }

  // Seed common dessert options for easy reuse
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

  // Create dessert options if they don't exist
  const existingDesserts = await prisma.commonDessert.findMany()
  const existingDessertNames = existingDesserts.map(d => d.name)
  
  const newDesserts = dessertOptions.filter(d => !existingDessertNames.includes(d.name))
  
  if (newDesserts.length > 0) {
    await prisma.commonDessert.createMany({
      data: newDesserts,
      skipDuplicates: true
    })
  }

  // Delete existing outings and menus to prevent duplicates
  await prisma.menu.deleteMany({})
  await prisma.outing.deleteMany({})

  // Create Christmas Dinner Outing
  const christmasDinner = await prisma.outing.create({
    data: {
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

  console.log('✅ Database seeded successfully!')
  console.log('')
  console.log('👥 Users Created:')
  console.log('   Admin: admin@irishgolfsocietyscotland.com / admin123')
  console.log('   Members:')
  console.log('     - seamus@email.com / member123')
  console.log('     - paddy@email.com / member123')
  console.log('     - brendan@email.com / member123')
  console.log('     - liam@email.com / member123')
  console.log('     - declan@email.com / member123')
  console.log('')
  console.log('🍽️  Common Menu Options:')
  console.log('   - 4 Starter options')
  console.log('   - 5 Main course options')
  console.log('   - 4 Dessert options')
  console.log('')
  console.log('🎄 Christmas Dinner 2025 Created:')
  console.log('   Date: Friday, 5th December 2025 at 12:00')
  console.log('   Venue: Radisson Blu Hotel, The Royal Mile, Edinburgh')
  console.log('   Price: £55 per person (members & guests)')
  console.log('   Capacity: 60 guests')
  console.log('   Registration Deadline: 17th November 2025')
  console.log('   Menu: 2 Starters, 3 Mains, 2 Desserts')
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  }) 