const { PrismaClient } = require('@prisma/client')
const bcrypt = require('bcryptjs')

const prisma = new PrismaClient()

async function setupTestData() {
  console.log('🧹 Cleaning up existing test data...')
  
  // Clean up existing test data (in proper order due to foreign key constraints)
  await prisma.booking.deleteMany({ where: { user: { email: { contains: 'test' } } } })
  await prisma.menu.deleteMany({})
  await prisma.outing.deleteMany({ where: { name: { contains: 'TEST' } } })
  await prisma.user.deleteMany({ where: { email: { contains: 'test' } } })
  
  console.log('👥 Creating test users...')
  
  // Create test members with varied subscription status
  const hashedPassword = await bcrypt.hash('test123', 10)
  
  const testUsers = [
    {
      email: 'test.seamus@email.com',
      name: 'Test Seamus',
      memberNumber: 'TIGS001',
      subscriptionPaid: true,
      subscriptionPaidDate: new Date(),
      handicap: 12.5
    },
    {
      email: 'test.paddy@email.com', 
      name: 'Test Paddy',
      memberNumber: 'TIGS002',
      subscriptionPaid: false,
      handicap: 18.0
    },
    {
      email: 'test.brendan@email.com',
      name: 'Test Brendan', 
      memberNumber: 'TIGS003',
      subscriptionPaid: true,
      subscriptionPaidDate: new Date(),
      handicap: 8.2
    },
    {
      email: 'test.liam@email.com',
      name: 'Test Liam',
      memberNumber: 'TIGS004', 
      subscriptionPaid: false,
      handicap: 24.8
    }
  ]
  
  for (const userData of testUsers) {
    await prisma.user.create({
      data: {
        ...userData,
        passwordHash: hashedPassword,
        role: 'member'
      }
    })
  }
  
  console.log('✅ Test data setup complete!')
  console.log('Test login credentials:')
  testUsers.forEach(user => {
    console.log(`- ${user.email} / test123 (Subscription: ${user.subscriptionPaid ? '✓' : '✗'})`)
  })
  
  return testUsers
}

