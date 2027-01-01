-- AlterTable
ALTER TABLE "shopping_lists" ADD COLUMN     "share_token" VARCHAR(64);

-- CreateIndex
CREATE UNIQUE INDEX "shopping_lists_share_token_key" ON "shopping_lists"("share_token");

