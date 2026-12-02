-- Align the Spring Session tables with the names its JDBC implementation actually uses.
--
-- `JdbcIndexedSessionRepository` addresses its two tables by the configured table name and derives
-- the attribute table as `<table-name>ATTRIBUTES`. MySQL on Linux is case-sensitive for table
-- names, so the lowercase `spring_session` / `spring_session_attributes` created in V1 do not match
-- and every session save failed with:
--     Table 'portal.spring_session_ATTRIBUTES' doesn't exist
-- Renaming to the uppercase names used by Spring Session's own schema fixes it without changing any
-- column. (V1 is already applied, so this must be a new migration rather than an edit.)
RENAME TABLE spring_session TO SPRING_SESSION;
RENAME TABLE spring_session_attributes TO SPRING_SESSION_ATTRIBUTES;
