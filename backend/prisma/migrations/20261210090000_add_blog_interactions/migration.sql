ALTER TABLE "Like" ADD COLUMN IF NOT EXISTS "blogId" UUID;
ALTER TABLE "Like" ALTER COLUMN "postId" DROP NOT NULL;

ALTER TABLE "Comment" ADD COLUMN IF NOT EXISTS "blogId" UUID;
ALTER TABLE "Comment" ALTER COLUMN "postId" DROP NOT NULL;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'Like_blogId_fkey' AND conrelid = '"Like"'::regclass
    ) THEN
        ALTER TABLE "Like" ADD CONSTRAINT "Like_blogId_fkey"
            FOREIGN KEY ("blogId") REFERENCES "BlogPost"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'Comment_blogId_fkey' AND conrelid = '"Comment"'::regclass
    ) THEN
        ALTER TABLE "Comment" ADD CONSTRAINT "Comment_blogId_fkey"
            FOREIGN KEY ("blogId") REFERENCES "BlogPost"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS "Like_userId_blogId_key" ON "Like"("userId", "blogId");
CREATE INDEX IF NOT EXISTS "Like_blogId_idx" ON "Like"("blogId");
CREATE INDEX IF NOT EXISTS "Comment_blogId_idx" ON "Comment"("blogId");

DO $$
BEGIN
    IF to_regclass('"BlogLike"') IS NOT NULL THEN
        INSERT INTO "Like" ("id", "userId", "postId", "blogId", "createdAt", "updatedAt")
        SELECT gen_random_uuid(), "userId", NULL, "blogId", "createdAt", "updatedAt"
        FROM "BlogLike"
        ON CONFLICT ("userId", "blogId") DO NOTHING;
    END IF;
END $$;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'Like_exactly_one_target_check' AND conrelid = '"Like"'::regclass
    ) THEN
        ALTER TABLE "Like" ADD CONSTRAINT "Like_exactly_one_target_check"
            CHECK (("postId" IS NOT NULL AND "blogId" IS NULL) OR ("postId" IS NULL AND "blogId" IS NOT NULL));
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'Comment_exactly_one_target_check' AND conrelid = '"Comment"'::regclass
    ) THEN
        ALTER TABLE "Comment" ADD CONSTRAINT "Comment_exactly_one_target_check"
            CHECK (("postId" IS NOT NULL AND "blogId" IS NULL) OR ("postId" IS NULL AND "blogId" IS NOT NULL));
    END IF;
END $$;

DROP TABLE IF EXISTS "BlogLike";
