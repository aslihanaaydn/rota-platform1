ALTER TABLE "conversation_preferences"
ADD COLUMN "isMuted" BOOLEAN NOT NULL DEFAULT false;

CREATE INDEX "conversation_preferences_userId_isMuted_idx"
ON "conversation_preferences"("userId", "isMuted");
