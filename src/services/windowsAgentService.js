/**
 * Service to communicate with the local Python Windows Tools Backend Agent
 * Default port: 23157 (falls back through ports 23157..23170 if needed)
 */

const START_PORT = 23157;
const MAX_PORT_ATTEMPTS = 15;

// Cache the working port once discovered
let cachedPort = null;

export async function findActiveAgentPort() {
  if (cachedPort) {
    try {
      const res = await fetch(`http://127.0.0.1:${cachedPort}/api/health`, {
        signal: AbortSignal.timeout(1000)
      });
      if (res.ok) {
        const d = await res.json();
        if (d.service && d.service.includes('Windows Tools')) {
          return cachedPort;
        }
      }
    } catch {}
    cachedPort = null;
  }

  // 1. Strictly prioritize 23157 (standard win-agent port where Google OAuth is registered)
  try {
    const res = await fetch(`http://127.0.0.1:23157/api/health`, {
      signal: AbortSignal.timeout(1200)
    });
    if (res.ok) {
      const d = await res.json();
      if (d.service && d.service.includes('Windows Tools')) {
        cachedPort = 23157;
        return 23157;
      }
    }
  } catch {}

  // 2. Scan fallback ports but verify service name (skip 23159 site-ip-service)
  for (let offset = 0; offset < MAX_PORT_ATTEMPTS; offset++) {
    const port = START_PORT + offset;
    if (port === 23159) continue; // Never assign site-ip-service as win-agent!
    try {
      const res = await fetch(`http://127.0.0.1:${port}/api/health`, {
        signal: AbortSignal.timeout(600)
      });
      if (res.ok) {
        const d = await res.json();
        if (d.service && d.service.includes('Windows Tools')) {
          cachedPort = port;
          return port;
        }
      }
    } catch {}
  }

  return 23157;
}

export async function fetchSystemDrives() {
  const port = await findActiveAgentPort();
  if (!port) {
    throw new Error('سرویس پایتون ویندوز (port 23157) در دسترس نیست یا در حال راه‌اندازی است.');
  }

  const res = await fetch(`http://127.0.0.1:${port}/api/drives`, {
    signal: AbortSignal.timeout(3000)
  });

  if (!res.ok) {
    throw new Error(`خطا در دریافت وضعیت درایوها (HTTP ${res.status})`);
  }

  const data = await res.json();
  return {
    port,
    ...data
  };
}

export async function analyzeDriveFolder(pathStr) {
  const port = await findActiveAgentPort();
  if (!port) {
    throw new Error('سرویس پایتون ویندوز در دسترس نیست.');
  }

  const target = encodeURIComponent(pathStr || 'C:\\');
  const res = await fetch(`http://127.0.0.1:${port}/api/drives/analyze?path=${target}`, {
    signal: AbortSignal.timeout(35000)
  });

  if (!res.ok) {
    throw new Error(`خطا در تحلیل دیسک: HTTP ${res.status}`);
  }

  return await res.json();
}

export async function fetchSystemInfo() {
  const port = await findActiveAgentPort();
  if (!port) return null;
  try {
    const res = await fetch(`http://127.0.0.1:${port}/api/system`, {
      signal: AbortSignal.timeout(3000)
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

/**
 * Fetch all Windows Services (cached in Python agent for fast response)
 */
export async function fetchServicesList(forceRefresh = false) {
  const port = await findActiveAgentPort();
  if (!port) throw new Error('سرویس پایتون در دسترس نیست.');

  const url = `http://127.0.0.1:${port}/api/services${forceRefresh ? '?refresh=true' : ''}`;
  const res = await fetch(url, { signal: AbortSignal.timeout(10000) });
  if (!res.ok) throw new Error(`خطا در دریافت لیست سرویس‌ها (HTTP ${res.status})`);
  return await res.json();
}

/**
 * Fetch real-time status of specific pinned services
 */
export async function fetchServicesDetails(names) {
  if (!names || names.length === 0) return [];
  const port = await findActiveAgentPort();
  if (!port) return [];

  try {
    const res = await fetch(`http://127.0.0.1:${port}/api/services/details`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ names }),
      signal: AbortSignal.timeout(4000)
    });
    if (!res.ok) return [];
    const data = await res.json();
    return data.services || [];
  } catch {
    return [];
  }
}

/**
 * Start / Stop / Restart a Windows Service
 */
export async function controlService(serviceName, action) {
  const port = await findActiveAgentPort();
  if (!port) throw new Error('سرویس پایتون در دسترس نیست.');

  const res = await fetch(`http://127.0.0.1:${port}/api/services/action`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ service: serviceName, action }),
    signal: AbortSignal.timeout(12000)
  });

  if (!res.ok) throw new Error(`خطا در اجرای عملیات سرویس (HTTP ${res.status})`);
  return await res.json();
}

