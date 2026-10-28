import { afterAll, beforeAll, beforeEach, describe, expect, it } from "@jest/globals";
import {
  api,
  bearer,
  createDriver,
  makeSuperAdmin,
  registerUser,
  resetData,
  setupTestApp,
} from "../helpers/api.js";

let app;
let pool;
let http;
let admin;
let regular;

beforeAll(async () => {
  ({ app, pool } = await setupTestApp());
  http = api(app);
});

afterAll(async () => {
  await pool.end();
});

beforeEach(async () => {
  await resetData(pool);
  admin = await registerUser(app, { phone: "3301000001", first: "Super" });
  await makeSuperAdmin(pool, admin.uid);
  regular = await registerUser(app, { phone: "3301000002", first: "Cliente" });
});

const createOffice = (body) =>
  http.post("/api/_super/offices", {
    name: "Oficina Centro",
    address: "Av. Hidalgo 100",
    latitude: 20.6597,
    longitude: -103.3496,
    phone: "3312345678",
    hours: "Lun–Vie 9:00–18:00",
    ...body,
  }).set(bearer(admin.token));

describe("oficinas de Aytencargo", () => {
  it("crea, edita, desactiva y elimina oficinas", async () => {
    const created = await createOffice();
    expect(created.status).toBe(201);
    expect(created.body.name).toBe("Oficina Centro");
    expect(created.body.active).toBe(true);

    const updated = await http
      .put(`/api/_super/offices/${created.body.id}`, {
        name: "Oficina Sur",
        phone: "3399999999",
      })
      .set(bearer(admin.token));
    expect(updated.status).toBe(200);
    expect(updated.body.name).toBe("Oficina Sur");
    expect(updated.body.phone).toBe("3399999999");

    const disabled = await http
      .put(`/api/_super/offices/${created.body.id}`, { active: false })
      .set(bearer(admin.token));
    expect(disabled.status).toBe(200);
    expect(disabled.body.active).toBe(false);

    const removed = await http
      .delete(`/api/_super/offices/${created.body.id}`)
      .set(bearer(admin.token));
    expect(removed.status).toBe(200);
    expect(removed.body).toEqual({ deleted: true, id: created.body.id });
  });

  it("valida nombre, dirección y coordenadas", async () => {
    const noName = await createOffice({ name: "" });
    expect(noName.status).toBe(400);
    expect(noName.body.code).toBe("office_name_required");

    const noAddress = await createOffice({ address: "" });
    expect(noAddress.status).toBe(400);
    expect(noAddress.body.code).toBe("office_address_required");

    const badLatitude = await createOffice({ latitude: 200 });
    expect(badLatitude.status).toBe(400);
    expect(badLatitude.body.code).toBe("invalid_office_latitude");

    const incomplete = await createOffice({ longitude: undefined });
    expect(incomplete.status).toBe(400);
    expect(incomplete.body.code).toBe("office_coordinates_incomplete");
  });

  it("solo el super admin administra oficinas", async () => {
    const list = await http.get("/api/_super/offices").set(bearer(regular.token));
    expect(list.status).toBe(403);

    const created = await http
      .post("/api/_super/offices", { name: "X", address: "Y" })
      .set(bearer(regular.token));
    expect(created.status).toBe(403);
  });

  it("el repartidor recibe solo oficinas activas", async () => {
    await createOffice();
    const inactive = await createOffice({
      name: "Oficina Norte",
      address: "Av. Norte 200",
      active: false,
    });
    expect(inactive.status).toBe(201);
    await createDriver(pool, regular.uid);

    const res = await http.get("/api/driver/me").set(bearer(regular.token));

    expect(res.status).toBe(200);
    expect(res.body.offices).toHaveLength(1);
    expect(res.body.offices[0].name).toBe("Oficina Centro");
  });
});
