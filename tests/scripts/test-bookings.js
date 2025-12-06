const { PrismaClient } = require('@prisma/client')

const prisma = new PrismaClient()

async function createTestBookings() {
  console.log('📝 Creating test bookings...')
  
  // Get test users and events
  const testUsers = await prisma.user.findMany({
    where: { email: { contains: 'test' } },
    orderBy: { email: 'asc' }
  })
  
  const events = await prisma.outing.findMany({
    where: { name: { contains: 'TEST' } },
    include: { menu: true }
  })
  
  const golfOuting = events.find(e => e.eventType === 'golf_outing')
  const agmEvent = events.find(e => e.eventType === 'agm') 
  const christmasEvent = events.find(e => e.eventType === 'christmas_dinner')
  
  if (!golfOuting || !agmEvent || !christmasEvent) {
    throw new Error('Test events not found. Run test-data-setup.js first.')
  }
  
  console.log('Creating bookings for Golf Outing...')
  
  // Test Seamus - Solo booking with meals
  await prisma.booking.create({
    data: {
      userId: testUsers[0].id, // Test Seamus
      outingId: golfOuting.id,
      memberHandicap: 12.5,
      guests: JSON.stringify([]),
      memberMeals: JSON.stringify({
        mainCourse: 'Steak & Ale Pie',
        dessert: 'Sticky Toffee Pudding',
        specialRequests: 'No mushrooms please'
      }),
      guestMeals: JSON.stringify([]),
      totalCost: 125.00,
      status: 'confirmed',
      paymentStatus: 'paid'
    }
  })
  
  // Test Paddy - With 2 guests and meals
  await prisma.booking.create({
    data: {
      userId: testUsers[1].id, // Test Paddy
      outingId: golfOuting.id,
      memberHandicap: 18.0,
      guests: JSON.stringify([
        { name: 'John Smith', handicap: 14.5 },
        { name: 'Mike Jones', handicap: 22.0 }
      ]),
      memberMeals: JSON.stringify({
        mainCourse: 'Fish & Chips',
        dessert: 'Scottish Tablet Ice Cream'
      }),
      guestMeals: JSON.stringify([
        { mainCourse: 'Chicken Caesar Salad', dessert: 'Sticky Toffee Pudding' },
        { mainCourse: 'Steak & Ale Pie', dessert: 'Scottish Tablet Ice Cream' }
      ]),
      totalCost: 405.00, // 125 + 140 + 140
      status: 'confirmed',
      paymentStatus: 'pending'
    }
  })
  
  // Test Brendan - Single guest
  await prisma.booking.create({
    data: {
      userId: testUsers[2].id, // Test Brendan
      outingId: golfOuting.id,
      memberHandicap: 8.2,
      guests: JSON.stringify([
        { name: 'David Wilson', handicap: 16.8 }
      ]),
      memberMeals: JSON.stringify({
        mainCourse: 'Chicken Caesar Salad',
        dessert: 'Sticky Toffee Pudding'
      }),
      guestMeals: JSON.stringify([
        { mainCourse: 'Fish & Chips', dessert: 'Scottish Tablet Ice Cream' }
      ]),
      totalCost: 265.00, // 125 + 140
      status: 'confirmed', 
      paymentStatus: 'paid'
    }
  })
  
  console.log('Creating bookings for AGM...')
  
  // AGM bookings (no guests, no meals)
  await prisma.booking.create({
    data: {
      userId: testUsers[0].id, // Test Seamus
      outingId: agmEvent.id,
      memberHandicap: null, // No handicap for AGM
      guests: JSON.stringify([]),
      memberMeals: JSON.stringify({}),
      guestMeals: JSON.stringify([]),
      dietaryRequirements: 'Vegetarian lunch preferred',
      totalCost: 15.00,
      status: 'confirmed',
      paymentStatus: 'paid'
    }
  })
  
  await prisma.booking.create({
    data: {
      userId: testUsers[2].id, // Test Brendan
      outingId: agmEvent.id,
      memberHandicap: null,
      guests: JSON.stringify([]),
      memberMeals: JSON.stringify({}),
      guestMeals: JSON.stringify([]),
      totalCost: 15.00,
      status: 'confirmed',
      paymentStatus: 'paid'
    }
  })
  
  await prisma.booking.create({
    data: {
      userId: testUsers[3].id, // Test Liam
      outingId: agmEvent.id,
      memberHandicap: null,
      guests: JSON.stringify([]),
      memberMeals: JSON.stringify({}),
      guestMeals: JSON.stringify([]),
      dietaryRequirements: 'Gluten-free options needed',
      totalCost: 15.00,
      status: 'confirmed',
      paymentStatus: 'pending'
    }
  })
  
  console.log('Creating bookings for Christmas Dinner...')
  
  // Christmas Dinner - with starters, mains, desserts
  await prisma.booking.create({
    data: {
      userId: testUsers[0].id, // Test Seamus
      outingId: christmasEvent.id,
      memberHandicap: null, // No handicap for dinner
      guests: JSON.stringify([
        { name: 'Mary O\'Connor', handicap: null }
      ]),
      memberMeals: JSON.stringify({
        starter: 'Smoked Scottish Salmon',
        mainCourse: 'Traditional Roast Turkey',
        dessert: 'Traditional Christmas Pudding',
        specialRequests: 'Table near the window if possible'
      }),
      guestMeals: JSON.stringify([{
        starter: 'Roasted Butternut Squash Soup (V)',
        mainCourse: 'Pan-Seared Scottish Salmon',
        dessert: 'Bailey\'s Cheesecake'
      }]),
      totalCost: 180.00, // 85 + 95
      status: 'confirmed',
      paymentStatus: 'paid'
    }
  })
  
  await prisma.booking.create({
    data: {
      userId: testUsers[1].id, // Test Paddy 
      outingId: christmasEvent.id,
      memberHandicap: null,
      guests: JSON.stringify([]),
      memberMeals: JSON.stringify({
        starter: 'Traditional Haggis Bon Bons',
        mainCourse: 'Roast Beef Wellington', 
        dessert: 'Scottish Tablet Trifle'
      }),
      guestMeals: JSON.stringify([]),
      totalCost: 85.00,
      status: 'confirmed',
      paymentStatus: 'pending'
    }
  })
  
  await prisma.booking.create({
    data: {
      userId: testUsers[2].id, // Test Brendan
      outingId: christmasEvent.id,
      memberHandicap: null,
      guests: JSON.stringify([
        { name: 'Susan Burke', handicap: null }
      ]),
      memberMeals: JSON.stringify({
        starter: 'Smoked Scottish Salmon',
        mainCourse: 'Stuffed Portobello Mushroom (V)',
        dessert: 'Bailey\'s Cheesecake',
        specialRequests: 'Both vegetarian options please'
      }),
      guestMeals: JSON.stringify([{
        starter: 'Roasted Butternut Squash Soup (V)',
        mainCourse: 'Stuffed Portobello Mushroom (V)', 
        dessert: 'Traditional Christmas Pudding'
      }]),
      totalCost: 180.00, // 85 + 95
      status: 'confirmed',
      paymentStatus: 'paid'
    }
  })
  
  console.log('✅ Test bookings created successfully!')
  
  // Generate summary statistics
  const bookingStats = await prisma.booking.groupBy({
    by: ['status', 'paymentStatus'],
    _count: { id: true },
    _sum: { totalCost: true }
  })
  
  console.log('\n📊 Booking Statistics:')
  bookingStats.forEach(stat => {
    console.log(`- ${stat.status}/${stat.paymentStatus}: ${stat._count.id} bookings, £${stat._sum.totalCost?.toFixed(2) || '0.00'}`)
  })
  
  const eventStats = await prisma.outing.findMany({
    where: { name: { contains: 'TEST' } },
    include: {
      _count: { select: { bookings: true } },
      bookings: { select: { totalCost: true } }
    }
  })
  
  console.log('\n🏌️ Event Statistics:')
  eventStats.forEach(event => {
    const totalRevenue = event.bookings.reduce((sum, booking) => sum + booking.totalCost, 0)
    console.log(`- ${event.name}: ${event._count.bookings} bookings, £${totalRevenue.toFixed(2)} revenue`)
  })
}

async function main() {
  try {
    await createTestBookings()
    console.log('\n🎉 Test bookings setup complete!')
    console.log('Next: Check admin dashboard to verify all data appears correctly')
  } catch (error) {
    console.error('❌ Error creating test bookings:', error)
  } finally {
    await prisma.$disconnect()
  }
}

if (require.main === module) {
  main()
}

module.exports = { createTestBookings }