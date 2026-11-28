-- AlterTable
ALTER TABLE "Event" ADD COLUMN     "creatorKeyHash" TEXT,
ADD COLUMN     "decidedDate" TEXT,
ADD COLUMN     "decidedSlot" TEXT;

-- AlterTable
ALTER TABLE "Member" ADD COLUMN     "isCreator" BOOLEAN NOT NULL DEFAULT false;
