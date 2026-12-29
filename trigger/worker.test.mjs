import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import worker from "./worker.js";

const META = "https://pastseven.pages.dev/data/meta.json";
const TOKEN = "fake-token";
const NEXT_RUN = "2026-12-30T00:00:00Z";
const realFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = realFetch;
});

async function trigger({ at = "2026-12-30T00:01:00Z", meta, github }) {
  const dispatches = [];
  globalThis.fetch = async (url, init) => {
    if (url === META) return meta;
    dispatches.push({ url, ...init });
    return github ?? new Response(null, { status: 204 });
  };
  const error = await worker
    .scheduled({ scheduledTime: Date.parse(at) }, { GITHUB_TOKEN: TOKEN })
    .then(() => null, (e) => e);
  return { dispatches, error };
}

test("does nothing before nextRun", async () => {
  const { dispatches, error } = await trigger({
    at: "2026-12-29T23:01:00Z",
    meta: Response.json({ nextRun: NEXT_RUN }),
  });
  assert.equal(error, null);
  assert.equal(dispatches.length, 0);
});

for (const [at, status] of [[NEXT_RUN, 200], ["2026-12-30T00:01:00Z", 204]]) {
  test(`dispatches once at ${at} and accepts ${status}`, async () => {
    const { dispatches, error } = await trigger({
      at,
      meta: Response.json({ nextRun: NEXT_RUN }),
      github: new Response(null, { status }),
    });
    assert.equal(error, null);
    assert.deepEqual(dispatches, [{
      url: "https://api.github.com/repos/silky-x0/pastseven/actions/workflows/run.yml/dispatches",
      method: "POST",
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${TOKEN}`,
        "Content-Type": "application/json",
        "User-Agent": "pastseven-trigger",
        "X-GitHub-Api-Version": "2026-03-10",
      },
      body: '{"ref":"main"}',
    }]);
  });
}

for (const [name, meta] of [
  ["an HTTP error", Response.json({ nextRun: NEXT_RUN }, { status: 503 })],
  ["a missing nextRun", Response.json({})],
  ["a null nextRun", Response.json({ nextRun: null })],
  ["an invalid nextRun", Response.json({ nextRun: "soon" })],
]) {
  test(`throws without a dispatch on ${name}`, async () => {
    const { dispatches, error } = await trigger({ meta });
    assert.match(error.message, /meta\.json/);
    assert.equal(dispatches.length, 0);
  });
}

test("throws on a GitHub error without leaking the token", async () => {
  const { dispatches, error } = await trigger({
    meta: Response.json({ nextRun: NEXT_RUN }),
    github: new Response(`Bad credentials${"x".repeat(1000)}`, { status: 401 }),
  });
  assert.equal(dispatches.length, 1);
  assert.match(error.message, /401: Bad credentials/);
  assert.ok(error.message.length < 300);
  assert.ok(!error.message.includes(TOKEN));
});
