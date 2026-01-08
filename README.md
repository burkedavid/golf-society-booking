# Irish Golf Society Scotland - Booking System

A comprehensive golf society management system built with Next.js, supporting multiple event types (Golf Outings, AGMs, Christmas Dinners), featuring member and admin dashboards, individual meal selection, booking management, member registration, and mobile-optimized design.

![Golf Society Logo](public/image-640x886.png)

## 🏌️ Features

### 📱 **Mobile-Optimized Member Experience**
- **Responsive Dashboard** - Mobile-first design with touch-friendly interfaces
- **Smart Booking System** - Multi-event booking system supporting Golf Outings, AGMs, and Christmas Dinners
- **Consolidated Information Display** - Streamlined booking status and progress tracking
- **Enhanced Desktop Layout** - Improved spacing and visual hierarchy for desktop users
- **Bank Transfer Integration** - Automated payment details with copy-to-clipboard functionality
- **Professional Sign-in/Sign-up** - Tabbed authentication with new member registration
- **📱 PWA Support** - Install as app on phone with custom Irish Golf Society icon

### 🆕 **Member Registration & Password Management**
- **Self-Service Registration** - New members can sign up directly from the sign-in page
- **Self-Service Password Reset** - Members can reset forgotten passwords via email
- **Flexible Profile Creation** - Email and password required, name/handicap/phone optional
- **Auto-Generated Member Numbers** - Sequential IGS member numbers (IGS001, IGS002, etc.)
- **Smart Defaults** - Default handicap of 28.0, "New Member" name if not provided
- **Profile Completion** - Members can update optional details after registration
- **Secure Password Handling** - bcrypt encryption for all passwords
- **Email Integration** - Professional password reset emails via Resend service

### 💼 **Admin Management System**
- **Dashboard Overview** - Statistics, recent bookings, and system insights
- **Advanced Booking Management** - View, edit, and manage all member bookings with filtering
- **Collapsible Booking Cards** - Expand/collapse booking details to view 2-3x more bookings on screen
- **Payment Reference System** - Automatic bank transfer references (LASTNAME-EVENTTYPE-DATE-ID)
- **Payment Status Filtering** - Filter by payment status (pending/paid/refunded) to quickly find unpaid bookings
- **Booking Status Filtering** - Filter by booking status (pending/confirmed/cancelled) for better organization
- **Separate Meal Management** - Dedicated modals for editing menus and meal selections
- **Member Management** - Complete member profiles with handicap tracking and password reset
- **Multi-Event Creation** - Create Golf Outings, AGMs, and Christmas Dinners with event-specific features
- **Meal Coordination** - Detailed meal summaries for golf club catering
- **Enhanced UI** - Professional blue color scheme throughout admin interface
- **Subscription Tracking** - Track and manage member subscription payments with visual indicators

### 🍽️ **Simplified Meal System**
- **Individual Selection** - Separate meal choices for members and each guest
- **Enhanced Card-Based UI** - Beautiful meal selection with descriptions, dietary info, and allergen warnings
- **Complete Menu Support** - Starters (Christmas Dinners), main courses, and desserts
- **Pre-Booking Validation** - Ensures all required meal selections are complete with specific error messages
- **Simplified Ordering** - Either enabled (meals required) or disabled (no confusing "pick on day" option)
- **Event-Specific Features** - Christmas Dinners automatically include starter options
- **Dietary Requirements** - Special requests and allergy tracking
- **Catering Reports** - Clear meal totals and percentages for kitchen planning
- **Mobile-Optimized** - Large touch targets with visual selection feedback
- **Defensive Rendering** - Robust error handling prevents display issues

### 🎯 **Key Capabilities**
- **Real-time Availability** - Live capacity tracking and space management
- **Smart Progress Indicators** - Color-coded progress bars (green/yellow/red) based on capacity
- **Payment Tracking** - Bank transfer integration with unique booking references
- **Professional Design** - Golf-themed UI with Irish Golf Society branding
- **PostgreSQL Database** - Production-ready with Neon hosting
- **Vercel Deployment** - Optimized for serverless deployment

## 🚀 Quick Start (Baby Steps)

### Step 1: Prerequisites
Make sure you have these installed:
```bash
# Check if you have Node.js (version 18 or higher)
node --version

# Check if you have npm
npm --version

# Check if you have Git
git --version
```

