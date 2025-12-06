const { PrismaClient } = require('@prisma/client')

const prisma = new PrismaClient()

function getRandomElements(array, count) {
  const shuffled = array.slice().sort(() => 0.5 - Math.random())
  return shuffled.slice(0, count)
}

function generateGuestName() {
  const firstNames = ['John', 'David', 'Michael', 'James', 'Robert', 'William', 'Richard', 'Thomas', 'Mark', 'Andrew',
                     'Sarah', 'Emma', 'Louise', 'Jennifer', 'Michelle', 'Amanda', 'Lisa', 'Karen', 'Helen', 'Claire']
  const surnames = ['Smith', 'Johnson', 'Brown', 'Davis', 'Miller', 'Wilson', 'Moore', 'Taylor', 'Anderson', 'Thomas',
                   'Jackson', 'White', 'Harris', 'Martin', 'Thompson', 'Garcia', 'Martinez', 'Robinson', 'Clark', 'Lewis']
  
  const firstName = firstNames[Math.floor(Math.random() * firstNames.length)]
  const surname = surnames[Math.floor(Math.random() * surnames.length)]
  return `${firstName} ${surname}`
}

function generateGuestHandicap() {
  // Guests typically have higher handicaps
  const rand = Math.random()
  if (rand < 0.2) return Math.round(Math.random() * 10 + 15) // 15-25 (more common for guests)
  return 28 // Max handicap
}

