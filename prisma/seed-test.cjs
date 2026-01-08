/**
 * Test Database Seed Script
 *
 * Creates test users and data for E2E testing.
 * Run with: npm run db:seed:local or npm run db:seed:neon
 */

const { PrismaClient } = require('@prisma/client')
const bcrypt = require('bcryptjs')
require('dotenv').config({ path: '.env.test.local' })
require('dotenv').config({ path: '.env.docker' })

const prisma = new PrismaClient()

// Get passwords from environment variables
const ADMIN_PASSWORD = process.env.E2E_ADMIN_PASSWORD
const TEST_PASSWORD = process.env.E2E_TEST_PASSWORD || process.env.E2E_MEMBER_PASSWORD
const MEMBER_PASSWORD = process.env.E2E_MEMBER_PASSWORD || 'member123'

if (!ADMIN_PASSWORD || !TEST_PASSWORD) {
  console.error('❌ Error: E2E_ADMIN_PASSWORD and E2E_TEST_PASSWORD (or E2E_MEMBER_PASSWORD) must be set')
  console.error('   Set these in .env.test.local or .env.docker')
  process.exit(1)
}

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
  console.log('🌱 Seeding test database...\n')

  // Hash passwords from environment variables
  const adminPassword = await bcrypt.hash(ADMIN_PASSWORD, 12)
  const testPassword = await bcrypt.hash(TEST_PASSWORD, 12)
  const memberPassword = await bcrypt.hash(MEMBER_PASSWORD, 12)

  // Create admin user (E2E admin)
  const adminName = 'IGSS Administrator'
  const admin = await prisma.user.upsert({
    where: { email: 'admin@irishgolfsocietyscotland.com' },
    update: { passwordHash: adminPassword },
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
  console.log('✅ Admin user created')

  // Create 30 test members (testmember1-30@test.com)
  const testMembers = []
  for (let i = 1; i <= 30; i++) {
    const memberName = `Test Member ${i}`
    const memberNumber = `IGS${String(i).padStart(3, '0')}`
    const member = await prisma.user.upsert({
      where: { email: `testmember${i}@test.com` },
      update: { passwordHash: testPassword },
      create: {
        email: `testmember${i}@test.com`,
        passwordHash: testPassword,
        name: memberName,
        memberNumber: memberNumber,
        handicap: 10 + (i % 20), // Handicaps 10-29
        phone: `07700 90${String(1000 + i)}`,
        subscriptionReference: generateSubscriptionReference(memberName, memberNumber)
      }
    })
    testMembers.push(member)
  }
  console.log('✅ 30 test members created (testmember1-30@test.com)')

  // Create demo member (Seamus)
  const seamusName = "Seamus O'Connor"
  const seamus = await prisma.user.upsert({
    where: { email: 'seamus@email.com' },
    update: { passwordHash: memberPassword },
    create: {
      email: 'seamus@email.com',
      passwordHash: memberPassword,
      name: seamusName,
      memberNumber: 'IGS031',
      handicap: 12,
      phone: '07700 900123',
      subscriptionReference: generateSubscriptionReference(seamusName, 'IGS031')
    }
  })
  console.log('✅ Demo member created (seamus@email.com / member123)')

  // Seed common starter options
  const starterOptions = [
    { name: 'Soup of the Day', description: 'Homemade soup served with crusty bread', allergens: JSON.stringify(['gluten']), sortOrder: 1 },
    { name: 'Prawn Cocktail', description: 'Prawns with Marie Rose sauce', allergens: JSON.stringify(['shellfish', 'eggs']), sortOrder: 2 },
    { name: 'Chicken Liver Pâté', description: 'Smooth pâté with toast and chutney', allergens: JSON.stringify(['gluten']), sortOrder: 3 },
    { name: 'Melon & Parma Ham', description: 'Fresh melon with Italian ham', allergens: JSON.stringify([]), sortOrder: 4 }
  ]

  // Check existing and only create new ones
  const existingStarters = await prisma.commonStarter.findMany()
  const existingStarterNames = existingStarters.map(s => s.name)
  for (const starter of starterOptions) {
    if (!existingStarterNames.includes(starter.name)) {
      await prisma.commonStarter.create({ data: starter })
    }
  }
  console.log('✅ 4 starter options created')

  // Seed common main course options
  const mainCourseOptions = [
    { name: 'Roast Chicken', description: 'Roast chicken with vegetables and potatoes', allergens: JSON.stringify([]), sortOrder: 1 },
    { name: 'Grilled Salmon', description: 'Salmon fillet with vegetables and potatoes', allergens: JSON.stringify(['fish']), sortOrder: 2 },
    { name: 'Sirloin Steak', description: 'Grilled steak with chips and vegetables', allergens: JSON.stringify([]), sortOrder: 3 },
    { name: 'Fish & Chips', description: 'Battered fish with chips and peas', allergens: JSON.stringify(['gluten', 'fish']), sortOrder: 4 },
    { name: 'Vegetarian Option (V)', description: 'Vegetable pasta or risotto', allergens: JSON.stringify(['gluten', 'dairy']), sortOrder: 5 }
  ]

  // Check existing and only create new ones
  const existingMains = await prisma.commonMainCourse.findMany()
  const existingMainNames = existingMains.map(m => m.name)
  for (const main of mainCourseOptions) {
    if (!existingMainNames.includes(main.name)) {
      await prisma.commonMainCourse.create({ data: main })
    }
  }
  console.log('✅ 5 main course options created')

  // Seed common dessert options
  const dessertOptions = [
    { name: 'Ice Cream', description: 'Vanilla, chocolate or strawberry', allergens: JSON.stringify(['dairy']), sortOrder: 1 },
    { name: 'Cheesecake', description: 'Creamy cheesecake with fruit', allergens: JSON.stringify(['dairy', 'eggs', 'gluten']), sortOrder: 2 },
    { name: 'Chocolate Brownie', description: 'Warm brownie with ice cream', allergens: JSON.stringify(['gluten', 'dairy', 'eggs']), sortOrder: 3 },
    { name: 'Fruit Salad', description: 'Fresh seasonal fruit', allergens: JSON.stringify([]), sortOrder: 4 }
  ]

  // Check existing and only create new ones
  const existingDesserts = await prisma.commonDessert.findMany()
  const existingDessertNames = existingDesserts.map(d => d.name)
  for (const dessert of dessertOptions) {
    if (!existingDessertNames.includes(dessert.name)) {
      await prisma.commonDessert.create({ data: dessert })
    }
  }
  console.log('✅ 4 dessert options created')

  console.log('\n========================================')
  console.log('🎉 Test database seeded successfully!')
  console.log('========================================\n')
  console.log('👤 Admin User:')
  console.log('   admin@irishgolfsocietyscotland.com (password from E2E_ADMIN_PASSWORD)\n')
  console.log('👥 Test Members (30):')
  console.log('   testmember1@test.com through testmember30@test.com')
  console.log('   Password from E2E_TEST_PASSWORD env var\n')
  console.log('👤 Demo Member:')
  console.log('   seamus@email.com (password from E2E_MEMBER_PASSWORD)\n')
  console.log('🍽️  Menu Options: 4 starters, 5 mains, 4 desserts\n')
}

main()
  .catch((e) => {
    console.error('❌ Seed failed:', e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