If you don't have them:
- **Node.js**: Download from [nodejs.org](https://nodejs.org/)
- **Git**: Download from [git-scm.com](https://git-scm.com/)

### Step 2: Clone the Repository
```bash
# Clone the project
git clone https://github.com/burkedavid/golf-society-booking.git

# Navigate to the project folder
cd golf-society-booking
```

### Step 3: Install Dependencies
```bash
# Install all required packages (this might take a few minutes)
npm install
```

### Step 4: Set Up Environment Variables
```bash
# Copy the example environment file
copy .env.example .env.local
```

**Edit `.env.local` with your settings:**
```env
# For local development with PostgreSQL (recommended)
DATABASE_URL="postgresql://username:password@your-neon-host.neon.tech/neondb?sslmode=require"

# For local development only
NEXTAUTH_URL="http://localhost:3000"

# Generate a secure secret (or use the provided one for testing)
NEXTAUTH_SECRET="your-secret-key-here-change-this-in-production-12345678901234567890"

# Email service for password reset (get free API key from resend.com)
RESEND_API_KEY="your-resend-api-key-here"
```

### Step 5: Set Up the Database
```bash
# Create database tables
npm run db:push

# Seed the database with sample data and menu options
npm run db:seed
```

You should see:
```
Database seeded successfully!
Admin login: admin@irishgolfsocietyscotland.com / admin123
Member login: seamus@email.com / member123
Menu options seeded: 7 starters, 7 main courses, 7 desserts
```

### Step 6: Start the Development Server
```bash
# Start the local server
npm run dev
```

The app will be available at: **http://localhost:3000** (or next available port)

### Step 7: Test the System
1. **Open your browser** to `http://localhost:3000`
2. **Sign in as Admin:**
   - Email: `admin@irishgolfsocietyscotland.com`
   - Password: `admin123`
3. **Sign in as Member:**
   - Email: `seamus@email.com`
   - Password: `member123`
4. **Test Member Registration:**
   - Click "Sign Up" tab on sign-in page
   - Register a new member account

## 📱 Mobile Testing

To test the mobile experience:
1. **Open browser developer tools** (F12)
2. **Click the mobile device icon** (responsive design mode)
3. **Select a mobile device** (iPhone, Android, etc.)
4. **Test the member experience** - dashboard, booking, sign-in, registration

## 🛠️ Technology Stack

- **Frontend**: Next.js 14, React, TypeScript, Tailwind CSS
- **Backend**: Next.js API Routes, NextAuth.js
- **Database**: PostgreSQL with Prisma ORM
- **UI Components**: Radix UI primitives
- **Authentication**: NextAuth.js with credentials provider + custom registration
- **Password Security**: bcryptjs for secure hashing
- **Form Validation**: Zod for schema validation
- **Hosting**: Vercel (production), Neon (database)

## 🚦 Prioritized Recommendations

Below is a list of critical and high-value recommendations for improving the security, reliability, and maintainability of this project. Addressing these will help ensure robust operation and a better experience for all users.

| Severity | Recommendation |
|----------|------------------------------------------------------------------|
| Critical | Ensure all API endpoints have authentication & authorization checks. |
| Critical | Validate all user input (Zod) on both client and server. |
| High     | Sanitize user-generated content to prevent XSS. |
| High     | Add pagination to all large lists (members, bookings, outings). |
| High     | Add error logging and standardized error responses. |
| Medium   | Normalize menu options if querying/filtering is needed. |
| Medium   | Add indexes to frequently queried fields. |
| Medium   | Add automated tests for API and business logic. |
| Medium   | Add notifications for booking/payment events. |
| Low      | Improve inline code documentation and folder structure docs. |
| Low      | Add accessibility enhancements and ARIA roles. |


## 📊 Database Schema

### Users Table
- Member profiles with handicap tracking
- Admin and member role management
- Contact information and auto-generated member numbers
- Secure password storage with bcrypt hashing

### Events Table  
- Multi-event support: Golf Outings, AGMs, Christmas Dinners
- Event-specific configurations (guest limits, pricing, handicap tracking)
- Flexible menu system (optional for AGMs, enhanced for Christmas Dinners)
- Capacity management and registration deadlines

### Bookings Table
- Event-aware booking system with conditional handicap tracking
- Flexible guest management (0-5 based on event type)
- Individual meal selections with dietary requirements
- Payment reference generation (LASTNAME-EVENTTYPE-DATE-ID format)
- Payment status and booking confirmation

### MenuOptions Table
- Main courses and desserts for outing menus
- Professional styling and categorization
- Seeded with sample Scottish golf club options

## 🎨 Design Features

### Golf-Themed UI
- **Professional Color Scheme**: Rich greens, blues, and emerald tones
- **Consistent Blue Styling**: Admin interface and menu options use professional blue gradients
- **Irish Golf Society Branding**: Logo integration throughout
- **Responsive Design**: Mobile-first approach with enhanced desktop optimization

### Mobile Optimizations
- **Touch-Friendly Buttons**: Minimum 44px touch targets
- **Responsive Typography**: Scales from mobile to desktop
- **Flexible Layouts**: Stack vertically on mobile, enhanced grid on desktop
- **Optimized Forms**: Large input fields and dropdowns for mobile
- **Tabbed Authentication**: Clean sign-in/sign-up interface

### Desktop Enhancements
- **Improved Spacing**: Enhanced grid gaps and padding for better visual hierarchy
- **Consolidated Information**: Reduced redundancy in booking status displays
- **Professional Layout**: Better use of desktop screen real estate
- **Enhanced Typography**: Larger text and better scaling for desktop viewing

## 🔧 Development Commands

```bash
# Development
npm run dev          # Start development server (uses Neon test DB)
npm run dev:local    # Start with local Docker PostgreSQL
npm run build        # Build for production (includes DB setup and seeding)
npm run start        # Start production server

# Database (Neon - default)
npm run db:push      # Update database schema
npm run db:seed      # Seed database with sample data and menu options
npm run db:seed:test # Seed with E2E test users (30 test members)
npm run db:studio    # Open Prisma Studio (database GUI)
npm run db:migrate   # Deploy migrations

# Database (Local Docker)
npm run db:push:local    # Update schema on local Docker DB
npm run db:seed:local    # Seed local Docker DB with test data
npm run db:studio:local  # Open Prisma Studio for local DB
npm run db:migrate:local # Deploy migrations to local DB
npm run db:setup:local   # Full setup: start Docker + push schema + seed

# Docker Management
npm run docker:up    # Start local PostgreSQL container
npm run docker:down  # Stop local PostgreSQL container
npm run docker:reset # Reset Docker (removes all data)

# Code Quality
npm run lint         # Run ESLint
npm run type-check   # Run TypeScript checks

# E2E Testing (Playwright)
npm run test:e2e          # Run tests against Neon test DB
npm run test:e2e:local    # Run tests against local Docker DB
npm run test:e2e:ui       # Open Playwright UI for interactive testing
npm run test:e2e:headed   # Run tests with visible browser
npm run test:e2e:debug    # Debug mode with step-through
npm run test:e2e:mobile   # Run mobile viewport tests only
npm run test:e2e:report   # View HTML test report
```

## 🐳 Local Docker Database

For faster development and testing, you can run a local PostgreSQL database instead of using Neon.

### Prerequisites
- [Docker Desktop](https://www.docker.com/products/docker-desktop/) installed and running

### Quick Start (Local Docker)

```bash
# 1. Install dotenv-cli (first time only)
npm install

# 2. Start Docker and set up local database
npm run db:setup:local

# 3. Start development server with local DB
npm run dev:local
```

### Switching Between Databases

| Task | Neon (Test DB) | Local Docker |
|------|----------------|--------------|
| Start dev server | `npm run dev` | `npm run dev:local` |
| Push schema | `npm run db:push` | `npm run db:push:local` |
| Run migrations | `npm run db:migrate` | `npm run db:migrate:local` |
| Seed database | `npm run db:seed:test` | `npm run db:seed:local` |
| Open Prisma Studio | `npm run db:studio` | `npm run db:studio:local` |
| Run E2E tests | `npm run test:e2e` | `npm run test:e2e:local` |

### Environment Files

| File | Purpose | Committed? |
|------|---------|------------|
| `.env.local` | Neon test database (your dev DB) | No (gitignored) |
| `.env.docker` | Local Docker PostgreSQL | Yes (safe - localhost only) |
| `.env.example` | Template for new developers | Yes |

### Docker Database Details

- **Container**: `golf-society-test-db`
- **Port**: 5434 (avoids conflict with local PostgreSQL on 5432)
- **Database**: `golf_society_test`
- **User/Password**: `postgres/postgres`
- **Data**: Persisted in Docker volume `golf_test_data`

### Test Users (After Seeding)

Both databases use the same test credentials (set in `.env.test.local`):

| User | Email | Password (env var) |
|------|-------|----------|
| Admin | `admin@irishgolfsocietyscotland.com` | `E2E_ADMIN_PASSWORD` |
| Test Members (30) | `testmember1@test.com` - `testmember30@test.com` | `E2E_TEST_PASSWORD` |
| Demo Member | `seamus@email.com` | `E2E_MEMBER_PASSWORD` |

### Workflow Examples

**Daily Development (Neon)**:
```bash
npm run dev              # Uses your Neon test DB
```

**Fast Local Testing**:
```bash
npm run docker:up        # Start PostgreSQL container
npm run dev:local        # Use local DB (faster, offline capable)
```

**Running E2E Tests Locally**:
```bash
npm run docker:up                    # Ensure Docker is running
npm run db:setup:local               # Fresh database with test data
npm run test:e2e:local               # Run all E2E tests
```

**Reset Local Database**:
```bash
npm run docker:reset                 # Wipe and restart container
npm run db:push:local && npm run db:seed:local  # Re-setup
```

## 🎭 E2E Testing with Playwright

The project includes comprehensive end-to-end testing using [Playwright](https://playwright.dev/), covering authentication, booking flows, admin management, and scorecard entry.

### Test Structure

```
tests/e2e/
├── auth.setup.ts       # Authentication setup (runs before tests)
├── fixtures.ts         # Test fixtures with pre-authenticated contexts
├── auth.spec.ts        # Login, registration, protected routes (8 tests)
├── booking.spec.ts     # Member booking flow, guests, meals (7 tests)
├── admin-outings.spec.ts # Admin outing management (11 tests)
└── scorecard.spec.ts   # Handicap confirmation, score entry (7 tests)
```

### Running E2E Tests

```bash
# Run all tests (starts dev server automatically)
npm run test:e2e

# Interactive UI mode - best for development
npm run test:e2e:ui

# Run with visible browser
npm run test:e2e:headed

# Debug mode with inspector
npm run test:e2e:debug

# Run only mobile viewport tests
npm run test:e2e:mobile

# View the HTML report after tests complete
npm run test:e2e:report
```

### Test Configuration

- **Browsers**: Chromium (desktop) and iPhone 14 (mobile)
- **Parallel Execution**: Half your CPU cores locally, sequential on CI
- **Auto-retry**: 2 retries on CI for flaky tests
- **Screenshots**: Captured on failure
- **Videos**: Recorded on first retry
- **Base URL**: `http://localhost:3000` (configurable via `PLAYWRIGHT_BASE_URL`)

### Authentication

Tests use pre-authenticated sessions to avoid logging in for every test:

- **Member tests**: Use `seamus@email.com` / `member123`
- **Admin tests**: Use `admin@irishgolfsocietyscotland.com` / `admin123`

Authentication state is saved to `tests/.auth/` (gitignored) and reused across tests.

### Writing New Tests

```typescript
// For member-authenticated tests
import { test, expect } from './fixtures'

test('should do something as member', async ({ page }) => {
  await page.goto('/dashboard')
  // ... test code
})

// For admin-authenticated tests
import { adminTest as test, expect } from './fixtures'

test('should do something as admin', async ({ page }) => {
  await page.goto('/admin/dashboard')
  // ... test code
})

// For unauthenticated tests
import { unauthenticatedTest as test, expect } from './fixtures'

test('should redirect to login', async ({ page }) => {
  await page.goto('/dashboard')
  await expect(page).toHaveURL('/auth/signin')
})
```

### CI/CD Integration

The Playwright config is CI-ready:
- Single worker to prevent race conditions
- Automatic retries for flaky tests
- HTML report generation
- Trace files on failure for debugging

Add to your CI workflow:
```yaml
- name: Install Playwright
  run: npx playwright install chromium

- name: Run E2E tests
  run: npm run test:e2e
```

## 🧪 Testing & Database Management

This system includes comprehensive testing infrastructure and database management tools to handle realistic usage scenarios and maintain data integrity.

### 🔄 Database Management Commands

Quick reference for managing your golf society database:

```bash
# 🧹 Database Reset & Cleanup
npm run reset:clean    # Complete database reset to clean seed state
npm run db:reset       # Alternative command for complete reset
npm run cleanup:all    # Remove test data but keep real member data

# 🧪 Testing Commands
npm run test:full      # Complete basic test suite (4 members, 3 events)
npm run test:setup     # Create test users and events only
npm run test:cleanup   # Remove basic test data only

# 📊 Volume Testing (120+ Members)
npm run volume:test         # Complete volume test (120 members, full capacity events)
npm run volume:generate     # Create 120 test members only
npm run volume:cleanup      # Remove volume test data only
npm run volume:performance  # Test performance with existing volume data

# 🛠️ Core Database Operations
npm run db:push        # Push schema changes to database
npm run db:studio      # Open Prisma Studio GUI
```

### 🎯 Common Database Scenarios

#### **I want a completely fresh database**
```bash
npm run reset:clean
```
**What it does:** Drops all existing data, re-creates tables, seeds with clean test data (1 admin + 5 members + 3 upcoming events)

#### **I want to remove test data but keep real members**  
```bash
npm run cleanup:all
```
**What it does:** Removes test users (`test.*` emails) and volume users (`volume.*` emails) but keeps original seed data and manually created members

#### **I want to test with realistic volume (120 members)**
```bash
npm run volume:test
# When done testing:
npm run volume:cleanup
```
**What it does:** Creates 120 realistic Irish members with proper names, handicaps, subscription status, and fills events to capacity

#### **I want to test basic functionality**
```bash
npm run test:full
# When done testing:
npm run test:cleanup
```
**What it does:** Creates 4 test members and 3 test events for basic functionality testing

### 📊 Testing Infrastructure Details

#### **Volume Testing System**
The volume testing system simulates realistic golf society operations:

- **120 Realistic Members**: Generated with authentic Irish names, realistic handicaps (4-28), varied subscription statuses
- **Full-Capacity Events**: 
  - Golf outing: 48/48 members (with guests)
  - AGM: 80/80 members (no guests)
  - Christmas Dinner: 50/50 members (with partners)
- **Realistic Booking Patterns**: Members with different meal preferences, dietary requirements, and guest configurations
- **Performance Testing**: Validates system performance under realistic load

#### **Test Data Categories**
- **Seed Data**: Core users and events (admin + 5 members + 3 events)
- **Test Data**: Prefixed with `test.*` in emails - for basic functionality testing
- **Volume Data**: Prefixed with `volume.*` in emails - for performance and capacity testing
- **Real Data**: Everything else - actual member data

#### **Current Seed Data Structure**
After running `npm run reset:clean`, you'll have:

**Users (6 total):**
- **Admin**: `admin@irishgolfsocietyscotland.com` / `admin123`
- **Members** (all password `member123`):
  - `seamus@email.com` - Seamus O'Connor (HC: 12)
  - `paddy@email.com` - Paddy Murphy (HC: 24)
  - `brendan@email.com` - Brendan Kelly (HC: 8)
  - `liam@email.com` - Liam O'Sullivan (HC: 16)
  - `declan@email.com` - Declan Walsh (HC: 20)

**Events (3 total):**
- **Turnberry Golf Championship** - October 15, 2025 - £125/£140 (with meals)
- **Irish Golf Society Scotland AGM 2025** - November 20, 2025 - £25 (no guests, no meals)
- **Christmas Dinner 2025** - December 14, 2025 - £95/£105 (with starters and meals)

**Clean Slate:**
- 0 bookings initially
- 3 menus (for events with meal ordering)
- All members have unpaid subscriptions for testing subscription tracking

### 🚀 Performance Testing

The system includes performance testing capabilities:

```bash
# Test with volume data
npm run volume:performance
```

**What it tests:**
- Dashboard loading with 120+ members
- Booking management with full-capacity events  
- Admin interfaces under realistic load
- Database query performance
- Memory usage and response times

### 🛡️ Data Safety Features

#### **Safe Cleanup Operations**
- Test data is clearly prefixed (`test.*`, `volume.*`) for safe identification
- Cleanup operations only target prefixed test data
- Real member data is preserved during cleanup operations

#### **Re-runnable Tests**
All test suites are designed to be re-runnable:
- Cleanup removes previous test data before creating new data
- Idempotent operations prevent duplicate data creation
- Transaction-based operations ensure data consistency

#### **Development Workflow Integration**
```bash
# Typical development workflow:
npm run reset:clean          # Start with fresh data
npm run volume:test          # Test with realistic load
# ... develop features ...
npm run volume:cleanup       # Clean up when done
npm run test:full           # Quick functionality test
```

### 📋 Database Management Best Practices

#### **Regular Maintenance**
```bash
# Weekly cleanup during development
npm run cleanup:all

# Fresh start for major feature development  
npm run reset:clean

# Performance validation
npm run volume:test
```

#### **Production Considerations**
- **Never run reset commands on production databases**
- Use `npm run db:seed` only for initial production setup
- Test data scripts are development-only tools
- Always backup production data before schema changes

#### **Troubleshooting Database Issues**
```bash
# Connection problems
npm run db:push

# Schema out of sync  
npx prisma db pull           # Pull latest schema from DB
npx prisma generate          # Regenerate Prisma client

# Complete reset (development only)
npm run reset:clean

# Check database state
npm run db:studio
```

This testing and database management system ensures your golf society application can handle real-world usage patterns while maintaining clean development workflows and data integrity.

## 🌐 Deployment

### Vercel Deployment

1. **Connect to Vercel:**
   - Go to [vercel.com](https://vercel.com)
   - Import your GitHub repository

2. **Set Environment Variables:**
   ```env
   DATABASE_URL=postgresql://your-neon-connection-string
   NEXTAUTH_URL=https://your-app.vercel.app
   NEXTAUTH_SECRET=your-secure-secret-key
   BLOB_READ_WRITE_TOKEN=your-vercel-blob-token
   ```

3. **Create Vercel Blob Store (for profile images):**
   - Go to your Vercel project dashboard
   - Navigate to **Storage** tab
   - Click **Create Database** → **Blob**
   - Name it: `golf-society-images`
   - Set **Custom Prefix** to: `profile`
   - Copy the `BLOB_READ_WRITE_TOKEN` to your environment variables
   - Profile images are stored as: `profile/{userId}-{timestamp}.jpg`

4. **Deploy:**
   - Vercel will automatically build and deploy
   - Database tables will be created and seeded automatically

### 💰 Free Tier Hosting Costs

**✅ Completely Free Option:**
- **Vercel Free Tier**: Unlimited static deployments, 100GB bandwidth/month, 100GB-hours compute
- **Neon Free Tier**: 0.5GB PostgreSQL storage, sufficient for golf society data
- **Domain**: Optional ~$10-15/year (can use free vercel.app subdomain)
- **Total Cost**: $0-15/year

**⚠️ If You Outgrow Free Limits:**
- **Vercel Pro**: $20/month (team features, more bandwidth)
- **Neon Paid**: $19/month (more storage/compute)
- **Maximum Cost**: $39/month

**🎯 Perfect for Golf Societies:**
- Small user base (20-100 members)
- Seasonal usage patterns
- Simple data storage needs
- Should stay free indefinitely for typical golf society usage

### Database Setup (Neon)

1. **Create Neon Account:** [neon.tech](https://neon.tech)
2. **Create Database:** Choose PostgreSQL 17, AWS Europe West 2 (London)
3. **Copy Connection String:** Use in `DATABASE_URL`

## 👥 User Accounts

### Test Accounts (Seeded Data)

**Administrator:**
- Email: `admin@irishgolfsocietyscotland.com`
- Password: `admin123`
- Access: Full system management

**Member:**
- Email: `seamus@email.com`
- Password: `member123`
- Access: Booking and profile management

### New Member Registration

**Self-Service Registration Available:**
- **Required Fields**: Email and password
- **Optional Fields**: Name, handicap, phone number
- **Auto-Generated**: Member numbers (IGS001, IGS002, etc.)
- **Default Values**: Name="New Member", handicap=28.0
- **Security**: Passwords encrypted with bcrypt

### Sample Outings

1. **Loch Lomond (Carrick Golf Course)**
   - Date: Friday, June 20, 2025
   - Pricing: £90 members, £105 guests
   - Menu: Full Scottish golf club menu

2. **Cruden Bay Golf Club**
   - Date: Friday, August 29, 2025
   - Pricing: TBC
   - Menu: Traditional Scottish options

## 🔐 Security Features

- **NextAuth.js Authentication**: Secure session management
- **Password Hashing**: bcrypt for secure password storage
- **Self-Service Password Reset**: Secure email-based password recovery
- **Token-Based Reset**: Time-limited, single-use reset tokens (30 minutes)
- **Email Enumeration Protection**: Consistent responses to prevent account discovery
- **Role-Based Access**: Admin and member permission levels
- **Environment Variables**: Secure configuration management
- **Input Validation**: Zod schema validation for all forms
- **Email Uniqueness**: Prevents duplicate registrations

## 📱 Mobile Features

### Member Dashboard
- **Responsive Cards**: Stack vertically on mobile, enhanced desktop grid
- **Touch-Friendly Buttons**: Full-width booking buttons
- **Optimized Info Display**: Clean, readable layout with consolidated information
- **Smart Progress Indicators**: Color-coded capacity tracking

### Authentication System
- **Tabbed Interface**: Clean sign-in/sign-up switching
- **Mobile-Optimized Forms**: Large input fields and touch-friendly buttons
- **Registration Flow**: Complete new member onboarding
- **Success Messaging**: Clear feedback and auto-redirect

### Booking Form
- **Large Form Fields**: Easy touch input
- **Responsive Dropdowns**: Mobile-optimized selectors
- **Guest Management**: Easy addition and meal selection

### Bank Transfer Modal
- **Copy Functionality**: One-tap copying of bank details
- **Mobile Layout**: Stacked information for easy reading
- **Professional Design**: Branded and trustworthy appearance

## 🎯 Business Features

### For Golf Clubs
- **Meal Planning**: Exact dish counts and percentages
- **Capacity Management**: Real-time availability tracking
- **Member Information**: Handicaps and dietary requirements

### For Society Admins
- **Advanced Booking Management**: Complete booking oversight with filtering by payment and booking status
- **Payment Tracking**: Quickly identify unpaid bookings and manage payment statuses
- **Member Management**: Profile updates and password resets with improved modal design
- **Financial Tracking**: Enhanced payment status monitoring with one-click "Mark as Paid" functionality
- **New Member Oversight**: View and manage self-registered members

### For Members
- **Easy Registration**: Self-service account creation
- **Easy Booking**: Streamlined reservation process
- **Mobile Access**: Book from anywhere on any device
- **Payment Integration**: Clear bank transfer instructions
- **Profile Management**: Update details after registration

## 🚨 Troubleshooting

### Common Issues

**Database Connection Error:**
```bash
# Make sure your .env file has the correct DATABASE_URL
# Copy from .env.example and update with your Neon connection string
```

**Build Errors:**
```bash
# Clear Next.js cache
rm -rf .next
npm run build
```

**Port Already in Use:**
```bash
# Next.js will automatically try ports 3001, 3002, etc.
# Or specify a different port:
npm run dev -- -p 3001
```

**Environment Variables Not Loading:**
```bash
# Make sure your file is named .env.local (not .env.txt)
# Restart the development server after changes
```

**Registration Issues:**
```bash
# Ensure database is properly seeded
npm run db:seed
# Check that email addresses are unique
```

## 📞 Support

For issues or questions:
1. Check the troubleshooting section above
2. Review the terminal output for specific error messages
3. Ensure all environment variables are correctly set
4. Verify database connection and seeding
5. Test member registration flow with unique email addresses

## 🎉 What's Included

This system provides everything needed for a professional golf society:

✅ **Member Management** - Complete profiles and handicap tracking  
✅ **Self-Service Registration** - New members can sign up independently  
✅ **Booking System** - Individual meal selection for all participants  
✅ **Admin Dashboard** - Full management capabilities  
✅ **Mobile Experience** - Optimized for phones and tablets  
✅ **Enhanced Desktop UI** - Improved spacing and consolidated information  
✅ **Payment Integration** - Bank transfer with automated details  
✅ **Meal Coordination** - Detailed reports for golf clubs with seeded options  
✅ **Professional Design** - Golf-themed and branded interface with consistent styling  
✅ **Production Ready** - Deployed on Vercel with PostgreSQL  
✅ **Security Features** - Encrypted passwords and input validation  

The system is designed to handle real golf society operations with professional presentation, complete functionality for both members and administrators, and a streamlined onboarding process for new members.

## 🆕 Recent Updates

### Enhanced Admin & Meal Management System (November 2025 - Latest)
- **Payment Reference System**: Automatic bank transfer references with format `LASTNAME-EVENTTYPE-MMMDD-XXXX` (e.g., OSULLIVAN-XMAS-DEC25-Q6DN)
  - Generated automatically during booking creation
  - Displayed on admin booking cards for easy payment matching
  - Includes member name, event type (GOLF/XMAS/AGM), event date, and unique ID
- **Collapsible Booking Cards**: Admin booking management optimized for better screen space usage
  - Expand/collapse individual bookings to view 2-3x more bookings on screen
  - "Expand All" / "Collapse All" bulk actions in header
  - Compact summary always visible (guest count, meals indicator, payment ref)
  - Reduced padding and spacing when collapsed (60% space reduction)
- **Separate Meal Management Modals**:
  - **Menu Management Modal**: Add, edit, or remove menu items for any outing (starters, mains, desserts)
  - **Meal Edit Modal**: Edit meal selections separately from other booking details
  - Located next to "Edit Outing" button for easy access
- **Enhanced Meal Selection UI**:
  - Beautiful card-based radio buttons with descriptions and allergen warnings
  - Mobile-optimized with large touch targets
  - Green highlight with check icon on selection
  - Defensive rendering to prevent React object errors
- **Guest Limit Increased**: Maximum guests per booking increased from 3 to 5
- **Pre-Booking Meal Validation**:
  - Validates all member and guest meal selections before submission
  - Detailed error messages showing which person needs what selection
  - Prevents incomplete bookings
- **Production-Ready Seeding**: Removed test outings from seed data
  - Fresh installations only create users and common menu options
  - Admins create real outings via dashboard

### Simplified Meal Ordering System
- **Removed "Pick on Day" Option**: Eliminated confusing dual-choice system that complicated kitchen planning
- **Clear Requirements**: Either meal ordering is enabled (meals required) or disabled (no meals)
- **Automatic Christmas Dinner Setup**: Creates outings with meal ordering and starters pre-enabled
- **Starter Course Support**: Added optional starter course for Christmas Dinners and special events
- **Kitchen-Friendly**: Clear meal requirements eliminate uncertainty for catering preparation
- **Simplified Admin Interface**: Single checkbox replaces complex nested meal ordering options
- **Better UX**: Members no longer confused by multiple meal selection paths

### Advanced Admin Filtering System
- **Payment Status Filters**: Filter bookings by pending/paid/refunded to quickly identify payment issues
- **Booking Status Filters**: Filter by pending/confirmed/cancelled for better organization
- **Real-time Filtering**: Instant filtering with clear filter indicators and easy reset
- **Enhanced UI**: Professional filter controls integrated into booking management header

### Multi-Event System Implementation
- **Event Types**: Support for Golf Outings, AGMs, and Christmas Dinners
- **AGM-Specific Logic**: Automatic hiding of guest-related UI elements for AGM events (no guests allowed)
- **Christmas Dinner Styling**: Beautiful red gradient backgrounds for Christmas events
- **Flexible Pricing**: Optional guest pricing for AGMs, standard pricing for others
- **Conditional Features**: Handicap tracking only for golf events, menus optional for AGMs
- **Smart Guest Limits**: Up to 5 for Golf/Christmas, 0 for AGMs
- **Event-Specific UI**: Dynamic form fields and validation based on event type

### Enhanced Admin Interface
- **Event Type Selector**: Choose between Golf Outing, AGM, or Christmas Dinner
- **Conditional Menu System**: Menu configuration only appears for events that need it
- **Dynamic Pricing Fields**: Guest price field hidden for AGMs
- **Smart Validation**: Menu requirements based on event type
- **Improved Modal Design**: Better positioning and responsive design for edit dialogs

### Improved Booking System
- **Event-Aware Booking**: Different flows and validations per event type
- **Dietary Requirements**: Added field for AGMs and Christmas Dinners
- **Guest Limit Enforcement**: Automatic validation against event-specific limits
- **Conditional Handicap Tracking**: Only collected for golf events
- **AGM Guest Logic**: Complete hiding of guest sections for AGM events

### Database Schema Updates
- **Event Type Field**: Added to outings table with support for multiple event types
- **Flexible Guest Configuration**: maxGuests and guestLabel fields
- **Optional Handicap**: Made handicap field optional in bookings for AGM events
- **Dietary Support**: Added dietaryRequirements field for non-golf events 

## 📱 PWA & App Icon Setup

### Custom App Icons
When users save your golf app to their phone's home screen, it will display the Irish Golf Society logo as the app icon.

**To set up app icons:**
1. **Automatic Generation** (Recommended):
   ```bash
   # If you have ImageMagick installed
   ./scripts/generate-icons.ps1  # Windows PowerShell
   # or
   ./scripts/generate-icons.sh   # Mac/Linux
   ```

2. **Manual Creation**: See `ICON_SETUP.md` for detailed instructions

3. **Online Generator**: Use https://realfavicongenerator.net/ with your logo

**What this enables:**
- ✅ Custom Irish Golf Society icon on home screen
- ✅ Professional app appearance when installed
- ✅ PWA (Progressive Web App) capabilities
- ✅ Branded browser tabs and bookmarks
- ✅ Standalone app experience on mobile devices 

See https://resend.com/docs/knowledge-base/ionos for email functionality