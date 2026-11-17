const RANKS = [
  { key: "novato", name: "Novato", minXp: 0, skill: "Ojo de vecino" },
  { key: "explorador", name: "Explorador", minXp: 150, skill: "Confirmación" },
  { key: "gallo", name: "Gallo", minXp: 500, skill: "Cacareo" },
  { key: "viejito_sabio", name: "Viejito Sabio", minXp: 1500, skill: "Sabiduría" },
];

const DAILY_XP_CAP = 100;

function rankForXp(xp) {
  const total = Math.max(0, Number(xp) || 0);
  let current = RANKS[0];
  for (const rank of RANKS) {
    if (total >= rank.minXp) current = rank;
  }
  return current;
}

function nextRankForXp(xp) {
  const total = Math.max(0, Number(xp) || 0);
  return RANKS.find((rank) => rank.minXp > total) || null;
}

function progressForXp(xp) {
  const total = Math.max(0, Number(xp) || 0);
  const rank = rankForXp(total);
  const next = nextRankForXp(total);
  if (!next) {
    return {
      xp: total,
      rank,
      next: null,
      xpIntoRank: total - rank.minXp,
      xpToNext: 0,
      percent: 100,
    };
  }
  const span = next.minXp - rank.minXp;
  const into = total - rank.minXp;
  return {
    xp: total,
    rank,
    next,
    xpIntoRank: into,
    xpToNext: next.minXp - total,
    percent: Math.min(100, Math.round((into / span) * 100)),
  };
}

async function awardXp(
  query,
  { userId, eventKey, eventType, points, refType = null, refId = null, metadata = {} } = {}
) {
  if (!userId) throw new Error("userId es requerido");
  if (!eventKey) throw new Error("eventKey es requerido");
  if (!eventType) throw new Error("eventType es requerido");
  const requested = Math.floor(Number(points) || 0);
  if (requested <= 0) return { awarded: 0, capped: true };

  const user = await query("SELECT explorer_xp FROM users WHERE uid = $1", [userId]);
  if (!user.rows.length) return { awarded: 0, userNotFound: true };

  const existing = await query(
    "SELECT id FROM explorer_events WHERE user_id = $1 AND event_key = $2 LIMIT 1",
    [userId, eventKey]
  );
  if (existing.rows.length) return { awarded: 0, duplicate: true };

  const daily = await query(
    `SELECT COALESCE(SUM(points), 0)::int AS total
     FROM explorer_events
     WHERE user_id = $1 AND created_at >= date_trunc('day', now())`,
    [userId]
  );
  const usedToday = daily.rows[0]?.total || 0;
  const awarded = Math.max(0, Math.min(requested, DAILY_XP_CAP - usedToday));
  if (awarded <= 0) return { awarded: 0, capped: true };

  const inserted = await query(
    `INSERT INTO explorer_events
       (user_id, event_key, event_type, points, ref_type, ref_id, metadata)
     VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb)
     ON CONFLICT (user_id, event_key) DO NOTHING
     RETURNING id`,
    [userId, eventKey, eventType, awarded, refType, refId, JSON.stringify(metadata || {})]
  );
  if (!inserted.rows.length) return { awarded: 0, duplicate: true };

  const updated = await query(
    "UPDATE users SET explorer_xp = explorer_xp + $2 WHERE uid = $1 RETURNING explorer_xp",
    [userId, awarded]
  );
  const xp = updated.rows[0]?.explorer_xp ?? 0;
  const rank = rankForXp(xp);
  await query("UPDATE users SET explorer_rank = $2 WHERE uid = $1", [userId, rank.key]);

  return {
    awarded,
    xp,
    rank,
    progress: progressForXp(xp),
  };
}

async function awardBadge(query, userId, badgeKey) {
  const { rows } = await query(
    `INSERT INTO explorer_badges (user_id, badge_key)
     VALUES ($1, $2)
     ON CONFLICT (user_id, badge_key) DO NOTHING
     RETURNING badge_key`,
    [userId, badgeKey]
  );
  return rows[0] || null;
}

