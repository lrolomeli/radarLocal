-- Businesses authorized by a super admin can be exempt from the customer
-- reputation purchase limit. Orders placed in these businesses do not count
-- against the pending-balance cap (but still accrue reputation points on
-- delivery, letting customers raise their level faster).
ALTER TABLE businesses ADD COLUMN IF NOT EXISTS reputation_exempt BOOLEAN NOT NULL DEFAULT false;
