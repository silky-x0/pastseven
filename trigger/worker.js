const META = "https://pastseven.pages.dev/data/meta.json";
const DISPATCH = "https://api.github.com/repos/silky-x0/pastseven/actions/workflows/run.yml/dispatches";

export default {
  // GitHub never fired this repo's own cron, so Cloudflare starts the Run.
  async scheduled(controller, env) {
    const meta = await fetch(META, { cache: "no-store" });
    if (!meta.ok) throw new Error(`meta.json answered ${meta.status}`);
    const { nextRun } = await meta.json();
    const due = typeof nextRun === "string" ? Date.parse(nextRun) : NaN;
    if (Number.isNaN(due)) throw new Error("meta.json has no valid nextRun");
    if (controller.scheduledTime < due) return;

    const res = await fetch(DISPATCH, {
      method: "POST",
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${env.GITHUB_TOKEN}`,
        "Content-Type": "application/json",
        "User-Agent": "pastseven-trigger",
        "X-GitHub-Api-Version": "2026-03-10",
      },
      body: JSON.stringify({ ref: "main" }),
    });
    if (!res.ok) throw new Error(`GitHub answered ${res.status}: ${(await res.text()).slice(0, 200)}`);
  },
};
