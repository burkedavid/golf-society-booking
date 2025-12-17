-- DropForeignKey: Remove player1Id foreign key constraint to allow storing Entry IDs for placeholders
ALTER TABLE "matches" DROP CONSTRAINT IF EXISTS "matches_player1Id_fkey";

-- DropForeignKey: Remove player2Id foreign key constraint
ALTER TABLE "matches" DROP CONSTRAINT IF EXISTS "matches_player2Id_fkey";

-- DropForeignKey: Remove winnerId foreign key constraint
ALTER TABLE "matches" DROP CONSTRAINT IF EXISTS "matches_winnerId_fkey";
