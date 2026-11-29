// Load the instance's database-backed dashboard before executing its classic scripts.
(async () => {
  try {
    const read = async operation => {
      try { return await operation; }
      catch (error) {
        if (error.status === 401) {
          if (!sessionStorage.getItem('cc-staff-challenge')) { sessionStorage.setItem('cc-staff-challenge', '1'); location.assign('/auth/staff'); }
        }
        throw error;
      }
    };
    [window.BAVARIA, window.DASHBOARD_STATE] = await Promise.all([
      read(window.OperatorClient.getDashboardData()), read(window.OperatorClient.getDashboardState())
    ]);
    sessionStorage.removeItem('cc-staff-challenge');
    prepareDashboardState(window.DASHBOARD_STATE, window.BAVARIA.mode?.demo === true);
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
    document.getElementById('app').removeAttribute('inert');
  } catch (error) {
    console.error('Dashboard initialization failed', error);
    document.getElementById('fallback').hidden = false;
    const message = document.querySelector('#fallback p');
    message.textContent = error.status === 401 ? 'Staff authentication required. ' : 'Dashboard data could not be loaded. Check the backend and reload.';
    if (error.status === 401) { const link = document.createElement('a'); link.href = '/auth/staff'; link.textContent = 'Sign in'; message.append(link); }
  }
})();
