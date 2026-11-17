import { afterAll, beforeAll, beforeEach, describe, expect, it } from "@jest/globals";
import {
  api,
  bearer,
  createBusiness,
  registerUser,
  resetData,
  setupTestApp,
} from "../helpers/api.js";

let app;
let pool;
let http;
let author;
let viewer;
let business;

const uniqueOrder = () => `TEST-${Math.random().toString(36).slice(2, 10)}`;

beforeAll(async () => {
  ({ app, pool } = await setupTestApp());
  http = api(app);
});

afterAll(async () => {
  await pool.end();
});

beforeEach(async () => {
  await resetData(pool);
  author = await registerUser(app, { phone: "3370000001", first: "Ana" });
  viewer = await registerUser(app, { phone: "3370000002", first: "Beto" });
  business = await createBusiness(pool, { name: "Taquería Social" });
  await pool.query(
    "INSERT INTO business_members (user_id, business_id, role) VALUES ($1, $2, 'admin')",
    [author.uid, business.id]
  );
  await pool.query(
    `INSERT INTO orders
       (order_number, user_id, business_id, status, items_count, subtotal, total,
        fulfillment_channel, payment_method)
     VALUES ($1, $2, $3, 'delivered', 1, 5, 5, 'pickup', 'cash')`,
    [uniqueOrder(), author.uid, business.id]
  );
});

describe("reseñas", () => {
  it("crea, lista, actualiza, vota y elimina una reseña", async () => {
    const created = await http
      .post(`/api/businesses/${business.id}/reviews`)
      .set(bearer(author.token))
      .send({ rating: 5, body: "Muy buena atención y precios justos." });

    expect(created.status).toBe(201);
    expect(created.body.data.rating).toBe(5);
    expect(created.body.data.verified_purchase).toBe(true);
    expect(created.body.data.user.name).toBe("Ana User");

    const list = await http.get(`/api/businesses/${business.id}/reviews`);
    expect(list.status).toBe(200);
    expect(list.body.data).toHaveLength(1);

    const social = await http.get(`/api/businesses/${business.id}/social`);
    expect(social.status).toBe(200);
    expect(Number(social.body.data.rating_avg)).toBe(5);
    expect(social.body.data.rating_count).toBe(1);

    const duplicate = await http
      .post(`/api/businesses/${business.id}/reviews`)
      .set(bearer(author.token))
      .send({ rating: 4, body: "Otra reseña del mismo usuario." });
    expect(duplicate.status).toBe(409);

    const updated = await http
      .put(`/api/reviews/${created.body.data.id}`)
      .set(bearer(author.token))
      .send({ rating: 4, body: "Actualizo mi reseña después de volver." });
    expect(updated.status).toBe(200);
    expect(updated.body.data.rating).toBe(4);

    const vote = await http
      .post(`/api/reviews/${created.body.data.id}/vote`)
      .set(bearer(viewer.token));
    expect(vote.status).toBe(200);
    expect(vote.body.data.helpful).toBe(true);
    expect(vote.body.data.helpful_count).toBe(1);

    const unvote = await http
      .post(`/api/reviews/${created.body.data.id}/vote`)
      .set(bearer(viewer.token));
    expect(unvote.body.data.helpful).toBe(false);

    const forbidden = await http
      .delete(`/api/reviews/${created.body.data.id}`)
      .set(bearer(viewer.token));
    expect(forbidden.status).toBe(403);

    const deleted = await http
      .delete(`/api/reviews/${created.body.data.id}`)
      .set(bearer(author.token));
    expect(deleted.status).toBe(200);

    const after = await http.get(`/api/businesses/${business.id}/social`);
    expect(after.body.data.rating_count).toBe(0);
  });

  it("otorga XP por reseñar y por voto útil", async () => {
    const created = await http
      .post(`/api/businesses/${business.id}/reviews`)
      .set(bearer(author.token))
      .send({ rating: 5, body: "Excelente lugar, volveré pronto." });
    expect(created.status).toBe(201);

    const first = await pool.query("SELECT explorer_xp FROM users WHERE uid = $1", [author.uid]);
    expect(first.rows[0].explorer_xp).toBeGreaterThanOrEqual(15);

    await http
      .post(`/api/reviews/${created.body.data.id}/vote`)
      .set(bearer(viewer.token));

    const second = await pool.query("SELECT explorer_xp FROM users WHERE uid = $1", [author.uid]);
    expect(second.rows[0].explorer_xp).toBeGreaterThan(first.rows[0].explorer_xp);
  });
});

