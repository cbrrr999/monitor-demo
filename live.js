const realFetch = window.fetch.bind(window);
function banner(online) {
  let b = document.getElementById('host-status');
  if (!b) {
    b = document.createElement('div');
    b.id = 'host-status';
    (document.body || document.documentElement).prepend(b);
  }
  b.textContent = online ? '主控端在線（即時資料）' : '主控端離線（以下為舊資料）';
  b.style.cssText = 'padding:10px;text-align:center;color:white;background:' + (online ? 'green' : 'gray');
}
window.fetch = async (url, opt) => {
  if (!String(url).includes('data.json')) return realFetch(url, opt);
  try {
    const r = await realFetch('https://vm067.tail38a0b3.ts.net/api/monitor',
      { cache: 'no-store', signal: AbortSignal.timeout(5000) });
    if (!r.ok) throw new Error();
    banner(true);
    return r;
  } catch {
    banner(false);
    const d = await (await realFetch('data.json', opt)).json();
    d.devices.forEach(x => Object.assign(x, { status: 'UNREACHABLE', load100: null, mem: null, disk: null }));
    return new Response(JSON.stringify(d), { headers: { 'Content-Type': 'application/json' } });
  }
};
