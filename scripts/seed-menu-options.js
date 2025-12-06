const { PrismaClient } = require('@prisma/client')

const prisma = new PrismaClient()

const COMMON_MAIN_COURSES = [
  {
    name: 'Clubhouse Steak Pie',
    description: 'Seasonal vegetables, Gravy, Fries',
    allergens: JSON.stringify(['gluten', 'dairy']),
    sortOrder: 1
  },
  {
    name: 'Roasted Chicken Breast',
    description: 'Dauphinoise Potatoes, Roasted Root Vegetables, Pepper Jus',
    allergens: JSON.stringify(['dairy']),
    sortOrder: 2
  },
  {
    name: 'Chef\'s Macaroni Cheese (V)',
    description: 'Garlic Bread',
    allergens: JSON.stringify(['gluten', 'dairy']),
    sortOrder: 3
  },
  {
    name: 'Fish & Chips',
    description: 'Beer battered fish with hand-cut chips and mushy peas',
    allergens: JSON.stringify(['fish', 'gluten']),
    sortOrder: 4
  },
  {
    name: 'Aberdeen Angus Steak',
    description: 'Prime Aberdeen Angus sirloin with peppercorn sauce',
    allergens: JSON.stringify(['dairy']),
    sortOrder: 5
  },
  {
    name: 'Pan-Seared Salmon',
    description: 'Fresh Scottish salmon with lemon butter sauce',
    allergens: JSON.stringify(['fish', 'dairy']),
    sortOrder: 6
  },
  {
    name: 'Vegetarian Wellington',
    description: 'Roasted vegetables in puff pastry with red wine jus',
    allergens: JSON.stringify(['gluten', 'dairy']),
    sortOrder: 7
  },
  // Christmas Dinner Options
  {
    name: 'Traditional Roast Turkey',
    description: 'Roast turkey with sage and onion stuffing, roasted potatoes, Brussels sprouts, carrots, and cranberry sauce',
    allergens: JSON.stringify(['gluten', 'dairy']),
    sortOrder: 8
  },
  {
    name: 'Glazed Gammon',
    description: 'Honey glazed gammon with roasted root vegetables and mustard sauce',
    allergens: JSON.stringify(['dairy']),
    sortOrder: 9
  },
  {
    name: 'Roast Beef & Yorkshire Pudding',
    description: 'Traditional roast beef with Yorkshire pudding, roast potatoes, and seasonal vegetables',
    allergens: JSON.stringify(['gluten', 'dairy', 'eggs']),
    sortOrder: 10
  },
  {
    name: 'Festive Salmon Wellington',
    description: 'Scottish salmon wrapped in puff pastry with spinach and cream cheese',
    allergens: JSON.stringify(['fish', 'gluten', 'dairy']),
    sortOrder: 11
  },
  {
    name: 'Nut Roast (V)',
    description: 'Traditional Christmas nut roast with cranberry stuffing and vegetarian gravy',
    allergens: JSON.stringify(['nuts', 'gluten', 'dairy']),
    sortOrder: 12
  }
]

const COMMON_DESSERTS = [
  {
    name: 'Sticky Toffee Pudding',
    description: 'Salted Caramel, Vanilla Ice Cream',
    allergens: JSON.stringify(['gluten', 'dairy', 'eggs']),
    sortOrder: 1
  },
  {
    name: 'Chocolate Brownie',
    description: 'Salted Caramel Ice Cream',
    allergens: JSON.stringify(['gluten', 'dairy', 'eggs']),
    sortOrder: 2
  },
  {
    name: 'Selection of Ice Cream or Sorbets (V)',
    description: 'Fresh Berries',
    allergens: JSON.stringify(['dairy']),
    sortOrder: 3
  },
  {
    name: 'Traditional Cranachan',
    description: 'Scottish raspberries, toasted oats, honey and whisky cream',
    allergens: JSON.stringify(['dairy', 'gluten']),
    sortOrder: 4
  },
  {
    name: 'Apple Crumble',
    description: 'Warm apple crumble with custard or cream',
    allergens: JSON.stringify(['gluten', 'dairy']),
    sortOrder: 5
  },
  {
    name: 'Cheesecake',
    description: 'Classic cheesecake with berry compote',
    allergens: JSON.stringify(['dairy', 'gluten', 'eggs']),
    sortOrder: 6
  },
  {
    name: 'Scottish Cheese Selection',
    description: 'Selection of local cheeses with oatcakes and chutney',
    allergens: JSON.stringify(['dairy', 'gluten']),
    sortOrder: 7
  },
  // Christmas Dessert Options
  {
    name: 'Traditional Christmas Pudding',
    description: 'Rich Christmas pudding with brandy butter and cream',
    allergens: JSON.stringify(['gluten', 'dairy', 'eggs', 'nuts']),
    sortOrder: 8
  },
  {
    name: 'Mince Pies',
    description: 'Traditional mince pies with brandy cream',
    allergens: JSON.stringify(['gluten', 'dairy', 'eggs']),
    sortOrder: 9
  },
  {
    name: 'Christmas Log (Yule Log)',
    description: 'Chocolate sponge roll with cream and festive decorations',
    allergens: JSON.stringify(['gluten', 'dairy', 'eggs']),
    sortOrder: 10
  },
  {
    name: 'Festive Trifle',
    description: 'Traditional sherry trifle with seasonal fruits',
    allergens: JSON.stringify(['dairy', 'eggs', 'gluten']),
    sortOrder: 11
  },
  {
    name: 'Mulled Wine Poached Pears',
    description: 'Poached pears in mulled wine with cinnamon ice cream',
    allergens: JSON.stringify(['dairy']),
    sortOrder: 12
  }
]

async function seedMenuOptions() {
  try {
    console.log('🌱 Seeding common menu options...')

    // Clear existing data
    await prisma.commonMainCourse.deleteMany()
    await prisma.commonDessert.deleteMany()

    // Seed main courses
    console.log('📝 Adding main courses...')
    for (const course of COMMON_MAIN_COURSES) {
      await prisma.commonMainCourse.create({
        data: course
      })
    }

    // Seed desserts
    console.log('🍰 Adding desserts...')
    for (const dessert of COMMON_DESSERTS) {
      await prisma.commonDessert.create({
        data: dessert
      })
    }

    console.log('✅ Menu options seeded successfully!')
    console.log(`📊 Added ${COMMON_MAIN_COURSES.length} main courses and ${COMMON_DESSERTS.length} desserts`)

  } catch (error) {
    console.error('❌ Error seeding menu options:', error)
    throw error
  } finally {
    await prisma.$disconnect()
  }
}

if (require.main === module) {
  seedMenuOptions()
    .catch((error) => {
      console.error(error)
      process.exit(1)
    })
}

module.exports = { seedMenuOptions } 