async function createVolumeBookings() {
  console.log('📝 Creating high-volume booking scenarios...')
  
  // Get volume test data
  const members = await prisma.user.findMany({
    where: { email: { contains: 'volume.' } },
    orderBy: { memberNumber: 'asc' }
  })
  
  const events = await prisma.outing.findMany({
    where: { name: { contains: 'VOLUME TEST' } },
    include: { menu: true }
  })
  
  if (members.length === 0 || events.length === 0) {
    throw new Error('Volume test data not found. Run generate-volume-data.js first.')
  }
  
  console.log(`Found ${members.length} members and ${events.length} events`)
  
  const golfOuting = events.find(e => e.eventType === 'golf_outing')
  const agmEvent = events.find(e => e.eventType === 'agm')
  const christmasEvent = events.find(e => e.eventType === 'christmas_dinner')
  
  let totalBookings = 0
  let totalRevenue = 0
  
  // Golf Outing - Fill to near capacity (40-45 people total)
  console.log('Creating Golf Outing bookings...')
  const golfMembers = getRandomElements(members, 16) // 16 member bookings
  let golfPeople = 0
  
  for (const [index, member] of golfMembers.entries()) {
    // Vary guest count: some solo, some with 1-3 guests
    let guestCount = 0
    if (Math.random() < 0.7) { // 70% bring guests
      if (Math.random() < 0.4) guestCount = 1      // 40% bring 1 guest
      else if (Math.random() < 0.7) guestCount = 2  // 30% bring 2 guests  
      else guestCount = 3                           // 30% bring 3 guests
    }
    
    // Ensure we don't exceed capacity
    if (golfPeople + 1 + guestCount > golfOuting.capacity) {
      guestCount = Math.max(0, golfOuting.capacity - golfPeople - 1)
    }
    
    const guests = []
    for (let i = 0; i < guestCount; i++) {
      guests.push({
        name: generateGuestName(),
        handicap: generateGuestHandicap()
      })
    }
    
    // Generate realistic meal selections
    const mainOptions = ['Traditional Fish & Chips', 'Scottish Steak & Ale Pie', 'Chicken Supreme', 'Teriyaki Salmon', 'Gourmet Veggie Burger (V)', 'Braised Lamb Shank']
    const dessertOptions = ['Sticky Toffee Pudding', 'Triple Chocolate Brownie', 'Lemon Tart', 'Scottish Tablet Ice Cream']
    
    const memberMeals = {
      mainCourse: mainOptions[Math.floor(Math.random() * mainOptions.length)],
      dessert: dessertOptions[Math.floor(Math.random() * dessertOptions.length)]
    }
    
    if (Math.random() < 0.3) { // 30% have special requests
      memberMeals.specialRequests = ['No mushrooms', 'Extra vegetables', 'Sauce on the side', 'Well done steak'][Math.floor(Math.random() * 4)]
    }
    
    const guestMeals = guests.map(() => ({
      mainCourse: mainOptions[Math.floor(Math.random() * mainOptions.length)],
      dessert: dessertOptions[Math.floor(Math.random() * dessertOptions.length)]
    }))
    
    const totalCost = golfOuting.memberPrice + (guests.length * golfOuting.guestPrice)
    const paymentStatus = Math.random() < 0.8 ? 'paid' : 'pending' // 80% paid
    
    await prisma.booking.create({
      data: {
        userId: member.id,
        outingId: golfOuting.id,
        memberHandicap: member.handicap,
        guests: JSON.stringify(guests),
        memberMeals: JSON.stringify(memberMeals),
        guestMeals: JSON.stringify(guestMeals),
        totalCost,
        status: 'confirmed',
        paymentStatus
      }
    })
    
    golfPeople += 1 + guests.length
    totalBookings++
    totalRevenue += totalCost
    
    if ((index + 1) % 5 === 0) {
      console.log(`  Created ${index + 1}/${golfMembers.length} golf bookings (${golfPeople} people)...`)
    }
  }
  
  console.log(`✅ Golf Outing: ${golfMembers.length} bookings, ${golfPeople} people`)
  
  // AGM Event - High attendance (60-70 members)
  console.log('Creating AGM bookings...')
  const agmMembers = getRandomElements(members, 65) // 65 member bookings
  
  for (const [index, member] of agmMembers.entries()) {
    const dietaryRequirements = Math.random() < 0.3 ? 
      ['Vegetarian preferred', 'Gluten-free required', 'No dairy products', 'No nuts please'][Math.floor(Math.random() * 4)] : 
      undefined
    
    const paymentStatus = Math.random() < 0.9 ? 'paid' : 'pending' // 90% paid for AGM
    
    await prisma.booking.create({
      data: {
        userId: member.id,
        outingId: agmEvent.id,
        memberHandicap: null,
        guests: JSON.stringify([]),
        memberMeals: JSON.stringify({}),
        guestMeals: JSON.stringify([]),
        dietaryRequirements,
        totalCost: agmEvent.memberPrice,
        status: 'confirmed',
        paymentStatus
      }
    })
    
    totalBookings++
    totalRevenue += agmEvent.memberPrice
    
    if ((index + 1) % 10 === 0) {
      console.log(`  Created ${index + 1}/${agmMembers.length} AGM bookings...`)
    }
  }
  
  console.log(`✅ AGM: ${agmMembers.length} bookings`)
  
  // Christmas Dinner - Near capacity (45 people = 23 members + 22 partners)
  console.log('Creating Christmas Dinner bookings...')
  const christmasMembers = getRandomElements(
    members.filter(m => !agmMembers.includes(m)), // Don't overlap too much with AGM
    25
  )
  
  let christmasPeople = 0
  let christmasBookingCount = 0
  
  for (const [index, member] of christmasMembers.entries()) {
    // Stop if we're at capacity
    if (christmasPeople >= christmasEvent.capacity) break
    
    // 80% bring a partner, 20% attend solo
    const hasPartner = Math.random() < 0.8 && christmasPeople < christmasEvent.capacity - 1
    
    const guests = hasPartner ? [{
      name: generateGuestName(),
      handicap: null // No handicap needed for dinner
    }] : []
    
    // Christmas dinner has starters, mains, desserts
    const starterOptions = ['Smoked Scottish Salmon', 'Roasted Parsnip & Apple Soup (V)', 'Traditional Haggis Bon Bons', 'Pan-Seared Scallops', 'Chicken Liver Parfait']
    const mainOptions = ['Traditional Roast Turkey', 'Beef Wellington', 'Festive Glazed Salmon', 'Duck Leg Confit', 'Roasted Venison Loin', 'Wild Mushroom Wellington (V)']
    const dessertOptions = ['Traditional Christmas Pudding', 'Chocolate Yule Log', 'Bailey\'s Cheesecake', 'Deconstructed Mince Pie', 'Scottish Tablet Trifle']
    
    const memberMeals = {
      starter: starterOptions[Math.floor(Math.random() * starterOptions.length)],
      mainCourse: mainOptions[Math.floor(Math.random() * mainOptions.length)],
      dessert: dessertOptions[Math.floor(Math.random() * dessertOptions.length)]
    }
    
    if (Math.random() < 0.4) { // 40% have special requests
      memberMeals.specialRequests = [
        'Window table please', 'Vegetarian options preferred', 'No alcohol in sauces', 
        'Both meals vegetarian', 'Anniversary celebration', 'Dietary restrictions as discussed'
      ][Math.floor(Math.random() * 6)]
    }
    
    const guestMeals = guests.map(() => ({
      starter: starterOptions[Math.floor(Math.random() * starterOptions.length)],
      mainCourse: mainOptions[Math.floor(Math.random() * mainOptions.length)],
      dessert: dessertOptions[Math.floor(Math.random() * dessertOptions.length)]
    }))
    
    const totalCost = christmasEvent.memberPrice + (guests.length * christmasEvent.guestPrice)
    const paymentStatus = Math.random() < 0.85 ? 'paid' : 'pending' // 85% paid
    
    await prisma.booking.create({
      data: {
        userId: member.id,
        outingId: christmasEvent.id,
        memberHandicap: null,
        guests: JSON.stringify(guests),
        memberMeals: JSON.stringify(memberMeals),
        guestMeals: JSON.stringify(guestMeals),
        totalCost,
        status: 'confirmed',
        paymentStatus
      }
    })
    
    christmasPeople += 1 + guests.length
    christmasBookingCount++
    totalBookings++
    totalRevenue += totalCost
    
    if ((index + 1) % 5 === 0) {
      console.log(`  Created ${index + 1} Christmas bookings (${christmasPeople} people)...`)
    }
  }
  
  console.log(`✅ Christmas Dinner: ${christmasBookingCount} bookings, ${christmasPeople} people`)
  
  // Generate some additional realistic scenarios
  console.log('Creating additional booking scenarios...')
  
  // Some members book multiple events
  const multiEventMembers = getRandomElements(
    members.filter(m => ![...golfMembers, ...agmMembers, ...christmasMembers].includes(m)), 
    15
  )
  
  for (const member of multiEventMembers) {
    // Book both golf and christmas
    if (golfPeople < golfOuting.capacity - 2 && Math.random() < 0.6) {
      // Solo golf booking
      await prisma.booking.create({
        data: {
          userId: member.id,
          outingId: golfOuting.id,
          memberHandicap: member.handicap,
          guests: JSON.stringify([]),
          memberMeals: JSON.stringify({
            mainCourse: 'Traditional Fish & Chips',
            dessert: 'Sticky Toffee Pudding'
          }),
          guestMeals: JSON.stringify([]),
          totalCost: golfOuting.memberPrice,
          status: 'confirmed',
          paymentStatus: Math.random() < 0.8 ? 'paid' : 'pending'
        }
      })
      golfPeople += 1
      totalBookings++
      totalRevenue += golfOuting.memberPrice
    }
    
    // AGM booking
    if (Math.random() < 0.8) {
      await prisma.booking.create({
        data: {
          userId: member.id,
          outingId: agmEvent.id,
          memberHandicap: null,
          guests: JSON.stringify([]),
          memberMeals: JSON.stringify({}),
          guestMeals: JSON.stringify([]),
          totalCost: agmEvent.memberPrice,
          status: 'confirmed',
          paymentStatus: 'paid'
        }
      })
      totalBookings++
      totalRevenue += agmEvent.memberPrice
    }
  }
  
  console.log(`✅ Added multi-event bookings`)
  
  console.log('\n📊 Volume Booking Generation Complete!')
  console.log('=' .repeat(40))
  console.log(`📝 Total Bookings Created: ${totalBookings}`)
  console.log(`💰 Total Revenue Generated: £${totalRevenue.toFixed(2)}`)
  console.log(`🏌️ Golf Outing: ${golfPeople}/${golfOuting.capacity} people`)
  console.log(`🏛️  AGM: ${agmMembers.length + multiEventMembers.filter(() => Math.random() < 0.8).length}/${agmEvent.capacity} people`)
  console.log(`🎄 Christmas: ${christmasPeople}/${christmasEvent.capacity} people`)
  
  return {
    totalBookings,
    totalRevenue,
    capacities: {
      golf: `${golfPeople}/${golfOuting.capacity}`,
      agm: `${agmMembers.length}/${agmEvent.capacity}`, 
      christmas: `${christmasPeople}/${christmasEvent.capacity}`
    }
  }
}

async function main() {
  try {
    const result = await createVolumeBookings()
    console.log('\n🎯 Ready for high-volume testing!')
    console.log('Next: Test admin dashboard and member interfaces with this data volume')
  } catch (error) {
    console.error('❌ Error creating volume bookings:', error)
  } finally {
    await prisma.$disconnect()
  }
}

if (require.main === module) {
  main()
}

module.exports = { createVolumeBookings }