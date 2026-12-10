import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { GET as certificateRoute } from "../src/app/api/certificate/route";
import { certificateLines, drawCertificate, shareMode, shareOrDownload, type CertificateInput } from "../src/components/CertificateCanvas";
import { certificateStatus } from "../src/lib/certificate";
import { COPY } from "../src/lib/copy";
import { hotelPack } from "../src/lib/seed/packs/hotel";
import { setClockForTests } from "../src/lib/server/clock";
import { createOwnerSituation } from "../src/lib/server/db/situations";
import { addStaff } from "../src/lib/server/db/users";
import { createOwnerBusiness, createSession } from "./helpers/ownerSession";
import { createTestDb, type TestDb } from "./helpers/testDb";

const AT = new Date("2026-12-10T06:30:00Z");
const pass = (situationId: string, iso: string) => ({ situationId, startedAt: new Date(iso) });

describe("AC-42 certificate rule", () => {
  const starter = ["s1", "s2", "s3"];

  it("is earned when every starter situation has a passing attempt, with the IST date that completed the set", () => {
    const r = certificateStatus(starter, [
      pass("s1", "2026-12-01T05:00:00Z"),
      pass("s2", "2026-12-02T05:00:00Z"),
      pass("s1", "2026-12-09T05:00:00Z"), // a later repeat does not move the date
      pass("s3", "2026-12-05T20:00:00Z"), // 6 Dec 01:30 IST completes the set
    ]);
    expect(r).toEqual({ earned: true, done: 3, total: 3, dateEarned: "2026-12-06" });
  });

  it("is not earned when one starter situation has no passing attempt", () => {
    const r = certificateStatus(starter, [pass("s1", "2026-12-01T05:00:00Z"), pass("s2", "2026-12-02T05:00:00Z")]);
    expect(r).toEqual({ earned: false, done: 2, total: 3, dateEarned: null });
  });

  it("ignores passing attempts in situations outside the starter set (owner-made situations)", () => {
    const r = certificateStatus(starter, [pass("s1", "2026-12-01T05:00:00Z"), pass("s2", "2026-12-02T05:00:00Z"), pass("owner-1", "2026-12-03T05:00:00Z")]);
    expect(r.earned).toBe(false);
    expect(r.done).toBe(2);
  });
});

describe("AC-42 certificate route (starter set from the database)", () => {
  let db: TestDb;
  let ownerCookie: string;
  let staffCookie: string;
  let staffId: string;
  let otherId: string;
  let businessId: string;
  let starter: string[];

  const get = (query: string, cookie?: string) => certificateRoute(new Request(`http://localhost/api/certificate${query}`, { headers: cookie ? { cookie } : {} }));
  async function pass1(situationId: string, startedAt: string, who = staffId) {
    const persona = await db.sql.query<{ id: string }>("select id from personas where business_id = $1 and situation_id = $2 limit 1", [businessId, situationId]);
    await db.sql.query(
      `insert into attempts (id, business_id, staff_id, situation_id, persona_id, lang, mode, started_at, ended_at, duration_sec,
         end_reason, push_to_talk_used, turns, result, score, passed, feedback, scoring_source, metered, minutes, created_at)
       values ($1, $2, $3, $4, $5, 'en', 'demo', $6, $6, 10, 'end_button', false, '[]', '{}', 90, true, '{}', 'keyword', false, 0, $6)`,
      [`att-${who}-${situationId}`, businessId, who, situationId, persona[0].id, new Date(startedAt)],
    );
  }

  beforeAll(async () => {
    vi.spyOn(process.stdout, "write").mockImplementation(() => true);
    db = await createTestDb({ now: AT });
    setClockForTests(AT);
    const a = await createOwnerBusiness(db.sql, { name: "Hotel A", phone: "9000000001", at: AT });
    businessId = a.business.id;
    ownerCookie = a.ownerCookie;
    const ids: string[] = [];
    for (const i of [1, 2]) {
      const out = await addStaff(businessId, a.owner.id, { name: `Meera ${i}`, phone: String(9000000010 + i), email: null, roleKey: "front_desk" }, new Date(AT.getTime() + i));
      if ("error" in out) throw new Error(out.error);
      ids.push(out.staff.id);
    }
    [staffId, otherId] = ids;
    await db.sql.query("insert into consents (user_id, notice_version, consented_at) values ($1, '1', $2)", [staffId, AT]);
    staffCookie = await createSession(db.sql, staffId, businessId, AT, false);
    starter = (await db.sql.query<{ id: string }>("select id from situations where business_id = $1 and source = 'seed' order by sort_order", [businessId])).map((s) => s.id);
    const { id: _i, personas: _p, source: _s, createdAt: _c, ...draft } = hotelPack[0];
    await createOwnerSituation(businessId, draft, AT); // owner-made: never part of the starter set
  });
  afterAll(async () => {
    await db.close();
    vi.restoreAllMocks();
  });

  it("is not earned while one starter situation is missing", async () => {
    for (const s of starter.slice(0, -1)) await pass1(s, "2026-12-01T05:00:00Z");
    const body = await (await get(`?staffId=${staffId}`, ownerCookie)).json();
    expect(body).toMatchObject({ earned: false, done: starter.length - 1, total: starter.length, dateEarned: null, staffName: "Meera 1", businessName: "Hotel A", type: "hotel" });
    expect(body.situations.map((s: { id: string }) => s.id)).toEqual(starter); // the owner-made situation is not listed
  });

  it("is earned once the last starter situation is passed; the owner and the staff member both read it", async () => {
    await pass1(starter[starter.length - 1], "2026-12-05T20:00:00Z");
    for (const cookie of [ownerCookie, staffCookie]) {
      const query = cookie === ownerCookie ? `?staffId=${staffId}` : "";
      const body = await (await get(query, cookie)).json();
      expect(body).toMatchObject({ earned: true, done: starter.length, total: starter.length, dateEarned: "2026-12-06" });
    }
  });

  it("answers 403 for another staff member, 400 without staffId for the owner, 404 for an unknown id", async () => {
    expect((await get(`?staffId=${otherId}`, staffCookie)).status).toBe(403);
    expect((await get("", ownerCookie)).status).toBe(400);
    expect((await get("?staffId=nobody", ownerCookie)).status).toBe(404);
    expect((await (await get(`?staffId=${otherId}`, ownerCookie)).json()).earned).toBe(false);
  });

  it("AC-44: the seeded staff member of the Hotel demo has a certificate", async () => {
    const res = await get("?biz=hotel-kesar&staffId=staff-pooja");
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.earned).toBe(true);
    expect(body.done).toBe(7);
    expect(body.total).toBe(7);
    expect(body.dateEarned).toBe("2026-12-09"); // yesterday in IST at the seed time
    expect(body.staffName).toBe("Pooja");
  });
});

