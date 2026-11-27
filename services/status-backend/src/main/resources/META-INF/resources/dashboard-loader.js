// Load the database-backed demo before executing the dashboard's classic scripts.
(async () => {
  try {
    const read = async path => {
      const response = await fetch(path, { headers: { Accept: 'application/json' }, cache: 'no-store' });
      if (!response.ok) throw new Error(`${path}: HTTP ${response.status}`);
      return response.json();
    };
    [window.BAVARIA, window.DASHBOARD_STATE] = await Promise.all([
      read('/api/dashboard/data'), read('/api/dashboard/state')
    ]);
    if (window.DASHBOARD_STATE.theme) document.documentElement.dataset.theme = window.DASHBOARD_STATE.theme;
    for (const src of ['/app.js', '/crisis.js', '/stats.js', '/api.js', '/compose.js', '/activity.js', '/v2/v2.js']) {
      await new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = src;
        script.onload = resolve;
        script.onerror = () => reject(new Error(`Could not load ${src}`));
        document.body.appendChild(script);
      });
    }
  } catch (error) {
    console.error('Dashboard initialization failed', error);
    document.getElementById('fallback').hidden = false;
    document.querySelector('#fallback p').textContent = 'Dashboard data could not be loaded. Check the backend and reload.';
  }
})();