/**
 * Fetch all Windows Scheduled Tasks
 */
export async function fetchTasksList(forceRefresh = false) {
  const port = await findActiveAgentPort();
  if (!port) throw new Error('سرویس پایتون در دسترس نیست.');

  const url = `http://127.0.0.1:${port}/api/tasks${forceRefresh ? '?refresh=true' : ''}`;
  const res = await fetch(url, { signal: AbortSignal.timeout(10000) });
  if (!res.ok) throw new Error(`خطا در دریافت لیست تسک‌ها (HTTP ${res.status})`);
  return await res.json();
}

/**
 * Fetch detailed info for pinned scheduled tasks
 */
export async function fetchTasksDetails(names) {
  if (!names || names.length === 0) return [];
  const port = await findActiveAgentPort();
  if (!port) return [];

  try {
    const res = await fetch(`http://127.0.0.1:${port}/api/tasks/details`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ names }),
      signal: AbortSignal.timeout(5000)
    });
    if (!res.ok) return [];
    const data = await res.json();
    return data.tasks || [];
  } catch {
    return [];
  }
}

/**
 * Run / End / Enable / Disable a Scheduled Task
 */
export async function controlTask(taskName, action) {
  const port = await findActiveAgentPort();
  if (!port) throw new Error('سرویس پایتون در دسترس نیست.');

  const res = await fetch(`http://127.0.0.1:${port}/api/tasks/action`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ task: taskName, action }),
    signal: AbortSignal.timeout(8000)
  });

  if (!res.ok) throw new Error(`خطا در اجرای عملیات تسک (HTTP ${res.status})`);
  return await res.json();
}

/**
 * Fetch all active listening TCP ports with process & service names
 */
export async function fetchListeningPorts(forceRefresh = false) {
  const port = await findActiveAgentPort();
  if (!port) return { ports: [] };

  const url = `http://127.0.0.1:${port}/api/ports${forceRefresh ? '?refresh=1' : ''}`;
  const res = await fetch(url, { signal: AbortSignal.timeout(6000) });
  if (!res.ok) throw new Error(`خطا در دریافت لیست پورت‌ها (HTTP ${res.status})`);
  return await res.json();
}

/**
 * Fetch all Windows Firewall rules (inbound, outbound, open ports)
 */
export async function fetchFirewallRules(forceRefresh = false) {
  const port = await findActiveAgentPort();
  if (!port) return { rules: [] };

  const url = `http://127.0.0.1:${port}/api/firewall${forceRefresh ? '?refresh=1' : ''}`;
  const res = await fetch(url, { signal: AbortSignal.timeout(10000) });
  if (!res.ok) throw new Error(`خطا در دریافت رول‌های فایروال (HTTP ${res.status})`);
  return await res.json();
}

/**
 * Fetch detailed info for specific pinned firewall rules
 */
export async function fetchFirewallRulesDetails(names) {
  if (!names || names.length === 0) return [];
  const port = await findActiveAgentPort();
  if (!port) return [];

  try {
    const res = await fetch(`http://127.0.0.1:${port}/api/firewall/details`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ names }),
      signal: AbortSignal.timeout(5000)
    });
    if (!res.ok) return [];
    const data = await res.json();
    return data.rules || [];
  } catch {
    return [];
  }
}

/**
 * Toggle (enable/disable) a Windows Firewall rule
 */
export async function toggleFirewallRule(ruleName, action) {
  const port = await findActiveAgentPort();
  if (!port) throw new Error('سرویس پایتون در دسترس نیست.');

  const res = await fetch(`http://127.0.0.1:${port}/api/firewall/action`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ rule: ruleName, action }), // 'enable' or 'disable'
    signal: AbortSignal.timeout(8000)
  });

  if (!res.ok) throw new Error(`خطا در تغییر وضعیت رول فایروال (HTTP ${res.status})`);
  return await res.json();
}

/**
 * Fetch all autofill items from central backend
 */
export async function fetchAutofillItems() {
  const port = await findActiveAgentPort();
  if (!port) return null;

  try {
    const res = await fetch(`http://127.0.0.1:${port}/api/autofill`, {
      signal: AbortSignal.timeout(3000)
    });
    if (!res.ok) return null;
    const data = await res.json();
    return data.items || [];
  } catch {
    return null;
  }
}

/**
 * Save all autofill items to central backend
 */