describe("AC-43 and AC-66 certificate drawing and sharing", () => {
  const input: CertificateInput = {
    staffName: "Pooja",
    businessName: "Hotel Kesar",
    type: "hotel",
    customTypeName: null,
    dateEarned: "2026-12-09",
    situations: [
      { id: "a", title: { hi: "जल्दी चेक-इन", hinglish: "Early check-in", hinglishDeva: "", en: "Early check-in" } },
      { id: "b", title: { hi: "शोर की शिकायत", hinglish: "Noise complaint", hinglishDeva: "", en: "Noise complaint" } },
    ],
  };
  const file = new File(["png"], "abhyaas-certificate.png", { type: "image/png" });

  it("lists staff name, business, type, date and situations passed in the interface language", () => {
    const en = certificateLines(input, "en").map((l) => l.text);
    expect(en).toEqual([
      "Abhyaas",
      "Training certificate",
      "Pooja",
      "Hotel Kesar (Hotel)",
      "Date: 9 December 2026",
      "Situations passed:",
      "Early check-in",
      "Noise complaint",
    ]);
  });

  it("AC-66: an owner whose UI language is Hindi gets a Hindi certificate", () => {
    const hi = certificateLines(input, "hi").map((l) => l.text);
    expect(hi[0]).toBe("अभ्यास");
    expect(hi[1]).toBe(COPY["cert.heading"].hi);
    expect(hi[3]).toBe("Hotel Kesar (होटल)");
    expect(hi[4]).toContain("दिसंबर");
    expect(hi[5]).toBe("पास की गई स्थितियाँ:");
    expect(hi.slice(6)).toEqual(["जल्दी चेक-इन", "शोर की शिकायत"]);
    // The canvas receives the same Hindi text.
    const drawn: string[] = [];
    const ctx = {
      fillRect: () => {},
      strokeRect: () => {},
      fillText: (text: string) => drawn.push(text),
    } as unknown as CanvasRenderingContext2D;
    drawCertificate(ctx, input, "hi", 1000);
    expect(drawn).toEqual(hi);
  });

  it("uses the custom type name for a custom business", () => {
    const lines = certificateLines({ ...input, type: "custom", customTypeName: "Mobile repair" }, "en").map((l) => l.text);
    expect(lines[3]).toBe("Hotel Kesar (Mobile repair)");
  });

  it("calls the share sheet with the PNG when canShare({ files }) is true", async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    const canShare = vi.fn().mockReturnValue(true);
    const download = vi.fn();
    expect(shareMode({ canShare, share }, file)).toBe("share");
    expect(await shareOrDownload(file, { canShare, share }, download, "Training certificate")).toBe("shared");
    expect(canShare).toHaveBeenCalledWith({ files: [file] });
    expect(share).toHaveBeenCalledWith({ files: [file], title: "Training certificate" });
    expect(download).not.toHaveBeenCalled();
  });

  it("downloads the PNG when canShare({ files }) is false or missing", async () => {
    const share = vi.fn();
    const download = vi.fn();
    expect(shareMode({ canShare: () => false, share }, file)).toBe("download");
    expect(await shareOrDownload(file, { canShare: () => false, share }, download, "x")).toBe("downloaded");
    expect(await shareOrDownload(file, {}, download, "x")).toBe("downloaded");
    expect(await shareOrDownload(file, undefined, download, "x")).toBe("downloaded");
    expect(share).not.toHaveBeenCalled();
    expect(download).toHaveBeenCalledTimes(3);
    expect(download).toHaveBeenCalledWith(file);
  });

  it("does not download when the person closes the share sheet", async () => {
    const abort = Object.assign(new Error("closed"), { name: "AbortError" });
    const download = vi.fn();
    expect(await shareOrDownload(file, { canShare: () => true, share: () => Promise.reject(abort) }, download, "x")).toBe("cancelled");
    expect(download).not.toHaveBeenCalled();
  });
});
