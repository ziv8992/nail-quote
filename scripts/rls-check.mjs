// RLS check: user B must not see or change user A's rows. Run from the project folder.
import { createRequire } from "node:module";
const require = createRequire(process.cwd() + "/package.json");
const { createClient } = require("@supabase/supabase-js");

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const opts = { auth: { persistSession: false } };
const results = [];
const check = (name, pass, detail) => results.push({ name, pass, detail });

// Signed-out visitor
const anon = createClient(url, key, opts);
const anonDefaults = await anon.from("default_times").select("key");
check("anon cannot read default_times", !!anonDefaults.error || anonDefaults.data.length === 0, anonDefaults.error?.code ?? anonDefaults.data.length);
const anonPrices = await anon.from("price_list").select("id");
check("anon cannot read price_list", !!anonPrices.error || anonPrices.data.length === 0, anonPrices.error?.code ?? anonPrices.data.length);

// User A: find own ids
const a = createClient(url, key, opts);
const signA = await a.auth.signInWithPassword({ email: process.env.TEST_A_EMAIL, password: process.env.TEST_A_PASSWORD });
if (signA.error) throw signA.error;
const aId = signA.data.user.id;
const aRows = await a.from("price_list").select("id, price").order("id");
const aRowId = aRows.data[0].id;
const aPriceBefore = aRows.data[0].price;

// User B: sign up (trigger creates profile + price list)
const b = createClient(url, key, opts);
let signB = await b.auth.signUp({ email: process.env.TEST_B_EMAIL, password: process.env.TEST_B_PASSWORD, options: { data: { full_name: "משתמשת בדיקה ב" } } });
if (signB.error?.code === "user_already_exists") signB = await b.auth.signInWithPassword({ email: process.env.TEST_B_EMAIL, password: process.env.TEST_B_PASSWORD });
if (signB.error) throw signB.error;
const bId = signB.data.user.id;

const bPrices = await b.from("price_list").select("id, user_id");
check("B sees only own 27 price rows", bPrices.data.length === 27 && bPrices.data.every((r) => r.user_id === bId), bPrices.data.length);
const bProfiles = await b.from("profiles").select("id");
check("B sees only own profile", bProfiles.data.length === 1 && bProfiles.data[0].id === bId, bProfiles.data.length);
const bSeesA = await b.from("price_list").select("id").eq("id", aRowId);
check("B cannot read A's row by id", bSeesA.data.length === 0, bSeesA.data.length);

const bUpdate = await b.from("price_list").update({ price: 1 }).eq("id", aRowId).select();
check("B cannot update A's row", (bUpdate.data ?? []).length === 0, bUpdate.error?.code ?? (bUpdate.data ?? []).length);
const bProfileUpdate = await b.from("profiles").update({ full_name: "x" }).eq("id", aId).select();
check("B cannot update A's profile", (bProfileUpdate.data ?? []).length === 0, bProfileUpdate.error?.code ?? (bProfileUpdate.data ?? []).length);
const bInsert = await b.from("price_list").insert({ user_id: aId, item_key: "x_rls_test", name_he: "x", unit: "per_set" }).select();
check("B cannot insert into A's price list", !!bInsert.error, bInsert.error?.code);
const bDelete = await b.from("price_list").delete().eq("id", aRowId).select();
check("B cannot delete A's row", (bDelete.data ?? []).length === 0, bDelete.error?.code ?? (bDelete.data ?? []).length);
const bQuote = await b.from("quotes").insert({ user_id: aId, estimated_minutes: 1 }).select();
check("B cannot create a quote for A", !!bQuote.error, bQuote.error?.code);
const bDefaults = await b.from("default_times").select("key");
check("B can read default_times (27)", bDefaults.data?.length === 27, bDefaults.data?.length);
const bDefaultsUpdate = await b.from("default_times").update({ min_minutes: 1 }).eq("key", "gel_polish").select();
check("B cannot change default_times", !!bDefaultsUpdate.error || bDefaultsUpdate.data.length === 0, bDefaultsUpdate.error?.code ?? bDefaultsUpdate.data.length);

