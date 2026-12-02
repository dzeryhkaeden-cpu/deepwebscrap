-- Recherche plein texte sur les resultats (url + donnees JSON)
CREATE INDEX IF NOT EXISTS "results_fts_idx"
  ON "results" USING GIN (to_tsvector('simple', coalesce("url", '') || ' ' || "data"::text));

-- Index de parcours chronologique par job (exports et comparaisons)
CREATE INDEX IF NOT EXISTS "results_job_created_idx"
  ON "results" ("jobId", "createdAt" DESC);

-- Index pour la detection des changements par planification
CREATE INDEX IF NOT EXISTS "jobs_schedule_finished_idx"
  ON "jobs" ("scheduleId", "finishedAt" DESC);
