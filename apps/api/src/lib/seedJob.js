// apps/api/src/lib/seedJob.js
// Admin → Test data runs the seed in the background (uploading the photos takes a while) and the page asks how it's
// going. One job at a time; kept in memory, which is fine with one API instance (instance_count 1).

export function createJobRunner(now = () => new Date()) {
  let job = null;

  return {
    /** The current or last job: { action, state: running|done|failed, step, done, total, result, error, startedAt, finishedAt }. */
    status: () => job,
    running: () => job?.state === "running",
    /** Starts run(progress) unless a job is running. Returns false when one is. */
    start(action, run) {
      if (job?.state === "running") return false;
      const current = { action, state: "running", step: null, done: 0, total: 0, result: null, error: null, startedAt: now(), finishedAt: null };
      job = current;
      const progress = (step, done, total) => Object.assign(current, { step, done, total });
      Promise.resolve()
        .then(() => run(progress))
        .then((result) => Object.assign(current, { state: "done", result, finishedAt: now() }))
        .catch((err) => Object.assign(current, { state: "failed", error: String(err?.message ?? err), finishedAt: now() }));
      return true;
    },
  };
}

export const seedJobs = createJobRunner();
