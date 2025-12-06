/**
 * VOLUME TEST - DO NOT RUN IN PRODUCTION OR FREE TIER
 *
 * This script generates large volumes of test data for performance testing.
 * It creates hundreds of users, events, and bookings which will consume
 * significant database resources.
 *
 * ⚠️  WARNING: Only run this on development databases with sufficient capacity
 * ⚠️  NOT suitable for free tier databases
 */

const { PrismaClient } = require('@prisma/client')
const bcrypt = require('bcryptjs')

const prisma = new PrismaClient()

// Irish names for realistic test data
const irishFirstNames = [
  'Seamus', 'Paddy', 'Liam', 'Brendan', 'Declan', 'Conor', 'Aiden', 'Cian', 'Niall', 'Ronan',
  'Colm', 'Darragh', 'Eoin', 'Fionntan', 'Gavin', 'Hugh', 'Ian', 'James', 'Kevin', 'Luke',
  'Michael', 'Noel', 'Owen', 'Paul', 'Quinn', 'Ryan', 'Sean', 'Thomas', 'Ultan', 'Vincent',
  'William', 'Xavier', 'Yann', 'Zachary', 'Aaron', 'Barry', 'Cathal', 'Donal', 'Emmet', 'Finn',
  'Gerard', 'Henry', 'Ivan', 'Jack', 'Kenneth', 'Larry', 'Martin', 'Nathan', 'Oscar', 'Patrick',
  'Siobhan', 'Aoife', 'Brigid', 'Ciara', 'Deirdre', 'Eileen', 'Fiona', 'Grainne', 'Hannah', 'Iona',
  'Jennifer', 'Karen', 'Louise', 'Mary', 'Noreen', 'Orla', 'Patricia', 'Quinn', 'Ruth', 'Sarah',
  'Tara', 'Una', 'Victoria', 'Wendy', 'Xenia', 'Yvonne', 'Zoe', 'Anna', 'Brenda', 'Catherine',
  'Donna', 'Emma', 'Frances', 'Grace', 'Helen', 'Irene', 'Jackie', 'Kate', 'Linda', 'Margaret',
  'Nuala', 'Olive', 'Pauline', 'Rose', 'Susan', 'Teresa', 'Ursula', 'Valerie', 'Winifred', 'Ximena'
]

const irishSurnames = [
  'O\'Brien', 'O\'Connor', 'O\'Sullivan', 'Murphy', 'Kelly', 'Walsh', 'Smith', 'O\'Neill', 'Ryan', 'Byrne',
  'McCarthy', 'O\'Reilly', 'Doyle', 'Gallagher', 'O\'Doherty', 'Kennedy', 'Lynch', 'Murray', 'Quinn', 'Moore',
  'McLaughlin', 'Carroll', 'Connolly', 'Daly', 'O\'Connell', 'Wilson', 'Dunne', 'Griffin', 'Hayes', 'Martin',
  'Woods', 'Whelan', 'Burke', 'Collins', 'Fitzgerald', 'Leary', 'Harris', 'Kearney', 'Cross', 'Barry',
  'Sullivan', 'Scanlon', 'Sweeney', 'Kavanagh', 'Power', 'McGrath', 'Moran', 'Brady', 'Stewart', 'Casey',
  'Foley', 'Fitzpatrick', 'O\'Leary', 'McDonnell', 'Mac Carthy', 'O\'Mahony', 'Walshe', 'Mackey', 'Buckley', 'O\'Dwyer',
  'Higgins', 'Healy', 'O\'Callaghan', 'Boyle', 'Molloy', 'O\'Rourke', 'Costello', 'Lawlor', 'Farrell', 'Peters'
]

const golfClubs = [
  'Royal County Down', 'Ballybunion', 'Portmarnock', 'Waterville', 'Lahinch', 'Old Head', 'Adare Manor',
  'Mount Juliet', 'The K Club', 'Carton House', 'Druid\'s Glen', 'Druids Heath', 'European Club',
  'Trump International Doonbeg', 'Killarney Golf Club', 'Cork Golf Club', 'Galway Golf Club',
  'Rosses Point', 'Enniscrone', 'Carne Golf Links', 'Ballyliffin', 'Narin & Portnoo', 'Donegal Golf Club',
  'Murvagh', 'St Andrews', 'Turnberry', 'Royal Troon', 'Carnoustie', 'Gleneagles', 'Loch Lomond'
]

function generateRandomName() {
  const firstName = irishFirstNames[Math.floor(Math.random() * irishFirstNames.length)]
  const lastName = irishSurnames[Math.floor(Math.random() * irishSurnames.length)]
  return `${firstName} ${lastName}`
}