export async function saveAutofillItems(items) {
  const port = await findActiveAgentPort();
  if (!port) return false;

  try {
    const res = await fetch(`http://127.0.0.1:${port}/api/autofill`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items }),
      signal: AbortSignal.timeout(4000)
    });
    return res.ok;
  } catch {
    return false;
  }
}

// ==================== GOOGLE CLOUD SYNC SERVICES ====================

export async function getGoogleAuthUrl() {
  const port = await findActiveAgentPort();
  if (!port) throw new Error('سرویس پس‌زمینه پایتون در دسترس نیست.');
  const res = await fetch(`http://127.0.0.1:${port}/api/auth/google/url`, {
    signal: AbortSignal.timeout(3000)
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'خطا در دریافت آدرس ورود گوگل');
  }
  return await res.json();
}

export async function fetchGoogleSyncStatus() {
  const port = await findActiveAgentPort();
  if (!port) return { connected: false };
  try {
    const res = await fetch(`http://127.0.0.1:${port}/api/auth/google/status`, {
      signal: AbortSignal.timeout(3000)
    });
    if (!res.ok) return { connected: false };
    return await res.json();
  } catch {
    return { connected: false };
  }
}

export async function logoutGoogleAccount() {
  const port = await findActiveAgentPort();
  if (!port) return false;
  try {
    const res = await fetch(`http://127.0.0.1:${port}/api/auth/google/logout`, {
      method: 'POST',
      signal: AbortSignal.timeout(3000)
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function uploadBackupToGoogleDrive(backupPackage) {
  const port = await findActiveAgentPort();
  if (!port) throw new Error('سرویس پس‌زمینه پایتون در دسترس نیست.');
  const res = await fetch(`http://127.0.0.1:${port}/api/sync/google-drive/upload`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ backup: backupPackage }),
    signal: AbortSignal.timeout(60000)
  });
  const data = await res.json();
  if (!res.ok || !data.ok) {
    throw new Error(data.error || 'خطا در آپلود به گوگل درایو');
  }
  return data;
}

export async function downloadBackupFromGoogleDrive() {
  const port = await findActiveAgentPort();
  if (!port) throw new Error('سرویس پس‌زمینه پایتون در دسترس نیست.');
  const res = await fetch(`http://127.0.0.1:${port}/api/sync/google-drive/download`, {
    signal: AbortSignal.timeout(60000)
  });
  const data = await res.json();
  if (!res.ok || !data.ok) {
    throw new Error(data.error || 'خطا در دانلود پشتیبان از گوگل درایو');
  }
  return data;
}

// ==================== BATCH SCRIPTS RUNNER ====================
export async function fetchBatchScripts() {
  const port = await findActiveAgentPort();
  if (!port) throw new Error('سرویس پس‌زمینه پایتون در دسترس نیست.');
  const res = await fetch(`http://127.0.0.1:${port}/api/batch-scripts`, {
    signal: AbortSignal.timeout(4000)
  });
  if (!res.ok) {
    throw new Error(`خطا در دریافت لیست اسکریپت‌ها (HTTP ${res.status})`);
  }
  return await res.json();
}

export async function saveBatchScript({ id, title, path }) {
  const port = await findActiveAgentPort();
  if (!port) throw new Error('سرویس پس‌زمینه پایتون در دسترس نیست.');
  const res = await fetch(`http://127.0.0.1:${port}/api/batch-scripts/save`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id, title, path }),
    signal: AbortSignal.timeout(5000)
  });
  const data = await res.json();
  if (!res.ok || !data.ok) {
    throw new Error(data.error || 'خطا در ذخیره اسکریپت');
  }
  return data;
}

export async function deleteBatchScript(id) {
  const port = await findActiveAgentPort();
  if (!port) throw new Error('سرویس پس‌زمینه پایتون در دسترس نیست.');
  const res = await fetch(`http://127.0.0.1:${port}/api/batch-scripts/delete`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id }),
    signal: AbortSignal.timeout(5000)
  });
  const data = await res.json();
  if (!res.ok || !data.ok) {
    throw new Error(data.error || 'خطا در حذف اسکریپت');
  }
  return data;
}

export async function runBatchScript({ id, path }) {
  const port = await findActiveAgentPort();
  if (!port) throw new Error('سرویس پس‌زمینه پایتون در دسترس نیست.');
  const res = await fetch(`http://127.0.0.1:${port}/api/batch-scripts/run`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id, path }),
    signal: AbortSignal.timeout(70000) // 70s timeout for batch execution
  });
  const data = await res.json();
  return data;
}




