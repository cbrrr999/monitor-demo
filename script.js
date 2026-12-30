// 共用選單、後端資料及跨頁面自動更新
if (window.lucide) lucide.createIcons();

// 1. 統一使用原始主機名稱
const HOST_MAP = {
  node067: "node067",
  yin: "yin",
  yuuu: "yuuu",
  node651: "node651",
  han: "han"
};

const PC_NAMES = Object.keys(HOST_MAP);

// 2. 更新週期與共用快取設定
const REFRESH_MS = 300000; // 五分鐘
const CACHE_KEY = "multi-pc-monitor-real-v3";

let monitoringSnapshot = null;
let lastFetchTime = null;
let nextUpdate = Date.now();
let isFetching = false;
let refreshTimer = null;

// 3. 修改網頁文字
function setText(id, value) {
  const el = document.getElementById(id);
  if (el) el.textContent = value;
}

// 4. 時間格式（保留秒數）
function formatTime(value) {
  return new Date(value).toLocaleString("zh-TW", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false
  });
}

// 5. 顯示下次更新倒數
function updateCountdown() {
  const seconds = Math.max(
    0,
    Math.ceil((nextUpdate - Date.now()) / 1000)
  );

  const min = String(
    Math.floor(seconds / 60)
  ).padStart(2, "0");

  const sec = String(
    seconds % 60
  ).padStart(2, "0");

  setText(
    "datetime",
    isFetching
      ? "正在擷取資料..."
      : `下次更新：${min}:${sec}`
  );
}

setInterval(updateCountdown, 1000);

// 6. 側邊選單功能
function updateNav() {
  if (!document.getElementById("overview")) return;

  document.querySelectorAll(".nav-item").forEach((a) =>
    a.classList.toggle(
      "active",
      a.hash === (location.hash || "#overview")
    )
  );
}

updateNav();
window.addEventListener("hashchange", updateNav);

// 7. 統一設備卡片名稱
document.querySelectorAll(".device-card").forEach((card) => {
  const title = card.querySelector("h3");

  if (title && HOST_MAP[card.dataset.pc]) {
    title.textContent = HOST_MAP[card.dataset.pc];
  }
});

// 8. 從後端 API 取得資料
async function getMonitoringData() {
  const response = await fetch("data.json", {
    cache: "no-store"
  });

  if (!response.ok) {
    throw new Error("後端連線失敗");
  }

  const raw = await response.json();

  return {
    timestamp: raw.timestamp,
    computers: raw.devices.map((d) => ({
      name: d.host,
      device: d.device,
      online: ["OK", "WARNING"].includes(d.status),
      status: d.status,
      disk: d.disk,
      memory: d.mem,
      load100: d.load100
    }))
  };
}

// 9. 更新網頁顯示內容
function renderMonitoring(data) {
  monitoringSnapshot = data;

  const devices = PC_NAMES.map((name) =>
    data.computers.find((c) => c.name === name)
  );

  // 更新設備統計
  setText("total-count", PC_NAMES.length);

  setText(
    "online-count",
    devices.filter((c) => c && c.online).length
  );

  setText(
    "offline-count",
    devices.filter((c) => c && !c.online).length
  );

  // 更新設備卡片
  document.querySelectorAll(".device-card").forEach((card) => {
    const c = data.computers.find(
      (c) => c.name === card.dataset.pc
    );

    const status = !c
      ? "unknown"
      : c.online
        ? "online"
        : "offline";

    card.classList.remove(
      "online",
      "offline",
      "unknown"
    );

    card.classList.add(status);

    const p = card.querySelector("p");

    if (p) {
      p.textContent =
        "● " + {
          online: "Online",
          offline: "Offline",
          unknown: "等待資料"
        }[status];
    }
  });

  // 修正最後擷取時間無法更新的問題
  let info = document.getElementById("monitor-update-info");

  if (!info) {
    const old = document.getElementById("last-data-update");

    if (old) {
      info = old.parentElement;
      info.id = "monitor-update-info";
    }
  }

  if (info) {
    info.textContent =
      " ｜ 最後擷取時間：" + formatTime(lastFetchTime);
  }

  // 通知儀表板同步更新
  document.dispatchEvent(
    new CustomEvent("monitoringUpdated", {
      detail: data
    })
  );
}

// 10. 儲存共用資料
function saveCache() {
  try {
    localStorage.setItem(
      CACHE_KEY,
      JSON.stringify({
        data: monitoringSnapshot,
        lastFetchTime: lastFetchTime.getTime(),
        nextUpdate: nextUpdate
      })
    );
  } catch (error) {
    console.warn("無法儲存共用資料", error);
  }
}

// 11. 讀取共用資料
function readCache() {
  try {
    return JSON.parse(
      localStorage.getItem(CACHE_KEY)
    );
  } catch {
    return null;
  }
}

// 12. 安排下一次更新
function scheduleRefresh() {
  clearTimeout(refreshTimer);

  refreshTimer = setTimeout(
    refreshMonitoring,
    Math.max(0, nextUpdate - Date.now())
  );

  updateCountdown();
}

// 13. 使用其他頁面已擷取的資料
function restoreCache() {
  const cached = readCache();

  if (
    !cached ||
    !cached.data ||
    !cached.lastFetchTime ||
    cached.nextUpdate <= Date.now()
  ) {
    return false;
  }

  const result = validateMonitoringData(cached.data);

  if (!result.valid) return false;

  lastFetchTime = new Date(cached.lastFetchTime);
  nextUpdate = cached.nextUpdate;

  renderMonitoring(cached.data);

  setText("system-status", "● 共用後端資料");

  scheduleRefresh();

  return true;
}

// 14. 正式向後端擷取資料
async function refreshMonitoring() {
  if (isFetching) return;

  // 如果其他頁面已更新，就共用該筆資料
  if (restoreCache()) return;

  isFetching = true;
  updateCountdown();

  try {
    const data = await getMonitoringData();

    const result = validateMonitoringData(data);

    if (!result.valid) {
      throw new Error(result.message);
    }

    // 只有成功擷取才更新時間
    lastFetchTime = new Date();
    nextUpdate = Date.now() + REFRESH_MS;

    renderMonitoring(data);
    saveCache();

    setText("system-status", "● 後端已連接");

  } catch (error) {
    setText("system-status", "● 資料更新失敗");

    console.error(error);

    nextUpdate = Date.now() + REFRESH_MS;

  } finally {
    isFetching = false;
    scheduleRefresh();
  }
}

// 15. 同步不同瀏覽器分頁的資料
window.addEventListener("storage", (event) => {
  if (event.key === CACHE_KEY && !isFetching) {
    restoreCache();
  }
});

// 16. 開啟網頁
// 等待其他前端程式載入完成
window.addEventListener("load", () => {
  if (!restoreCache()) {
    refreshMonitoring();
  }
});