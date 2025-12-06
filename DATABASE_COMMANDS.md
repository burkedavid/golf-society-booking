# Database Management Commands

Quick reference for managing the Irish Golf Society booking system database.

## 🔄 Database Reset & Cleanup

### **Reset to Clean Seed Data**
```bash
npm run reset:clean
# OR
npm run db:reset
```
**What it does:** Complete database reset to clean seed state
- Drops all existing data
- Re-creates tables with schema
- Seeds with clean test data (1 admin + 5 members + 2 events)
- **Use this when:** You want a completely fresh start

### **Clean Up Test Data Only**
```bash
npm run cleanup:all
```
**What it does:** Removes test and volume data but keeps existing real data
- Removes test users (test.* emails)
- Removes volume users (volume.* emails)  
- Removes TEST events and VOLUME TEST events
- Keeps original seed data and any manually created data
- **Use this when:** You want to remove test data but keep real member data

## 🧪 Testing Commands

### **Basic Testing**
```bash
npm run test:full           # Complete basic test suite (4 members, 3 events)
npm run test:setup          # Create test users and events only
npm run test:cleanup        # Remove basic test data only
```

### **Volume Testing (120+ Members)**
```bash
npm run volume:test         # Complete volume test (120 members, full capacity events)
npm run volume:generate     # Create 120 test members only
npm run volume:cleanup      # Remove volume test data only
npm run volume:performance  # Test performance with existing volume data
```

## 📊 Database Operations

### **Core Database Commands**
```bash
npm run db:seed             # Add seed data to existing database
npm run db:push             # Push schema changes to database
npm run db:studio           # Open Prisma Studio GUI
```

### **Development Workflow**
```bash
npx prisma db push --force-reset  # Nuclear option: complete reset
npm run db:seed                   # Re-add seed data
```

## 🎯 Common Scenarios

### **I want a completely fresh database**
```bash
npm run reset:clean
```

### **I want to remove test data but keep real members**
```bash
npm run cleanup:all
```

### **I want to test with realistic volume (120 members)**
```bash
npm run volume:test
# When done testing:
npm run volume:cleanup
```

### **I want to test basic functionality**
```bash
npm run test:full
# When done testing:
npm run test:cleanup
```

### **I've made schema changes and need to reset**
```bash
npm run db:push             # Push schema changes
npm run db:seed             # Add seed data if needed
```

## 📋 Current Seed Data

After running `npm run reset:clean`, you'll have:

### **Users (6 total)**
- **Admin**: `admin@irishgolfsocietyscotland.com` / `admin123`
- **Members** (all password `member123`):
  - `seamus@email.com`
  - `paddy@email.com`  
  - `brendan@email.com`
  - `liam@email.com`
  - `declan@email.com`

### **Events (2 total)**
- **Loch Lomond (Carrick Golf Course)** - June 20, 2025 - £90/£105
- **Cruden Bay Golf Club** - August 29, 2025 - TBC

### **Clean Slate**
- 0 bookings
- 2 menus (for the events above)
- All members have unpaid subscriptions (testing subscription tracking)

## ⚠️ Important Notes

- **`reset:clean`** is destructive - it removes ALL data
- **`cleanup:all`** is safer - only removes test data
- Test data is prefixed with `test.` or `volume.` in emails
- Seed data is the minimal viable dataset for development
- Always backup production data before running reset commands
- Volume tests create realistic data volumes for performance testing

## 🆘 Troubleshooting

### **Database connection issues**
```bash
npm run db:push
```

### **Schema out of sync**
```bash
npx prisma db pull          # Pull latest schema from DB
npx prisma generate         # Regenerate Prisma client
```

### **Start completely over**
```bash
npm run reset:clean
```

### **Check current database state**
```bash
npm run db:studio
```