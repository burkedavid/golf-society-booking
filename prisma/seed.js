const { PrismaClient } = require('@prisma/client')
const bcrypt = require('bcryptjs')

const prisma = new PrismaClient()

async function main() {
  // Create admin user
  const adminPassword = await bcrypt.hash('admin123', 12)
  const admin = await prisma.user.upsert({
    where: { email: 'admin@irishgolfsocietyscotland.com' },
    update: {},
    create: {
      email: 'admin@irishgolfsocietyscotland.com',
      passwordHash: adminPassword,
      name: 'Admin McLoughlin',
      memberNumber: 'ADM001',
      handicap: 18,
      role: 'admin',
      phone: '07700 900000'
    }
  })

  // Create member users
  const memberPassword = await bcrypt.hash('member123', 12)
  
  const seamus = await prisma.user.upsert({
    where: { email: 'seamus@email.com' },
    update: {},
    create: {
      email: 'seamus@email.com',
      passwordHash: memberPassword,
      name: 'Seamus O\'Connor',
      memberNumber: 'IGS001',
      handicap: 12,
      phone: '07700 900123'
    }
  })

  const paddy = await prisma.user.upsert({
    where: { email: 'paddy@email.com' },
    update: {},
    create: {
      email: 'paddy@email.com',
      passwordHash: memberPassword,
      name: 'Paddy Murphy',
      memberNumber: 'IGS002',
      handicap: 24,
      phone: '07700 900124'
    }
  })

  const brendan = await prisma.user.upsert({
    where: { email: 'brendan@email.com' },
    update: {},
    create: {
      email: 'brendan@email.com',
      passwordHash: memberPassword,
      name: 'Brendan Kelly',
      memberNumber: 'IGS003',
      handicap: 8,
      phone: '07700 900125'
    }
  })

  const liam = await prisma.user.upsert({
    where: { email: 'liam@email.com' },
    update: {},
    create: {
      email: 'liam@email.com',
      passwordHash: memberPassword,
      name: 'Liam O\'Sullivan',
      memberNumber: 'IGS004',
      handicap: 16,
      phone: '07700 900126'
    }
  })

  const declan = await prisma.user.upsert({
    where: { email: 'declan@email.com' },
    update: {},
    create: {
      email: 'declan@email.com',
      passwordHash: memberPassword,
      name: 'Declan Walsh',
      memberNumber: 'IGS005',
      handicap: 20,
      phone: '07700 900127'
    }
  })

  // Seed common starter options for easy reuse
  const starterOptions = [
    {
      name: 'Cullen Skink',
      description: 'Traditional Scottish smoked haddock soup with leeks and potatoes',
      allergens: JSON.stringify(['fish', 'dairy']),
      sortOrder: 1
    },
    {
      name: 'Smoked Salmon & Oatcakes',
      description: 'Scottish smoked salmon with oatcakes and cream cheese',
      allergens: JSON.stringify(['fish', 'dairy', 'gluten']),
      sortOrder: 2
    },
    {
      name: 'Haggis Bon Bons',
      description: 'Traditional haggis wrapped in crispy coating with whisky sauce',
      allergens: JSON.stringify(['gluten', 'dairy']),
      sortOrder: 3
    },
    {
      name: 'Winter Vegetable Soup (V)',
      description: 'Hearty seasonal vegetable soup with fresh herbs',
      allergens: JSON.stringify([]),
      sortOrder: 4
    },
    {
      name: 'Prawn Cocktail',
      description: 'Fresh prawns with Marie Rose sauce and lettuce',
      allergens: JSON.stringify(['shellfish', 'eggs']),
      sortOrder: 5
    },
    {
      name: 'Chicken Liver Pâté',
      description: 'Smooth pâté served with oatcakes and red onion chutney',
      allergens: JSON.stringify(['gluten', 'dairy']),
      sortOrder: 6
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
      name: 'Turnberry Sirloin Steak',
      description: 'Prime Scottish beef with peppercorn sauce, triple-cooked chips and seasonal vegetables',
      allergens: JSON.stringify(['dairy']),
      sortOrder: 1
    },
    {
      name: 'Pan-Seared Scottish Salmon',
      description: 'Fresh salmon with lemon herb butter, crushed new potatoes and samphire',
      allergens: JSON.stringify(['fish', 'dairy']),
      sortOrder: 2
    },
    {
      name: 'Chicken Supreme',
      description: 'Pan-roasted chicken breast with wild mushroom sauce and dauphinoise potatoes',
      allergens: JSON.stringify(['dairy']),
      sortOrder: 3
    },
    {
      name: 'Wild Mushroom Wellington (V)',
      description: 'Mixed mushrooms in puff pastry with red wine jus and roasted vegetables',
      allergens: JSON.stringify(['gluten', 'dairy']),
      sortOrder: 4
    },
    {
      name: 'Fish & Chips',
      description: 'Beer battered haddock with hand-cut chips and mushy peas',
      allergens: JSON.stringify(['gluten', 'fish']),
      sortOrder: 5
    },
    {
      name: 'Lamb Shank',
      description: 'Slow-cooked lamb shank with rosemary and red wine jus',
      allergens: JSON.stringify([]),
      sortOrder: 6
    },
    {
      name: 'Vegetarian Haggis (V)',
      description: 'Traditional recipe made with vegetables, served with neeps and tatties',
      allergens: JSON.stringify(['gluten']),
      sortOrder: 7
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
      name: 'Sticky Toffee Pudding',
      description: 'Classic pudding with salted caramel sauce and vanilla ice cream',
      allergens: JSON.stringify(['gluten', 'dairy', 'eggs']),
      sortOrder: 1
    },
    {
      name: 'Chocolate Brownie',
      description: 'Rich chocolate brownie with salted caramel ice cream',
      allergens: JSON.stringify(['gluten', 'dairy', 'eggs']),
      sortOrder: 2
    },
    {
      name: 'Traditional Christmas Pudding',
      description: 'Rich fruit pudding with brandy butter and vanilla custard',
      allergens: JSON.stringify(['gluten', 'dairy', 'eggs']),
      sortOrder: 3
    },
    {
      name: 'Bailey\'s Cheesecake',
      description: 'Creamy Bailey\'s cheesecake with chocolate sauce and shortbread',
      allergens: JSON.stringify(['dairy', 'eggs', 'gluten']),
      sortOrder: 4
    },
    {
      name: 'Ice Cream Selection (V)',
      description: 'Selection of vanilla, chocolate and strawberry ice cream with fresh berries',
      allergens: JSON.stringify(['dairy']),
      sortOrder: 5
    },
    {
      name: 'Scottish Tablet Trifle',
      description: 'Layers of sponge, cream and traditional tablet pieces',
      allergens: JSON.stringify(['dairy', 'eggs', 'gluten']),
      sortOrder: 6
    },
    {
      name: 'Lemon Posset (V)',
      description: 'Smooth lemon dessert with shortbread biscuits',
      allergens: JSON.stringify(['dairy', 'gluten']),
      sortOrder: 7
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
      description: 'Join us for our annual Christmas Dinner at the prestigious Radisson Blu Hotel on Edinburgh\'s historic Royal Mile. Enjoy a festive three-course meal in elegant surroundings, celebrate the season with fellow society members, and toast to another year of great golf and friendship. This special luncheon promises exceptional cuisine, warm hospitality, and the perfect opportunity to reconnect with friends old and new. Smart casual dress code. Limited to 60 guests - book early to avoid disappointment!',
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
  console.log('   - 6 Starter options')
  console.log('   - 7 Main course options')
  console.log('   - 7 Dessert options')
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