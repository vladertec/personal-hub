type Job = (online: boolean) => void;

const jobs = new Set<Job>();
const EVERY = 30_000;
let timer: ReturnType<typeof setInterval> | undefined;

function ring(online: boolean) {
  if (document.hidden) return;
  for (const job of [...jobs]) job(online);
}
const onTime = () => ring(false);
const onOnline = () => ring(true);

/**
 * One clock for everything on the page that may need new data: every half a minute while somebody
 * looks, at once when the page comes back into view or the connection returns, never in the background.
 */
export function onWake(job: Job): () => void {
  if (jobs.size === 0) {
    timer = setInterval(onTime, EVERY);
    document.addEventListener("visibilitychange", onTime);
    window.addEventListener("online", onOnline);
  }
  jobs.add(job);
  return () => {
    jobs.delete(job);
    if (jobs.size > 0) return;
    clearInterval(timer);
    document.removeEventListener("visibilitychange", onTime);
    window.removeEventListener("online", onOnline);
  };
}
