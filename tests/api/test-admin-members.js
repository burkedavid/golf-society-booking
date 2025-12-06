/**
 * API Tests - Admin Member Management Endpoints
 *
 * Tests all admin member management endpoints:
 * - GET /api/admin/members - List members
 * - POST /api/admin/members - Create member
 * - GET /api/admin/members/[id] - Get member
 * - PATCH /api/admin/members/[id] - Update member
 * - DELETE /api/admin/members/[id] - Delete member
 * - PATCH /api/admin/members/[id]/subscription - Update subscription
 * - POST /api/admin/members/reset-subscriptions - Reset all subscriptions
 */

const { PrismaClient } = require('@prisma/client')
const {
  authenticateUser,
  authenticatedRequest,
  validateResponse,
  validateError,
  generateTestEmail,
  generateMemberNumber
} = require('./test-helpers')

const prisma = new PrismaClient()

async function testAdminMembers() {
  console.log('\n🧪 Testing Admin Member Management Endpoints\n')
  console.log('='.repeat(60))

  let testResults = {
    passed: 0,
    failed: 0,
    tests: []
  }

  const recordTest = (name, passed) => {
    testResults.tests.push({ name, passed })
    if (passed) testResults.passed++
    else testResults.failed++
  }

  // Setup: Get admin user
  const adminUser = await prisma.user.findFirst({
    where: { role: 'admin' }
  })

  if (!adminUser) {
    console.log('❌ No admin user found.')
    throw new Error('Admin user not found')
  }

  console.log(`✅ Using admin user: ${adminUser.email}`)

  // Authenticate as admin
  let adminAuth
  try {
    adminAuth = await authenticateUser(adminUser.email, 'admin123')
  } catch (error) {
    console.log(`❌ Failed to authenticate admin: ${error.message}`)
    throw error
  }

  // Authenticate as regular member for permission tests
  const memberUser = await prisma.user.findFirst({
    where: { role: 'member', email: { contains: 'test' } }
  })
  let memberAuth
  if (memberUser) {
    try {
      memberAuth = await authenticateUser(memberUser.email, 'test123')
    } catch (error) {
      console.log(`⚠️  Failed to authenticate member: ${error.message}`)
    }
  }

  // TEST 1: List All Members
  console.log('\n📝 TEST 1: List All Members (GET /api/admin/members)')
  console.log('-'.repeat(60))

  const listMembersResponse = await authenticatedRequest('GET', '/api/admin/members', adminAuth)
  recordTest('List members - admin access', validateResponse(listMembersResponse, 200, 'Members list retrieved'))

  if (listMembersResponse.ok && Array.isArray(listMembersResponse.data)) {
    recordTest('Members list is array', true)
    recordTest('Members have required fields', listMembersResponse.data.length > 0 && listMembersResponse.data[0].email && listMembersResponse.data[0].memberNumber)
  } else {
    recordTest('Members list is array', false)
    recordTest('Members have required fields', false)
  }

  // TEST 2: List Members - Non-Admin Access
  console.log('\n📝 TEST 2: List Members - Non-Admin Access')
  console.log('-'.repeat(60))

  if (memberAuth) {
    const memberListResponse = await authenticatedRequest('GET', '/api/admin/members', memberAuth)
    recordTest('Reject non-admin member list access', validateError(memberListResponse, 403, 'forbidden', 'Non-admin access denied'))
  } else {
    console.log('  ⏭️  Skipping test - no member auth available')
    recordTest('Reject non-admin member list access', false)
  }

  // TEST 3: Create New Member
  console.log('\n📝 TEST 3: Create New Member (POST /api/admin/members)')
  console.log('-'.repeat(60))

  const newMemberData = {
    email: generateTestEmail(),
    name: 'Admin Created Member',
    password: 'Test123!',
    handicap: 18.5,
    subscriptionPaid: true
  }

  const createMemberResponse = await authenticatedRequest('POST', '/api/admin/members', adminAuth, {
    body: newMemberData
  })

  recordTest('Create member - admin access', validateResponse(createMemberResponse, 201, 'Member created successfully'))

  let createdMemberId
  if (createMemberResponse.ok && createMemberResponse.data) {
    createdMemberId = createMemberResponse.data.id
    recordTest('Created member has ID', !!createdMemberId)
    recordTest('Created member has auto-generated member number', !!createMemberResponse.data.memberNumber)
  } else {
    recordTest('Created member has ID', false)
    recordTest('Created member has auto-generated member number', false)
  }

  // TEST 4: Get Single Member
  console.log('\n📝 TEST 4: Get Single Member (GET /api/admin/members/[id])')
  console.log('-'.repeat(60))

  if (createdMemberId) {
    const getMemberResponse = await authenticatedRequest('GET', `/api/admin/members/${createdMemberId}`, adminAuth)
    recordTest('Get member details - success', validateResponse(getMemberResponse, 200, 'Member retrieved successfully'))

    if (getMemberResponse.ok && getMemberResponse.data) {
      recordTest('Member details contain email', getMemberResponse.data.email === newMemberData.email)
      recordTest('Member details contain subscriptionPaid', getMemberResponse.data.subscriptionPaid === true)
    } else {
      recordTest('Member details contain email', false)
      recordTest('Member details contain subscriptionPaid', false)
    }
  } else {
    console.log('  ⏭️  Skipping test - no member ID available')
    recordTest('Get member details - success', false)
  }

  // TEST 5: Update Member
  console.log('\n📝 TEST 5: Update Member (PATCH /api/admin/members/[id])')
  console.log('-'.repeat(60))

  if (createdMemberId) {
    const updateData = {
      name: 'Updated Member Name',
      handicap: 15.0
    }

    const updateMemberResponse = await authenticatedRequest('PATCH', `/api/admin/members/${createdMemberId}`, adminAuth, {
      body: updateData
    })

    recordTest('Update member - success', validateResponse(updateMemberResponse, 200, 'Member updated successfully'))

    // Verify in database
    const updatedMember = await prisma.user.findUnique({ where: { id: createdMemberId } })
    recordTest('Member name updated in database', updatedMember?.name === updateData.name)
    recordTest('Member handicap updated in database', updatedMember?.handicap === updateData.handicap)
  } else {
    console.log('  ⏭️  Skipping test - no member ID available')
    recordTest('Update member - success', false)
  }

  // TEST 6: Update Subscription Status
  console.log('\n📝 TEST 6: Update Subscription Status (PATCH /api/admin/members/[id]/subscription)')
  console.log('-'.repeat(60))

  if (createdMemberId) {
    const subscriptionData = {
      subscriptionPaid: false
    }

    const updateSubscriptionResponse = await authenticatedRequest('PATCH', `/api/admin/members/${createdMemberId}/subscription`, adminAuth, {
      body: subscriptionData
    })

    recordTest('Update subscription - success', validateResponse(updateSubscriptionResponse, 200, 'Subscription updated successfully'))

    // Verify in database
    const memberWithSubscription = await prisma.user.findUnique({ where: { id: createdMemberId } })
    recordTest('Subscription status updated', memberWithSubscription?.subscriptionPaid === false)
  } else {
    console.log('  ⏭️  Skipping test - no member ID available')
    recordTest('Update subscription - success', false)
  }

  // TEST 7: Reset All Subscriptions
  console.log('\n📝 TEST 7: Reset All Subscriptions (POST /api/admin/members/reset-subscriptions)')
  console.log('-'.repeat(60))

  const resetResponse = await authenticatedRequest('POST', '/api/admin/members/reset-subscriptions', adminAuth, {
    body: { subscriptionYear: new Date().getFullYear() }
  })

  recordTest('Reset subscriptions - success', resetResponse.status === 200 || resetResponse.status === 204)

  // Verify all subscriptions are reset
  const membersAfterReset = await prisma.user.findMany({
    where: { role: 'member' }
  })
  const allUnpaid = membersAfterReset.every(m => m.subscriptionPaid === false)
  recordTest('All subscriptions reset to unpaid', allUnpaid)

  // TEST 8: Create Member with Duplicate Email
  console.log('\n📝 TEST 8: Create Member with Duplicate Email')
  console.log('-'.repeat(60))

  const duplicateMemberData = {
    email: newMemberData.email, // Same email as before
    name: 'Duplicate Member',
    password: 'Test123!',
    handicap: 20.0
  }

  const duplicateResponse = await authenticatedRequest('POST', '/api/admin/members', adminAuth, {
    body: duplicateMemberData
  })

  recordTest('Reject duplicate email', validateError(duplicateResponse, 400, 'exists', 'Duplicate email rejected'))

  // TEST 9: Non-Admin Cannot Create Member
  console.log('\n📝 TEST 9: Non-Admin Cannot Create Member')
  console.log('-'.repeat(60))

  if (memberAuth) {
    const memberCreateResponse = await authenticatedRequest('POST', '/api/admin/members', memberAuth, {
      body: {
        email: generateTestEmail(),
        name: 'Unauthorized Member',
        password: 'Test123!',
        handicap: 18.0
      }
    })

    recordTest('Reject non-admin create member', validateError(memberCreateResponse, 403, 'forbidden', 'Non-admin create denied'))
  } else {
    console.log('  ⏭️  Skipping test - no member auth available')
    recordTest('Reject non-admin create member', false)
  }

  // TEST 10: Delete Member
  console.log('\n📝 TEST 10: Delete Member (DELETE /api/admin/members/[id])')
  console.log('-'.repeat(60))

  if (createdMemberId) {
    const deleteMemberResponse = await authenticatedRequest('DELETE', `/api/admin/members/${createdMemberId}`, adminAuth)
    recordTest('Delete member - success', validateResponse(deleteMemberResponse, 200, 'Member deleted successfully'))

    // Verify deletion
    const deletedMember = await prisma.user.findUnique({ where: { id: createdMemberId } })
    recordTest('Member removed from database', deletedMember === null)
  } else {
    console.log('  ⏭️  Skipping test - no member ID available')
    recordTest('Delete member - success', false)
  }

  // Results Summary
  console.log('\n' + '='.repeat(60))
  console.log('📊 ADMIN MEMBER MANAGEMENT TEST RESULTS')
  console.log('='.repeat(60))
  console.log(`✅ Passed: ${testResults.passed}`)
  console.log(`❌ Failed: ${testResults.failed}`)
  console.log(`📈 Success Rate: ${Math.round((testResults.passed / (testResults.passed + testResults.failed)) * 100)}%`)
  console.log('='.repeat(60))

  return testResults
}

async function main() {
  try {
    const results = await testAdminMembers()
    process.exit(results.failed > 0 ? 1 : 0)
  } catch (error) {
    console.error('❌ Test suite failed:', error)
    process.exit(1)
  } finally {
    await prisma.$disconnect()
  }
}

if (require.main === module) {
  main()
}

module.exports = { testAdminMembers }
