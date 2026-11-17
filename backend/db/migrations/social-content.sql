-- Fase 1: contenido social (reseñas, posts, follows, guardados y listas).

CREATE TABLE IF NOT EXISTS reviews (
  id SERIAL PRIMARY KEY,
  business_id INTEGER NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  user_id VARCHAR NOT NULL REFERENCES users(uid) ON DELETE CASCADE,
  rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  body TEXT NOT NULL DEFAULT '',
  photos JSONB NOT NULL DEFAULT '[]'::jsonb,
  verified_purchase BOOLEAN NOT NULL DEFAULT false,
  status VARCHAR(20) NOT NULL DEFAULT 'published',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT reviews_status_check CHECK (status IN ('published', 'hidden', 'reported')),
  CONSTRAINT reviews_one_per_user UNIQUE (business_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_reviews_business
  ON reviews (business_id, created_at DESC)
  WHERE status = 'published';

CREATE INDEX IF NOT EXISTS idx_reviews_user
  ON reviews (user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS review_votes (
  review_id INTEGER NOT NULL REFERENCES reviews(id) ON DELETE CASCADE,
  user_id VARCHAR NOT NULL REFERENCES users(uid) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (review_id, user_id)
);

CREATE TABLE IF NOT EXISTS posts (
  id SERIAL PRIMARY KEY,
  author_user_id VARCHAR NOT NULL REFERENCES users(uid) ON DELETE CASCADE,
  business_id INTEGER REFERENCES businesses(id) ON DELETE CASCADE,
  body TEXT NOT NULL DEFAULT '',
  media JSONB NOT NULL DEFAULT '[]'::jsonb,
  status VARCHAR(20) NOT NULL DEFAULT 'published',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT posts_status_check CHECK (status IN ('published', 'hidden', 'reported'))
);

CREATE INDEX IF NOT EXISTS idx_posts_created
  ON posts (created_at DESC)
  WHERE status = 'published';

CREATE INDEX IF NOT EXISTS idx_posts_business
  ON posts (business_id, created_at DESC)
  WHERE status = 'published';

CREATE INDEX IF NOT EXISTS idx_posts_author
  ON posts (author_user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS post_likes (
  post_id INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  user_id VARCHAR NOT NULL REFERENCES users(uid) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (post_id, user_id)
);

CREATE TABLE IF NOT EXISTS post_comments (
  id SERIAL PRIMARY KEY,
  post_id INTEGER NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  user_id VARCHAR NOT NULL REFERENCES users(uid) ON DELETE CASCADE,
  body TEXT NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'published',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT post_comments_status_check CHECK (status IN ('published', 'hidden', 'reported'))
);

CREATE INDEX IF NOT EXISTS idx_post_comments_post
  ON post_comments (post_id, created_at)
  WHERE status = 'published';

CREATE TABLE IF NOT EXISTS follows (
  id SERIAL PRIMARY KEY,
  follower_id VARCHAR NOT NULL REFERENCES users(uid) ON DELETE CASCADE,
  target_type VARCHAR(20) NOT NULL,
  target_user_id VARCHAR REFERENCES users(uid) ON DELETE CASCADE,
  target_business_id INTEGER REFERENCES businesses(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT follows_target_type_check CHECK (target_type IN ('user', 'business')),
  CONSTRAINT follows_target_check CHECK (
    (target_type = 'user' AND target_user_id IS NOT NULL AND target_business_id IS NULL)
    OR
    (target_type = 'business' AND target_business_id IS NOT NULL AND target_user_id IS NULL)
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS follows_user_unique
  ON follows (follower_id, target_user_id)
  WHERE target_type = 'user';

CREATE UNIQUE INDEX IF NOT EXISTS follows_business_unique
  ON follows (follower_id, target_business_id)
  WHERE target_type = 'business';

CREATE TABLE IF NOT EXISTS saved_businesses (
  user_id VARCHAR NOT NULL REFERENCES users(uid) ON DELETE CASCADE,
  business_id INTEGER NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, business_id)
);

CREATE TABLE IF NOT EXISTS business_lists (
  id SERIAL PRIMARY KEY,
  owner_user_id VARCHAR REFERENCES users(uid) ON DELETE SET NULL,
  title VARCHAR(120) NOT NULL,
  slug VARCHAR(140) UNIQUE NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  is_curated BOOLEAN NOT NULL DEFAULT false,
  is_public BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_business_lists_public
  ON business_lists (is_curated DESC, created_at DESC)
  WHERE is_public = true;

CREATE TABLE IF NOT EXISTS business_list_items (
  list_id INTEGER NOT NULL REFERENCES business_lists(id) ON DELETE CASCADE,
  business_id INTEGER NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  position INTEGER NOT NULL DEFAULT 0,
  note TEXT NOT NULL DEFAULT '',
  PRIMARY KEY (list_id, business_id)
);

CREATE INDEX IF NOT EXISTS idx_business_list_items_order
  ON business_list_items (list_id, position);