async function createTestEvents() {
  console.log('🏌️ Creating test events...')
  
  // Golf Outing with meal ordering
  const golfOuting = await prisma.outing.create({
    data: {
      name: 'TEST - St Andrews Links Championship Course',
      description: 'TEST EVENT - Premium golf experience at the home of golf',
      eventType: 'golf_outing',
      date: new Date('2025-09-15T09:00:00Z'),
      time: '09:00',
      venue: 'St Andrews Links, Fife',
      capacity: 16,
      memberPrice: 125.00,
      guestPrice: 140.00,
      maxGuests: 5, // Updated to 5
      guestLabel: 'Guest',
      registrationDeadline: new Date('2025-09-10T23:59:59Z'),
      mealOrderingEnabled: true,
      mealOrderingRequired: false, // Optional meal ordering
      mealOrderingDeadline: new Date('2025-09-12T23:59:59Z'),
      status: 'open'
    }
  })
  
  // Create menu for golf outing
  await prisma.menu.create({
    data: {
      outingId: golfOuting.id,
      starterOptions: JSON.stringify([]),
      mainCourseOptions: JSON.stringify([
        { id: 'fish-chips', name: 'Fish & Chips', description: 'Beer battered haddock, hand cut chips, mushy peas', allergens: ['gluten', 'fish'] },
        { id: 'steak-pie', name: 'Steak & Ale Pie', description: 'Traditional Scottish pie, mashed potatoes, seasonal vegetables', allergens: ['gluten', 'dairy'] },
        { id: 'chicken-caesar', name: 'Chicken Caesar Salad', description: 'Grilled chicken, crisp lettuce, parmesan, croutons', allergens: ['dairy', 'gluten'] }
      ]),
      dessertOptions: JSON.stringify([
        { id: 'sticky-toffee', name: 'Sticky Toffee Pudding', description: 'Warm pudding, toffee sauce, vanilla ice cream', allergens: ['dairy', 'eggs', 'gluten'] },
        { id: 'ice-cream', name: 'Scottish Tablet Ice Cream', description: 'Homemade tablet flavored ice cream', allergens: ['dairy'] }
      ])
    }
  })
  
  // AGM Event (no meals, no guests)
  const agmEvent = await prisma.outing.create({
    data: {
      name: 'TEST - Irish Golf Society Scotland AGM 2025',
      description: 'TEST EVENT - Annual General Meeting and strategy planning',
      eventType: 'agm',
      date: new Date('2025-09-20T14:00:00Z'),
      time: '14:00', 
      venue: 'Hilton Glasgow Central',
      capacity: 25,
      memberPrice: 15.00,
      guestPrice: null,
      maxGuests: 0,
      guestLabel: '',
      registrationDeadline: new Date('2025-09-18T23:59:59Z'),
      mealOrderingEnabled: false,
      status: 'open'
    }
  })
  
  // Christmas Dinner (with starters and meals required)
  const christmasEvent = await prisma.outing.create({
    data: {
      name: 'TEST - Christmas Dinner 2025',
      description: 'TEST EVENT - Annual Christmas celebration with three-course dinner',
      eventType: 'christmas_dinner',
      date: new Date('2025-12-14T19:00:00Z'),
      time: '19:00',
      venue: 'Gleneagles Hotel, Perthshire',
      capacity: 40,
      memberPrice: 85.00,
      guestPrice: 95.00,
      maxGuests: 1,
      guestLabel: 'Partner/Spouse',
      registrationDeadline: new Date('2025-12-01T23:59:59Z'),
      mealOrderingEnabled: true,
      mealOrderingRequired: true, // Meals required for Christmas dinner
      mealOrderingDeadline: new Date('2025-12-07T23:59:59Z'),
      status: 'open'
    }
  })
  
  // Create comprehensive menu for Christmas dinner
  await prisma.menu.create({
    data: {
      outingId: christmasEvent.id,
      starterOptions: JSON.stringify([
        { id: 'smoked-salmon', name: 'Smoked Scottish Salmon', description: 'With dill cream cheese, capers, and oatcakes', allergens: ['fish', 'dairy', 'gluten'] },
        { id: 'soup', name: 'Roasted Butternut Squash Soup (V)', description: 'With coconut cream and toasted seeds', allergens: [] },
        { id: 'haggis', name: 'Traditional Haggis Bon Bons', description: 'With whisky cream sauce', allergens: ['gluten', 'dairy'] }
      ]),
      mainCourseOptions: JSON.stringify([
        { id: 'turkey', name: 'Traditional Roast Turkey', description: 'With sage stuffing, roast potatoes, seasonal vegetables', allergens: ['gluten', 'dairy'] },
        { id: 'beef', name: 'Roast Beef Wellington', description: 'With mushroom duxelles, roasted root vegetables', allergens: ['gluten', 'dairy', 'eggs'] },
        { id: 'salmon-main', name: 'Pan-Seared Scottish Salmon', description: 'With lemon herb butter, crushed potatoes', allergens: ['fish', 'dairy'] },
        { id: 'vegetarian', name: 'Stuffed Portobello Mushroom (V)', description: 'With quinoa, cranberries, and roasted vegetables', allergens: ['nuts'] }
      ]),
      dessertOptions: JSON.stringify([
        { id: 'christmas-pudding', name: 'Traditional Christmas Pudding', description: 'With brandy butter and vanilla custard', allergens: ['gluten', 'dairy', 'eggs'] },
        { id: 'cheesecake', name: 'Bailey\'s Cheesecake', description: 'With chocolate sauce and shortbread', allergens: ['dairy', 'eggs', 'gluten'] },
        { id: 'trifle', name: 'Scottish Tablet Trifle', description: 'Layers of sponge, cream, and tablet pieces', allergens: ['dairy', 'eggs', 'gluten'] }
      ])
    }
  })
  
  console.log('✅ Test events created:')
  console.log(`- Golf Outing: ${golfOuting.id}`)
  console.log(`- AGM Event: ${agmEvent.id}`)
  console.log(`- Christmas Dinner: ${christmasEvent.id}`)
  
  return { golfOuting, agmEvent, christmasEvent }
}

async function main() {
  try {
    const users = await setupTestData()
    const events = await createTestEvents()
    
    console.log('\n🚀 Test environment ready!')
    console.log('Next steps:')
    console.log('1. Login as admin: admin@irishgolfsocietyscotland.com / admin123')
    console.log('2. View events in admin dashboard')
    console.log('3. Login as test members to create bookings')
    console.log('4. Run the test booking script')
    
  } catch (error) {
    console.error('❌ Error setting up test data:', error)
  } finally {
    await prisma.$disconnect()
  }
}

if (require.main === module) {
  main()
}

module.exports = { setupTestData, createTestEvents }