import { refreshDueAlerts } from './alertService';

const foregroundCheckMs = 60 * 1000;

export async function runAlertRefreshTask() {
  await refreshDueAlerts();
}

export function startForegroundAlertRefresh() {
  refreshDueAlerts().catch(() => undefined);

  const interval = setInterval(() => {
    refreshDueAlerts().catch(() => undefined);
  }, foregroundCheckMs);

  return () => clearInterval(interval);
}
