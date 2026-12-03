CREATE TYPE "ProjectRole_new" AS ENUM (
    'PROJECT_MANAGER',
    'CONTRACTOR',
    'DOCUMENT_CONTROLLER',
    'ENGINEERING_REVIEWER',
    'CONSTRUCTION'
);

ALTER TABLE "project_memberships"
ALTER COLUMN "role" TYPE "ProjectRole_new"
USING (
    CASE
        WHEN "role"::text IN ('LEAD_REVIEWER', 'APPROVER')
            THEN 'ENGINEERING_REVIEWER'
        ELSE "role"::text
    END
)::"ProjectRole_new";

DROP TYPE "ProjectRole";
ALTER TYPE "ProjectRole_new" RENAME TO "ProjectRole";
