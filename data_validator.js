// 驗證磁碟、記憶體及 CPU 系統負載；離線設備不要求監測數值。
function validateMonitoringData(data) {
  if (
    !data ||
    typeof data !== "object" ||
    !data.timestamp ||
    !Array.isArray(data.computers) ||
    !data.computers.length
  )
    return { valid: false, message: "資料格式錯誤或缺少必要欄位" };
  const seen = new Set();
  for (const computer of data.computers) {
    if (
      !computer ||
      typeof computer.name !== "string" ||
      !computer.name ||
      seen.has(computer.name)
    )
      return { valid: false, message: "電腦名稱錯誤或重複" };
    seen.add(computer.name);
    if (computer.online === false) continue;
    for (const key of ["load100", "memory", "disk"]) {
      const value = computer[key];
      if (
        typeof value !== "number" ||
        !Number.isFinite(value) ||
        value < 0 ||
        (key !== "load100" && value > 100)
      )
        return {
          valid: false,
          message: computer.name + " 的 " + key + " 數值錯誤",
        };
    }
  }
  return { valid: true, message: "資料驗證成功" };
}