// Quotes: A's quote is invisible and unchangeable for B
const aQuote = await a.from("quotes").insert({ image_path: `${aId}/rls-test.jpg`, ai_detected: { test: true } }).select("id").single();
check("A can create own quote", !aQuote.error, aQuote.error?.code ?? "ok");
const bReadsQuote = await b.from("quotes").select("id").eq("id", aQuote.data?.id ?? -1);
check("B cannot read A's quote", (bReadsQuote.data ?? []).length === 0, (bReadsQuote.data ?? []).length);
const bUpdatesQuote = await b.from("quotes").update({ corrected: { hacked: true } }).eq("id", aQuote.data?.id ?? -1).select();
check("B cannot update A's quote", (bUpdatesQuote.data ?? []).length === 0, (bUpdatesQuote.data ?? []).length);
const bActual = await b.from("quotes").update({ actual_minutes: 5 }).eq("id", aQuote.data?.id ?? -1).select();
check("B cannot set actual time on A's quote", (bActual.data ?? []).length === 0, (bActual.data ?? []).length);
await b.from("quotes").delete().eq("id", aQuote.data?.id ?? -1);
const quoteStill = await a.from("quotes").select("id").eq("id", aQuote.data?.id ?? -1);
check("B cannot delete A's quote", (quoteStill.data ?? []).length === 1, (quoteStill.data ?? []).length);
const aDeletes = await a.from("quotes").delete().eq("id", aQuote.data?.id ?? -1).select("id");
check("A can delete own quote", (aDeletes.data ?? []).length === 1, (aDeletes.data ?? []).length);

// Storage: private bucket, own folder only
const bytes = new Uint8Array([0xff, 0xd8, 0xff, 0xd9]);
const aPath = `${aId}/rls-test.jpg`;
const aUpload = await a.storage.from("inspiration").upload(aPath, bytes, { contentType: "image/jpeg", upsert: true });
check("A can upload to own folder", !aUpload.error, aUpload.error?.message ?? "ok");
const aIntoB = await a.storage.from("inspiration").upload(`${bId}/rls-test.jpg`, bytes, { contentType: "image/jpeg" });
check("A cannot upload into B's folder", !!aIntoB.error, aIntoB.error?.message);
const badType = await a.storage.from("inspiration").upload(`${aId}/rls-test.txt`, new TextEncoder().encode("x"), { contentType: "text/plain" });
check("text file rejected by bucket", !!badType.error, badType.error?.message);
const bDownload = await b.storage.from("inspiration").download(aPath);
check("B cannot download A's photo", !!bDownload.error, bDownload.error?.message ?? "downloaded!");
const bList = await b.storage.from("inspiration").list(aId);
check("B cannot list A's folder", (bList.data ?? []).length === 0, (bList.data ?? []).length);
await b.storage.from("inspiration").remove([aPath]);
const stillThere = await a.storage.from("inspiration").download(aPath);
check("B cannot delete A's photo", !stillThere.error, stillThere.error?.message ?? "ok");
const anonDownload = await anon.storage.from("inspiration").download(aPath);
check("anon cannot download photos", !!anonDownload.error, anonDownload.error?.message ?? "downloaded!");
const bSign = await b.storage.from("inspiration").createSignedUrl(aPath, 60);
check("B cannot get a signed link to A's photo", !bSign.data?.signedUrl, bSign.error?.message ?? "signed!");
const anonSign = await anon.storage.from("inspiration").createSignedUrl(aPath, 60);
check("anon cannot get a signed link", !anonSign.data?.signedUrl, anonSign.error?.message ?? "signed!");
const aSign = await a.storage.from("inspiration").createSignedUrl(aPath, 60);
check("A can get a signed link to own photo", !!aSign.data?.signedUrl, aSign.error?.message ?? "ok");
const aDownload = await a.storage.from("inspiration").download(aPath);
check("A can download own photo", !aDownload.error, aDownload.error?.message ?? "ok");
await a.storage.from("inspiration").remove([aPath]);

const aAfter = await a.from("price_list").select("id, price").eq("id", aRowId).single();
check("A's row unchanged", aAfter.data && aAfter.data.price === aPriceBefore, `${aPriceBefore} -> ${aAfter.data?.price}`);

for (const r of results) console.log(`${r.pass ? "PASS" : "FAIL"}  ${r.name}  (${r.detail})`);
process.exit(results.every((r) => r.pass) ? 0 : 1);
