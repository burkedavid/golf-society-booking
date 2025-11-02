const { PrismaClient } = require('@prisma/client')
const bcrypt = require('bcryptjs')
const { checkDatabaseSafety } = require('../lib/db-safety')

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
  const adminEmail = process.env.ADMIN_EMAIL || 'admin@irishgolfsocietyscotland.com'
  const adminPassword = process.env.ADMIN_PASSWORD
  const adminName = process.env.ADMIN_NAME || 'Admin User'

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
