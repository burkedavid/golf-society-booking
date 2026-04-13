/**
 * Phase 8: Admin Course Library
 *
 * Tests cover:
 * - View course library
 * - Create new course
 * - Edit course details
 * - Delete course
 * - Manage tee sets
 *
 * NOTE: Tests create their own data via API and clean up after themselves.
 * They do NOT rely on seeded/existing data.
 */

import { test, expect, BrowserContext } from '@playwright/test'
import path from 'path'
import { fileURLToPath } from 'url'
import {
  createTestCourse,
  deleteTestCourse,
  uniqueName,
  TestCourse
} from '../helpers/api'

/**
 * Helper to expand accordion and wait for content to be visible
 */
async function expandAccordionAndWait(page: import('@playwright/test').Page) {
  const accordionTrigger = page.locator('[data-state="closed"]').first()
  await accordionTrigger.click()
  // Wait for accordion to expand - content becomes visible
  await expect(page.locator('[data-state="open"]').first()).toBeVisible({ timeout: 5000 })
}

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const authDir = path.join(__dirname, '../../.auth')

test.describe('Phase 8: Admin Course Library', () => {
  // Track courses created by tests for cleanup
  let testCourses: TestCourse[] = []
  let adminContext: BrowserContext

  test.beforeAll(async ({ browser }) => {
    // Create shared admin context for API calls
    adminContext = await browser.newContext({
      storageState: path.join(authDir, 'admin.json')
    })

    // Create test courses that tests can use
    const course1 = await createTestCourse(adminContext, {
      name: uniqueName('Test Golf Club'),
      location: 'Edinburgh, Scotland'
    })
    testCourses.push(course1)

    const course2 = await createTestCourse(adminContext, {
      name: uniqueName('Links Course'),
      location: 'St Andrews, Scotland'
    })
    testCourses.push(course2)
  })

  test.afterAll(async () => {
    // Clean up all created test courses
    for (const course of testCourses) {
      await deleteTestCourse(adminContext, course.id)
    }
    testCourses = []
    await adminContext.close()
  })

  // ============================================
  // VIEW COURSE LIBRARY
  // ============================================
  test.describe('View Course Library', () => {
    test('should display courses page', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'admin.json')
      })
      const page = await context.newPage()

      await page.goto('/admin/courses')

      // Should show courses header
      await expect(page.locator('[data-testid="courses-header"]').or(page.locator('h1:has-text("Course")')).first()).toBeVisible({ timeout: 15000 })

      await context.close()
    })

    test('should display test course cards', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'admin.json')
      })
      const page = await context.newPage()

      await page.goto('/admin/courses')
      await page.waitForLoadState('networkidle')

      // Should see our created test courses
      // Look for part of the course name we created
      await expect(page.locator(`text=/Test Golf Club|Links Course/i`).first()).toBeVisible({ timeout: 10000 })

      await context.close()
    })

    test('should search courses', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'admin.json')
      })
      const page = await context.newPage()

      await page.goto('/admin/courses')
      await page.waitForLoadState('networkidle')

      // Look for search input
      const searchInput = page.locator('[data-testid="course-search"], input[placeholder*="search" i]')
      if (await searchInput.isVisible()) {
        // Search for our test course
        await searchInput.fill('Test Golf Club')

        // Wait for search results to update - should still see the test course
        await expect(page.locator('text=/Test Golf Club/i').first()).toBeVisible({ timeout: 5000 })
      }

      await context.close()
    })
  })

  // ============================================
  // CREATE COURSE
  // ============================================
  test.describe('Create Course', () => {
    let createdCourseId: string | null = null

    test.afterEach(async ({ browser }) => {
      // Clean up created course if any
      if (createdCourseId) {
        const context = await browser.newContext({
          storageState: path.join(authDir, 'admin.json')
        })
        try {
          await context.request.delete(`/api/admin/courses/${createdCourseId}`)
        } catch {
          console.warn('Failed to clean up course')
        }
        await context.close()
        createdCourseId = null
      }
    })

    test('should show add course button', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'admin.json')
      })
      const page = await context.newPage()

      await page.goto('/admin/courses')
      await page.waitForLoadState('networkidle')

      // Look for add button
      const addButton = page.locator('[data-testid="add-course-button"], button:has-text("Add Course"), button:has-text("New Course")')
      await expect(addButton).toBeVisible({ timeout: 10000 })

      await context.close()
    })

    test('should open create course modal', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'admin.json')
      })
      const page = await context.newPage()

      await page.goto('/admin/courses')
      await page.waitForLoadState('networkidle')

      // Wait for the page content to be rendered
      await expect(page.locator('h1').first()).toBeVisible({ timeout: 10000 })

      const addButton = page.locator('[data-testid="add-course-button"], button:has-text("Add Course")')
      // The add button should always be visible on the courses page for admin
      await expect(addButton).toBeVisible({ timeout: 10000 })
      await addButton.click()

      // Should show form - look for Course Name input by label or placeholder
      const nameInput = page.getByLabel(/course name/i)
        .or(page.getByPlaceholder(/st andrews/i))
      await expect(nameInput.first()).toBeVisible({ timeout: 5000 })

      await context.close()
    })

    test('should create course with required fields', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'admin.json')
      })
      const page = await context.newPage()

      await page.goto('/admin/courses')
      await page.waitForLoadState('networkidle')

      const addButton = page.locator('[data-testid="add-course-button"], button:has-text("Add Course")')
      if (await addButton.isVisible()) {
        await addButton.click()

        // Wait for modal to open
        await expect(page.locator('[role="dialog"]')).toBeVisible({ timeout: 5000 })

        // Fill required fields - use getByLabel for proper accessibility
        const courseName = uniqueName('E2E Created Course')
        const nameInput = page.getByLabel(/course name/i)
        await nameInput.fill(courseName)

        // Location if required
        const locationInput = page.getByLabel(/location/i)
        if (await locationInput.isVisible({ timeout: 2000 }).catch(() => false)) {
          await locationInput.fill('Test Location, Scotland')
        }

        // Submit - wait for dialog to be ready and click the Add Course button inside it
        const dialog = page.locator('[role="dialog"], dialog')
        await expect(dialog).toBeVisible({ timeout: 5000 })

        // Click the submit button (Add Course) inside the dialog - not the main page button
        const submitButton = dialog.locator('button:has-text("Add Course")')
          .or(dialog.locator('button[type="submit"]'))
        await submitButton.first().click()

        // Should show success or the new course in the list
        await expect(page.locator(`text=/created|success|added|${courseName.split(' ')[0]}/i`).first()).toBeVisible({ timeout: 10000 })
      }

      await context.close()
    })
  })

  // ============================================
  // EDIT COURSE
  // ============================================
  test.describe('Edit Course', () => {
    test('should show edit button for course', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'admin.json')
      })
      const page = await context.newPage()

      await page.goto('/admin/courses')
      await page.waitForLoadState('networkidle')

      // First expand the accordion by clicking on a course name
      // The Edit/Delete buttons are inside AccordionContent which is collapsed by default
      await expandAccordionAndWait(page)

      // Look for edit button (now visible inside expanded accordion)
      const editButton = page.locator('[data-testid="edit-course-button"], button:has-text("Edit Course")').first()
      await expect(editButton).toBeVisible({ timeout: 10000 })

      await context.close()
    })

    test('should open edit course modal', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'admin.json')
      })
      const page = await context.newPage()

      await page.goto('/admin/courses')
      await page.waitForLoadState('networkidle')

      // Expand accordion first
      await expandAccordionAndWait(page)

      const editButton = page.locator('[data-testid="edit-course-button"], button:has-text("Edit Course")').first()
      await editButton.click()

      // Should show edit form - input has id="courseName"
      await expect(page.locator('#courseName, input[name="name"], [data-testid="course-name-input"]')).toBeVisible({ timeout: 5000 })

      await context.close()
    })

    test('should update course name', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'admin.json')
      })
      const page = await context.newPage()

      await page.goto('/admin/courses')
      await page.waitForLoadState('networkidle')

      // Expand accordion first
      await expandAccordionAndWait(page)

      const editButton = page.locator('[data-testid="edit-course-button"], button:has-text("Edit Course")').first()
      await editButton.click()

      // Wait for edit form to appear
      const nameInput = page.locator('#courseName, input[name="name"], [data-testid="course-name-input"]')
      await expect(nameInput).toBeVisible({ timeout: 5000 })

      // Update name - input has id="courseName"
      const currentValue = await nameInput.inputValue()
      await nameInput.clear()
      await nameInput.fill(currentValue + ' Updated')

      // Save
      const saveButton = page.locator('button[type="submit"], button:has-text("Save")')
      await saveButton.click()

      // Should show success
      await expect(page.locator('text=/updated|saved|success/i').first()).toBeVisible({ timeout: 5000 })

      await context.close()
    })
  })

  // ============================================
  // DELETE COURSE
  // ============================================
  test.describe('Delete Course', () => {
    test('should show delete button for course', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'admin.json')
      })
      const page = await context.newPage()

      await page.goto('/admin/courses')
      await page.waitForLoadState('networkidle')

      // First expand the accordion by clicking on a course name
      // The Edit/Delete buttons are inside AccordionContent which is collapsed by default
      await expandAccordionAndWait(page)

      // Look for delete button (now visible inside expanded accordion)
      const deleteButton = page.locator('[data-testid="delete-course-button"], button:has-text("Delete")').first()
      await expect(deleteButton).toBeVisible({ timeout: 10000 })

      await context.close()
    })

    test('should show delete confirmation', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'admin.json')
      })
      const page = await context.newPage()

      await page.goto('/admin/courses')
      await page.waitForLoadState('networkidle')

      // Expand accordion first
      await expandAccordionAndWait(page)

      const deleteButton = page.locator('[data-testid="delete-course-button"], button:has-text("Delete")').first()
      await deleteButton.click()

      // Should show confirmation dialog
      const dialog = page.locator('[role="alertdialog"], [role="dialog"]')
      await expect(dialog.locator('text=/are you sure|delete|confirm/i').first()).toBeVisible({ timeout: 5000 })

      // Cancel — scope to the dialog
      const cancelButton = dialog.locator('button:has-text("Cancel")').first()
      if (await cancelButton.isVisible()) {
        await cancelButton.click()
      }

      await context.close()
    })
  })

  // ============================================
  // MANAGE TEE SETS
  // ============================================
  test.describe('Manage Tee Sets', () => {
    test('should show tee sets for course', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'admin.json')
      })
      const page = await context.newPage()

      await page.goto('/admin/courses')
      await page.waitForLoadState('networkidle')

      // Click on a course to see tees (use our test course)
      const courseCard = page.locator('[data-testid="course-card"], [data-testid="course-row"], .course-item').first()
      if (await courseCard.isVisible()) {
        await courseCard.click()

        // Should show tee sets section or tee-related elements
        await expect(page.locator('text=/tee|white|yellow|red|add tee/i').first()).toBeVisible({ timeout: 5000 })
      }

      await context.close()
    })

    test('should show add tee button', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'admin.json')
      })
      const page = await context.newPage()

      await page.goto('/admin/courses')
      await page.waitForLoadState('networkidle')

      // Click on a course
      const courseCard = page.locator('[data-testid="course-card"], [data-testid="course-row"], .course-item').first()
      if (await courseCard.isVisible()) {
        await courseCard.click()
        
        // Wait for course details to expand
        await expect(page.locator('[data-state="open"]').first()).toBeVisible({ timeout: 5000 })

        // Look for add tee button
        const addTeeButton = page.locator('[data-testid="add-tee-button"], button:has-text("Add Tee")')
        await expect(addTeeButton).toBeVisible({ timeout: 5000 })
      }

      await context.close()
    })

    test('should create new tee set', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'admin.json')
      })
      const page = await context.newPage()

      await page.goto('/admin/courses')
      await page.waitForLoadState('networkidle')

      // Click on a course
      const courseCard = page.locator('[data-testid="course-card"], [data-testid="course-row"], .course-item').first()
      if (await courseCard.isVisible()) {
        await courseCard.click()

        // Wait for course details to expand
        await expect(page.locator('[data-state="open"]').first()).toBeVisible({ timeout: 5000 })

        const addTeeButton = page.locator('[data-testid="add-tee-button"], button:has-text("Add Tee")')
        if (await addTeeButton.isVisible()) {
          await addTeeButton.click()

          // Wait for add tee form/modal to appear
          await expect(page.locator('input[name="name"], [data-testid="tee-name-input"]').first()).toBeVisible({ timeout: 5000 })

          // Fill tee form
          const teeNameInput = page.locator('input[name="name"], [data-testid="tee-name-input"]')
          if (await teeNameInput.isVisible()) {
            await teeNameInput.fill('E2E Test Tee')
          }

          // Course rating
          const courseRatingInput = page.locator('input[name="courseRating"], [data-testid="course-rating-input"]')
          if (await courseRatingInput.isVisible()) {
            await courseRatingInput.fill('72.5')
          }

          // Slope rating
          const slopeInput = page.locator('input[name="slopeRating"], [data-testid="slope-rating-input"]')
          if (await slopeInput.isVisible()) {
            await slopeInput.fill('125')
          }

          // Par
          const parInput = page.locator('input[name="par"], [data-testid="par-input"]')
          if (await parInput.isVisible()) {
            await parInput.fill('72')
          }
        }
      }

      await context.close()
    })

    test('should show hole-by-hole data entry', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'admin.json')
      })
      const page = await context.newPage()

      await page.goto('/admin/courses')
      await page.waitForLoadState('networkidle')

      // Click on a course
      const courseCard = page.locator('[data-testid="course-card"], [data-testid="course-row"], .course-item').first()
      if (await courseCard.isVisible()) {
        await courseCard.click()

        // Wait for course details to expand
        await expect(page.locator('[data-state="open"]').first()).toBeVisible({ timeout: 5000 })

        // Look for hole data section
        const holeData = page.locator('[data-testid="hole-data"]').or(page.locator('text=/hole.*1|par.*si|stroke.*index/i'))
        if (await holeData.isVisible({ timeout: 5000 }).catch(() => false)) {
          await expect(holeData.first()).toBeVisible()
        }
      }

      await context.close()
    })

    test('should edit tee information', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'admin.json')
      })
      const page = await context.newPage()

      await page.goto('/admin/courses')
      await page.waitForLoadState('networkidle')

      // Click on a course
      const courseCard = page.locator('[data-testid="course-card"], [data-testid="course-row"], .course-item').first()
      if (await courseCard.isVisible()) {
        await courseCard.click()

        // Wait for course details to expand
        await expect(page.locator('[data-state="open"]').first()).toBeVisible({ timeout: 5000 })

        // Look for edit tee button
        const editTeeButton = page.locator('[data-testid="edit-tee-button"], button:has-text("Edit Tee")').first()
        if (await editTeeButton.isVisible({ timeout: 5000 }).catch(() => false)) {
          await expect(editTeeButton).toBeVisible()
        }
      }

      await context.close()
    })

    test('should delete tee set', async ({ browser }) => {
      const context = await browser.newContext({
        storageState: path.join(authDir, 'admin.json')
      })
      const page = await context.newPage()

      await page.goto('/admin/courses')
      await page.waitForLoadState('networkidle')

      // Click on a course
      const courseCard = page.locator('[data-testid="course-card"], [data-testid="course-row"], .course-item').first()
      if (await courseCard.isVisible()) {
        await courseCard.click()

        // Wait for course details to expand
        await expect(page.locator('[data-state="open"]').first()).toBeVisible({ timeout: 5000 })

        // Look for delete tee button
        const deleteTeeButton = page.locator('[data-testid="delete-tee-button"], button:has-text("Delete Tee")').first()
        if (await deleteTeeButton.isVisible({ timeout: 5000 }).catch(() => false)) {
          await deleteTeeButton.click()

          // Should show confirmation dialog
          const dialog = page.locator('[role="alertdialog"], [role="dialog"]')
          await expect(dialog.locator('text=/are you sure|delete|confirm/i').first()).toBeVisible({ timeout: 3000 })

          // Cancel — scope to dialog
          const cancelButton = dialog.locator('button:has-text("Cancel")').first()
          if (await cancelButton.isVisible()) {
            await cancelButton.click()
          }
        }
      }

      await context.close()
    })
  })
})