async function adjustTrust(query, userId, delta) {
  const { rows } = await query(
    `UPDATE users
     SET trust_score = LEAST(100, GREATEST(0, trust_score + $2))
     WHERE uid = $1
     RETURNING trust_score`,
    [userId, delta]
  );
  return rows[0]?.trust_score ?? null;
}

async function getProfile(query, userId) {
  const { rows } = await query(
    `SELECT uid, first_name, last_name, phone, email, avatar, bio, neighborhood,
            public_profile, explorer_xp, explorer_rank, trust_score, strikes, created_at
     FROM users
     WHERE uid = $1`,
    [userId]
  );
  if (!rows.length) return null;
  const user = rows[0];

  const [badges, statsRows] = await Promise.all([
    query(
      `SELECT badge_key, awarded_at
       FROM explorer_badges
       WHERE user_id = $1
       ORDER BY awarded_at`,
      [userId]
    ),
    query(
      `SELECT
         (SELECT COUNT(*)::int FROM reviews WHERE user_id = $1 AND status = 'published') AS reviews,
         (SELECT COUNT(*)::int FROM businesses
          WHERE created_by = $1 AND profile_status IN ('pending_confirmation', 'community', 'active')) AS places,
         (SELECT COUNT(*)::int FROM place_confirmations WHERE user_id = $1) AS confirmations,
         (SELECT COUNT(*)::int FROM place_confirmations pc
          JOIN businesses b ON b.id = pc.business_id
          WHERE b.created_by = $1) AS confirmations_received,
         (SELECT COUNT(*)::int FROM businesses
          WHERE created_by = $1 AND profile_status IN ('community', 'active')) AS published_places,
         (SELECT COUNT(*)::int FROM businesses
          WHERE created_by = $1 AND profile_status = 'pending_confirmation') AS pending_places`,
      [userId]
    ),
  ]);

  const stats = statsRows.rows[0] || {};
  const missions = [
    {
      key: "first-pin",
      title: "Primer pin",
      description: "Agrega tu primer lugar",
      progress: Math.min(stats.places || 0, 1),
      target: 1,
      done: (stats.places || 0) >= 1,
    },
    {
      key: "first-confirmation",
      title: "Que te confirmen",
      description: "Consigue la primera confirmación de un lugar",
      progress: Math.min(stats.confirmations_received || 0, 1),
      target: 1,
      done: (stats.confirmations_received || 0) >= 1,
    },
    {
      key: "published",
      title: "Publicado",
      description: "Publica tu primer lugar",
      progress: Math.min(stats.published_places || 0, 1),
      target: 1,
      done: (stats.published_places || 0) >= 1,
    },
    {
      key: "critic",
      title: "Crítico",
      description: "Escribe 3 reseñas",
      progress: Math.min(stats.reviews || 0, 3),
      target: 3,
      done: (stats.reviews || 0) >= 3,
    },
    {
      key: "guide",
      title: "Guía del barrio",
      description: "Publica 3 lugares",
      progress: Math.min(stats.published_places || 0, 3),
      target: 3,
      done: (stats.published_places || 0) >= 3,
    },
  ];

  return {
    user: {
      uid: user.uid,
      name: [user.first_name, user.last_name].filter(Boolean).join(" "),
      phone: user.phone,
      email: user.email,
      avatar: user.avatar,
      bio: user.bio,
      neighborhood: user.neighborhood,
      public_profile: user.public_profile,
      explorer_xp: user.explorer_xp,
      explorer_rank: user.explorer_rank,
      trust_score: user.trust_score,
      strikes: user.strikes,
      member_since: user.created_at,
    },
    progress: progressForXp(user.explorer_xp),
    badges: badges.rows,
    stats,
    missions,
  };
}

export {
  RANKS,
  DAILY_XP_CAP,
  rankForXp,
  nextRankForXp,
  progressForXp,
  awardXp,
  awardBadge,
  adjustTrust,
  getProfile,
};
export default {
  RANKS,
  DAILY_XP_CAP,
  rankForXp,
  nextRankForXp,
  progressForXp,
  awardXp,
  awardBadge,
  adjustTrust,
  getProfile,
};
