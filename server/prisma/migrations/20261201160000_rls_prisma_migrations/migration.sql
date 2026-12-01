-- Prisma's own bookkeeping table lives in "public" too, so Supabase's REST API
-- could read it. Block that the same way as the app tables (see init_postgres).
ALTER TABLE "_prisma_migrations" ENABLE ROW LEVEL SECURITY;
