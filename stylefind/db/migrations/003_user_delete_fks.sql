-- Deleting a user (e.g. a data-erasure request) must not be blocked by records that merely
-- remember who did something. Those references become NULL; audit_logs keep the action.
ALTER TABLE merchant_integrations DROP CONSTRAINT merchant_integrations_authorised_by_fkey,
  ADD CONSTRAINT merchant_integrations_authorised_by_fkey FOREIGN KEY (authorised_by) REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE merchant_ratings DROP CONSTRAINT merchant_ratings_verified_by_fkey,
  ADD CONSTRAINT merchant_ratings_verified_by_fkey FOREIGN KEY (verified_by) REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE listing_reports DROP CONSTRAINT listing_reports_resolved_by_fkey,
  ADD CONSTRAINT listing_reports_resolved_by_fkey FOREIGN KEY (resolved_by) REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE sponsored_placements DROP CONSTRAINT sponsored_placements_created_by_fkey,
  ADD CONSTRAINT sponsored_placements_created_by_fkey FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL;