describe("posts, likes y comentarios", () => {
  it("publica, lista en feed, da like y comenta", async () => {
    const post = await http
      .post("/api/posts")
      .set(bearer(author.token))
      .send({ body: "Hoy hay promoción en la taquería." });
    expect(post.status).toBe(201);
    expect(post.body.data.author.name).toBe("Ana User");

    const feed = await http.get("/api/feed");
    expect(feed.status).toBe(200);
    expect(feed.body.data.map((item) => item.id)).toContain(post.body.data.id);

    const like = await http
      .post(`/api/posts/${post.body.data.id}/like`)
      .set(bearer(viewer.token));
    expect(like.body.data.liked).toBe(true);
    expect(like.body.data.count).toBe(1);

    const unlike = await http
      .post(`/api/posts/${post.body.data.id}/like`)
      .set(bearer(viewer.token));
    expect(unlike.body.data.liked).toBe(false);

    const comment = await http
      .post(`/api/posts/${post.body.data.id}/comments`)
      .set(bearer(viewer.token))
      .send({ body: "¿Hasta qué hora?" });
    expect(comment.status).toBe(201);

    const comments = await http.get(`/api/posts/${post.body.data.id}/comments`);
    expect(comments.body.data).toHaveLength(1);
    expect(comments.body.data[0].body).toBe("¿Hasta qué hora?");

    const deleted = await http
      .delete(`/api/comments/${comment.body.data.id}`)
      .set(bearer(viewer.token));
    expect(deleted.status).toBe(200);
  });

  it("permite publicar como negocio al admin y lista sus posts", async () => {
    const post = await http
      .post("/api/posts")
      .set(bearer(author.token))
      .send({ body: "Nuevo menú disponible.", business_id: business.id });
    expect(post.status).toBe(201);
    expect(post.body.data.business.id).toBe(business.id);

    const businessPosts = await http.get(`/api/businesses/${business.id}/posts`);
    expect(businessPosts.status).toBe(200);
    expect(businessPosts.body.data).toHaveLength(1);
  });

  it("solo el autor o super admin puede borrar un post", async () => {
    const post = await http
      .post("/api/posts")
      .set(bearer(author.token))
      .send({ body: "Publicación temporal." });

    const forbidden = await http
      .delete(`/api/posts/${post.body.data.id}`)
      .set(bearer(viewer.token));
    expect(forbidden.status).toBe(403);

    const deleted = await http
      .delete(`/api/posts/${post.body.data.id}`)
      .set(bearer(author.token));
    expect(deleted.status).toBe(200);
  });
});

describe("follows, guardados y listas", () => {
  it("sigue y deja de seguir un negocio", async () => {
    const follow = await http
      .post("/api/follows")
      .set(bearer(viewer.token))
      .send({ target_type: "business", target_id: business.id });
    expect(follow.status).toBe(200);
    expect(follow.body.data.following).toBe(true);

    const social = await http
      .get(`/api/businesses/${business.id}/social`)
      .set(bearer(viewer.token));
    expect(social.body.data.is_following).toBe(true);

    const unfollow = await http
      .delete(`/api/follows?target_type=business&target_id=${business.id}`)
      .set(bearer(viewer.token));
    expect(unfollow.status).toBe(200);
    expect(unfollow.body.data.following).toBe(false);
  });

  it("guarda y quita un negocio", async () => {
    const saved = await http
      .post("/api/saved")
      .set(bearer(viewer.token))
      .send({ business_id: business.id });
    expect(saved.status).toBe(200);

    const list = await http.get("/api/saved").set(bearer(viewer.token));
    expect(list.body.data.map((item) => item.id)).toContain(business.id);

    const removed = await http
      .delete(`/api/saved/${business.id}`)
      .set(bearer(viewer.token));
    expect(removed.status).toBe(200);
  });

  it("crea una lista y agrega/elimina negocios", async () => {
    const created = await http
      .post("/api/lists")
      .set(bearer(viewer.token))
      .send({ title: "Joyitas del Centro", description: "Lugares que valen la pena." });
    expect(created.status).toBe(201);
    expect(created.body.data.slug).toBeTruthy();

    const added = await http
      .post(`/api/lists/${created.body.data.id}/items`)
      .set(bearer(viewer.token))
      .send({ business_id: business.id, note: "Prueba la salsa" });
    expect(added.status).toBe(200);

    const detail = await http.get(`/api/lists/${created.body.data.slug}`);
    expect(detail.status).toBe(200);
    expect(detail.body.data.items).toHaveLength(1);
    expect(detail.body.data.items[0].name).toBe("Taquería Social");

    const removed = await http
      .delete(`/api/lists/${created.body.data.id}/items/${business.id}`)
      .set(bearer(viewer.token));
    expect(removed.status).toBe(200);
  });
});

describe("perfiles y reportes", () => {
  it("devuelve el perfil público con estadísticas", async () => {
    await http
      .post(`/api/businesses/${business.id}/reviews`)
      .set(bearer(author.token))
      .send({ rating: 5, body: "Muy recomendable, excelente servicio." });

    const profile = await http.get(`/api/profiles/${author.uid}`);
    expect(profile.status).toBe(200);
    expect(profile.body.data.user.name).toBe("Ana User");
    expect(profile.body.data.stats.reviews).toBe(1);
    expect(profile.body.data.progress.rank.key).toBe("novato");
  });

  it("respeta el perfil privado", async () => {
    await pool.query("UPDATE users SET public_profile = false WHERE uid = $1", [author.uid]);

    const forbidden = await http.get(`/api/profiles/${author.uid}`);
    expect(forbidden.status).toBe(403);

    const own = await http.get(`/api/profiles/${author.uid}`).set(bearer(author.token));
    expect(own.status).toBe(200);
  });

  it("reporta reseñas, posts y lugares", async () => {
    const review = await http
      .post(`/api/businesses/${business.id}/reviews`)
      .set(bearer(author.token))
      .send({ rating: 3, body: "Está bien, aunque puede mejorar." });
    const post = await http
      .post("/api/posts")
      .set(bearer(author.token))
      .send({ body: "Publicación para reportar." });

    const reviewReport = await http
      .post("/api/reports")
      .set(bearer(viewer.token))
      .send({ type: "review", id: review.body.data.id, reason: "No es cierta" });
    expect(reviewReport.status).toBe(201);

    const postReport = await http
      .post("/api/reports")
      .set(bearer(viewer.token))
      .send({ type: "post", id: post.body.data.id, reason: "Spam" });
    expect(postReport.status).toBe(201);

    const placeReport = await http
      .post("/api/reports")
      .set(bearer(viewer.token))
      .send({ type: "place", id: business.id, reason: "Datos incorrectos" });
    expect(placeReport.status).toBe(201);
  });
});