function generateEmail(name) {
  const cleanName = name.toLowerCase()
    .replace(/'/g, '')
    .replace(/\s+/g, '.')
    .replace(/[^a-z.]/g, '')
  return `volume.${cleanName}@testgolf.ie`
}

function generateHandicap() {
  // Realistic handicap distribution: more players around 10-20 range
  const rand = Math.random()
  if (rand < 0.1) return Math.round(Math.random() * 9 + 1) // 1-10 (10% - low handicaps)
  if (rand < 0.4) return Math.round(Math.random() * 8 + 11) // 11-18 (30% - mid handicaps)  
  if (rand < 0.7) return Math.round(Math.random() * 8 + 19) // 19-26 (30% - high handicaps)
  return 28 // 28 handicap (30% - beginners/max)
}

function generateSubscriptionStatus() {
  // 70% paid, 30% unpaid (more realistic)
  return Math.random() < 0.7
}

async function createVolumeMembers(count = 120) {
  console.log(`🏗️  Creating ${count} volume test members...`)
  
  const hashedPassword = await bcrypt.hash('volume123', 10)
  const members = []
  
  for (let i = 1; i <= count; i++) {
    const name = generateName()
    const subscriptionPaid = generateSubscriptionStatus()
    
    const member = {
      email: generateEmail(name),
      passwordHash: hashedPassword,
      name: name,
      memberNumber: `VIGS${String(i).padStart(3, '0')}`, // VIGS001, VIGS002, etc.
      handicap: generateHandicap(),
      homeGolfClub: golfClubs[Math.floor(Math.random() * golfClubs.length)],
      subscriptionPaid: subscriptionPaid,
      subscriptionYear: 2025,
      subscriptionPaidDate: subscriptionPaid ? new Date(2025, Math.floor(Math.random() * 3), Math.floor(Math.random() * 28) + 1) : null,
      role: 'member',
      phone: `+353 ${Math.floor(Math.random() * 90 + 10)} ${Math.floor(Math.random() * 9000000 + 1000000)}`
    }
    
    members.push(member)
    
    if (i % 20 === 0) {
      console.log(`  Created ${i}/${count} members...`)
    }
  }
  
  // Create members in batches for better performance
  const batchSize = 50
  let created = 0
  
  for (let i = 0; i < members.length; i += batchSize) {
    const batch = members.slice(i, i + batchSize)
    await prisma.user.createMany({
      data: batch,
      skipDuplicates: true
    })
    created += batch.length
    console.log(`  Inserted ${created}/${count} members to database...`)
  }
  
  console.log(`✅ Created ${count} volume test members`)
  
  return members
}

function generateName() {
  return generateRandomName()
}

async function createHighCapacityEvents() {
  console.log('🏌️ Creating high-capacity test events...')
  
  const events = []
  
  // Large Golf Outing - Full capacity
  const golfOuting = await prisma.outing.create({
    data: {
      name: 'VOLUME TEST - Championship Golf Tournament',
      description: 'Large scale golf tournament to test system capacity with full member participation',
      eventType: 'golf_outing',
      date: new Date('2025-09-20T08:00:00Z'),
      time: '08:00',
      venue: 'St Andrews Old Course, Fife',
      capacity: 48, // 16 groups of 3, allowing for guests
      memberPrice: 150.00,
      guestPrice: 165.00,
      maxGuests: 3,
      guestLabel: 'Guest',
      registrationDeadline: new Date('2025-09-15T23:59:59Z'),
      mealOrderingEnabled: true,
      mealOrderingDeadline: new Date('2025-09-17T23:59:59Z'),
      status: 'open'
    }
  })
  events.push(golfOuting)
  
  // Create comprehensive menu for golf outing
  await prisma.menu.create({
    data: {
      outingId: golfOuting.id,
      starterOptions: JSON.stringify([]),
      mainCourseOptions: JSON.stringify([
        { id: 'fish-chips', name: 'Traditional Fish & Chips', description: 'Beer battered haddock, hand cut chips, mushy peas, tartare sauce', allergens: ['gluten', 'fish', 'eggs'] },
        { id: 'steak-pie', name: 'Scottish Steak & Ale Pie', description: 'Tender beef in rich gravy, puff pastry, mashed potatoes, seasonal vegetables', allergens: ['gluten', 'dairy'] },
        { id: 'chicken-supreme', name: 'Chicken Supreme', description: 'Pan-seared chicken breast, creamy mushroom sauce, roasted vegetables', allergens: ['dairy'] },
        { id: 'salmon-teriyaki', name: 'Teriyaki Salmon', description: 'Glazed Scottish salmon, jasmine rice, stir-fried vegetables', allergens: ['fish', 'soy'] },
        { id: 'veggie-burger', name: 'Gourmet Veggie Burger (V)', description: 'Plant-based patty, brioche bun, sweet potato fries', allergens: ['gluten', 'soy'] },
        { id: 'lamb-shank', name: 'Braised Lamb Shank', description: 'Slow-cooked lamb, rosemary jus, garlic mashed potatoes', allergens: [] }
      ]),
      dessertOptions: JSON.stringify([
        { id: 'sticky-toffee', name: 'Sticky Toffee Pudding', description: 'Warm sponge pudding, toffee sauce, vanilla ice cream', allergens: ['dairy', 'eggs', 'gluten'] },
        { id: 'chocolate-brownie', name: 'Triple Chocolate Brownie', description: 'Rich brownie, chocolate sauce, whipped cream', allergens: ['dairy', 'eggs', 'gluten'] },
        { id: 'lemon-tart', name: 'Lemon Tart', description: 'Zesty lemon curd, shortbread pastry, berry compote', allergens: ['dairy', 'eggs', 'gluten'] },
        { id: 'ice-cream', name: 'Scottish Tablet Ice Cream', description: 'Homemade tablet flavored ice cream, shortbread biscuit', allergens: ['dairy'] }
      ])
    }
  })
  
  // Large AGM - High capacity meeting
  const agmEvent = await prisma.outing.create({
    data: {
      name: 'VOLUME TEST - Annual General Meeting 2025',
      description: 'Annual general meeting with large member attendance expected',
      eventType: 'agm',
      date: new Date('2025-09-25T14:00:00Z'),
      time: '14:00',
      venue: 'Glasgow Grand Central Hotel, Grand Ballroom',
      capacity: 80, // Large meeting room
      memberPrice: 25.00,
      guestPrice: null,
      maxGuests: 0,
      guestLabel: '',
      registrationDeadline: new Date('2025-09-23T23:59:59Z'),
      mealOrderingEnabled: false,
      status: 'open'
    }
  })
  events.push(agmEvent)
  
  // Large Christmas Dinner - Near capacity
  const christmasEvent = await prisma.outing.create({
    data: {
      name: 'VOLUME TEST - Christmas Gala Dinner 2025',
      description: 'Grand Christmas celebration with three-course dinner for members and partners',
      eventType: 'christmas_dinner',
      date: new Date('2025-12-15T19:30:00Z'),
      time: '19:30',
      venue: 'Edinburgh Castle, Great Hall',
      capacity: 50, // 25 members + 25 partners max
      memberPrice: 120.00,
      guestPrice: 130.00,
      maxGuests: 1,
      guestLabel: 'Partner/Spouse',
      registrationDeadline: new Date('2025-12-01T23:59:59Z'),
      mealOrderingEnabled: true,
      mealOrderingDeadline: new Date('2025-12-08T23:59:59Z'),
      status: 'open'
    }
  })
  events.push(christmasEvent)
  
  // Create extensive Christmas menu
  await prisma.menu.create({
    data: {
      outingId: christmasEvent.id,
      starterOptions: JSON.stringify([
        { id: 'smoked-salmon', name: 'Smoked Scottish Salmon', description: 'Oak-smoked salmon, dill cream cheese, capers, oatcakes', allergens: ['fish', 'dairy', 'gluten'] },
        { id: 'soup-parsnip', name: 'Roasted Parsnip & Apple Soup (V)', description: 'Creamy soup with crispy parsnip chips and apple oil', allergens: [] },
        { id: 'haggis-bites', name: 'Traditional Haggis Bon Bons', description: 'Crispy haggis balls with whisky cream sauce', allergens: ['gluten', 'dairy'] },
        { id: 'scallops', name: 'Pan-Seared Scallops', description: 'With black pudding and cauliflower purée', allergens: [] },
        { id: 'chicken-liver', name: 'Chicken Liver Parfait', description: 'Smooth parfait with Cumberland sauce and toasted brioche', allergens: ['dairy', 'eggs', 'gluten'] }
      ]),
      mainCourseOptions: JSON.stringify([
        { id: 'turkey-traditional', name: 'Traditional Roast Turkey', description: 'Free-range turkey, sage stuffing, roast potatoes, Brussels sprouts, cranberry sauce', allergens: ['gluten', 'dairy'] },
        { id: 'beef-wellington', name: 'Beef Wellington', description: 'Fillet of beef wrapped in puff pastry with mushroom duxelles', allergens: ['gluten', 'dairy', 'eggs'] },
        { id: 'salmon-festive', name: 'Festive Glazed Salmon', description: 'Scottish salmon with honey and whisky glaze, fondant potatoes', allergens: ['fish'] },
        { id: 'duck-confit', name: 'Duck Leg Confit', description: 'Slow-cooked duck with cherry sauce and dauphinoise potatoes', allergens: ['dairy'] },
        { id: 'venison-loin', name: 'Roasted Venison Loin', description: 'Highland venison with juniper jus and roasted root vegetables', allergens: [] },
        { id: 'mushroom-wellington', name: 'Wild Mushroom Wellington (V)', description: 'Mixed mushrooms in puff pastry with red wine jus', allergens: ['gluten'] }
      ]),
      dessertOptions: JSON.stringify([
        { id: 'christmas-pudding', name: 'Traditional Christmas Pudding', description: 'Rich fruit pudding with brandy butter and custard', allergens: ['gluten', 'dairy', 'eggs'] },
        { id: 'chocolate-yule', name: 'Chocolate Yule Log', description: 'Chocolate sponge with chestnut cream and gold leaf', allergens: ['dairy', 'eggs', 'gluten', 'nuts'] },
        { id: 'baileys-cheesecake', name: 'Bailey\'s Cheesecake', description: 'Rich cheesecake with chocolate sauce and shortbread', allergens: ['dairy', 'eggs', 'gluten'] },
        { id: 'mince-pie', name: 'Deconstructed Mince Pie', description: 'Spiced mincemeat, pastry shards, brandy ice cream', allergens: ['gluten', 'dairy', 'eggs'] },
        { id: 'trifle-scottish', name: 'Scottish Tablet Trifle', description: 'Layers of sponge, cream, tablet pieces and whisky', allergens: ['dairy', 'eggs', 'gluten'] }
      ])
    }
  })
  
  console.log(`✅ Created ${events.length} high-capacity events:`)
  events.forEach(event => {
    console.log(`  - ${event.name} (capacity: ${event.capacity})`)
  })
  
  return events
}

async function cleanupVolumeData() {
  console.log('🧹 Cleaning up existing volume test data...')
  
  // Delete volume test bookings
  const deletedBookings = await prisma.booking.deleteMany({
    where: {
      user: { email: { contains: 'volume.' } }
    }
  })
  console.log(`✓ Deleted ${deletedBookings.count} volume bookings`)
  
  // Delete volume test menus  
  const deletedMenus = await prisma.menu.deleteMany({
    where: {
      outing: { name: { contains: 'VOLUME TEST' } }
    }
  })
  console.log(`✓ Deleted ${deletedMenus.count} volume menus`)
  
  // Delete volume test outings
  const deletedOutings = await prisma.outing.deleteMany({
    where: {
      name: { contains: 'VOLUME TEST' }
    }
  })
  console.log(`✓ Deleted ${deletedOutings.count} volume outings`)
  
  // Delete volume test users
  const deletedUsers = await prisma.user.deleteMany({
    where: {
      email: { contains: 'volume.' }
    }
  })
  console.log(`✓ Deleted ${deletedUsers.count} volume users`)
  
  console.log('✅ Volume data cleanup complete!')
}

async function generateVolumeTestData(memberCount = 120) {
  const startTime = Date.now()
  console.log('🚀 Generating High-Volume Test Data')
  console.log('=' .repeat(50))
  
  try {
    // Clean up any existing volume data
    await cleanupVolumeData()
    
    // Create members
    const members = await createVolumeMembers(memberCount)
    
    // Create high-capacity events
    const events = await createHighCapacityEvents()
    
    const endTime = Date.now()
    const duration = ((endTime - startTime) / 1000).toFixed(2)
    
    console.log('\n✅ Volume test data generation complete!')
    console.log(`⏱️  Generated in ${duration} seconds`)
    console.log(`👥 Created ${memberCount} members`)
    console.log(`🏌️ Created ${events.length} high-capacity events`)
    console.log('\nNext step: Run booking generation script')
    
    return { members, events }
    
  } catch (error) {
    console.error('❌ Error generating volume data:', error)
    throw error
  }
}

async function main() {
  try {
    await generateVolumeTestData()
  } catch (error) {
    console.error('❌ Volume data generation failed:', error)
  } finally {
    await prisma.$disconnect()
  }
}

if (require.main === module) {
  main()
}

module.exports = { 
  generateVolumeTestData,
  createVolumeMembers, 
  createHighCapacityEvents,
  cleanupVolumeData 
}