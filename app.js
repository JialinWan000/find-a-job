const form = document.querySelector("#applicationForm");
const recordId = document.querySelector("#recordId");
const company = document.querySelector("#company");
const position = document.querySelector("#position");
const link = document.querySelector("#link");
const date = document.querySelector("#date");
const status = document.querySelector("#status");
const notes = document.querySelector("#notes");
const recordsBody = document.querySelector("#recordsBody");
const emptyState = document.querySelector("#emptyState");
const resultCount = document.querySelector("#resultCount");
const searchInput = document.querySelector("#searchInput");
const statusFilter = document.querySelector("#statusFilter");
const resetBtn = document.querySelector("#resetBtn");
const exportBtn = document.querySelector("#exportBtn");
const authPanel = document.querySelector("#authPanel");
const appShell = document.querySelector("#appShell");
const emailInput = document.querySelector("#emailInput");
const loginBtn = document.querySelector("#loginBtn");
const logoutBtn = document.querySelector("#logoutBtn");
const userEmail = document.querySelector("#userEmail");
const authMessage = document.querySelector("#authMessage");
const syncStatus = document.querySelector("#syncStatus");
const submitBtn = form.querySelector(".primary-action");

const totalCount = document.querySelector("#totalCount");
const activeCount = document.querySelector("#activeCount");
const offerCount = document.querySelector("#offerCount");
const todayCount = document.querySelector("#todayCount");

const supabaseClient = supabase.createClient(SUPABASE_CONFIG.url, SUPABASE_CONFIG.key);
const requestTimeoutMs = 12000;
const authPollMs = 3000;

let currentUser = null;
let records = [];
let authPollTimer = null;
let isSaving = false;
let loadRequestId = 0;

init();

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (isSaving) return;
  await saveRecord(mapFormPayload());
});

resetBtn.addEventListener("click", clearForm);
searchInput.addEventListener("input", render);
statusFilter.addEventListener("change", render);
exportBtn.addEventListener("click", exportCsv);
loginBtn.addEventListener("click", signInWithEmail);
logoutBtn.addEventListener("click", signOut);
window.addEventListener("focus", getSession);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) {
    getSession();
  }
});

emailInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    signInWithEmail();
  }
});

recordsBody.addEventListener("click", async (event) => {
  const button = event.target.closest("button");
  if (!button) return;

  const id = button.dataset.id;
  if (button.dataset.action === "edit") {
    editRecord(id);
  }

  if (button.dataset.action === "delete") {
    await deleteCloudRecord(id);
  }
});

async function init() {
  date.valueAsDate = new Date();
  setSyncStatus("正在检查登录状态...");

  supabaseClient.auth.onAuthStateChange(async (_event, session) => {
    currentUser = session?.user || null;
    updateAuthView();
    if (currentUser) {
      await loadCloudRecords();
    } else {
      records = [];
      render();
      setSyncStatus("等待登录");
    }
  });

  await getSession();
}

async function getSession() {
  const result = await runWithTimeout(supabaseClient.auth.getSession(), "登录状态读取");
  if (result.error) {
    showAuthMessage(result.error, "error");
    setSyncStatus("登录状态读取失败", "error");
    return;
  }

  currentUser = result.data.session?.user || null;
  updateAuthView();
  if (currentUser) {
    await loadCloudRecords();
  } else {
    setSyncStatus("等待登录");
    render();
  }
}

async function signInWithEmail() {
  const email = emailInput.value.trim();
  if (!email) {
    showAuthMessage("请输入邮箱地址。", "error");
    return;
  }

  loginBtn.disabled = true;
  showAuthMessage("正在发送登录链接...", "");

  const result = await runWithTimeout(
    supabaseClient.auth.signInWithOtp({
      email,
      options: {
        emailRedirectTo: window.location.href.split("#")[0],
      },
    }),
    "登录邮件发送"
  );

  loginBtn.disabled = false;

  if (result.error) {
    showAuthMessage(result.error, "error");
    return;
  }

  showAuthMessage("登录链接已发送，请打开邮箱完成登录。", "success");
  startAuthPolling();
}

async function signOut() {
  stopAuthPolling();
  const { error } = await supabaseClient.auth.signOut();
  if (error) {
    setSyncStatus(error.message, "error");
    return;
  }

  currentUser = null;
  records = [];
  clearForm();
  updateAuthView();
  render();
  setSyncStatus("已退出登录");
}

function startAuthPolling() {
  stopAuthPolling();
  authPollTimer = window.setInterval(async () => {
    if (currentUser) {
      stopAuthPolling();
      return;
    }

    await getSession();
  }, authPollMs);
}

function stopAuthPolling() {
  if (authPollTimer) {
    window.clearInterval(authPollTimer);
    authPollTimer = null;
  }
}

async function loadCloudRecords() {
  if (!currentUser) return;

  const requestId = ++loadRequestId;
  setSyncStatus("正在同步云端数据...");
  const result = await runWithTimeout(
    supabaseClient
      .from("applications")
      .select("*")
      .order("date", { ascending: false })
      .order("created_at", { ascending: false }),
    "云端数据加载"
  );

  if (requestId !== loadRequestId) return;

  if (result.error) {
    setSyncStatus(result.error, "error");
    return;
  }

  records = result.data.map(mapDbRecord);
  render();
  setSyncStatus("云端数据已同步", "success");
}

async function saveRecord(payload) {
  if (!currentUser) {
    setSyncStatus("请先登录后再保存。", "error");
    return;
  }

  setSavingState(true);

  if (recordId.value) {
    const result = await runWithTimeout(
      supabaseClient
        .from("applications")
        .update(payload)
        .eq("id", recordId.value)
        .select("*")
        .single(),
      "投递记录更新"
    );

    if (result.error) {
      setSavingState(false, result.error, "error");
      return;
    }

    records = records.map((item) => (item.id === result.data.id ? mapDbRecord(result.data) : item));
  } else {
    const result = await runWithTimeout(
      supabaseClient
        .from("applications")
        .insert({
          ...payload,
          user_id: currentUser.id,
        })
        .select("*")
        .single(),
      "投递记录保存"
    );

    if (result.error) {
      setSavingState(false, result.error, "error");
      return;
    }

    records = [mapDbRecord(result.data), ...records];
  }

  clearForm();
  render();
  setSavingState(false, "保存成功，已写入云端", "success");
  loadCloudRecords();
}

async function deleteCloudRecord(id) {
  const record = records.find((item) => item.id === id);
  if (!record) return;

  const confirmed = window.confirm(`确认删除 ${record.company} - ${record.position} 吗？`);
  if (!confirmed) return;

  setSyncStatus("正在删除...");
  const result = await runWithTimeout(
    supabaseClient.from("applications").delete().eq("id", id),
    "投递记录删除"
  );
  if (result.error) {
    setSyncStatus(result.error, "error");
    return;
  }

  records = records.filter((item) => item.id !== id);
  render();
  setSyncStatus("删除成功，已同步云端", "success");
  loadCloudRecords();
}

function mapDbRecord(row) {
  return {
    id: row.id,
    company: row.company,
    position: row.position,
    link: row.link || "",
    date: row.date,
    status: row.status,
    notes: row.notes || "",
    updatedAt: row.updated_at,
  };
}

function mapFormPayload() {
  return {
    company: company.value.trim(),
    position: position.value.trim(),
    link: link.value.trim(),
    date: date.value,
    status: status.value,
    notes: notes.value.trim(),
  };
}

function updateAuthView() {
  const isLoggedIn = Boolean(currentUser);
  authPanel.classList.toggle("hidden", isLoggedIn);
  appShell.classList.toggle("hidden", !isLoggedIn);
  logoutBtn.classList.toggle("hidden", !isLoggedIn);
  exportBtn.disabled = !isLoggedIn;

  if (isLoggedIn) {
    userEmail.textContent = `当前账号：${currentUser.email}`;
    showAuthMessage("", "");
  } else {
    userEmail.textContent = "输入邮箱后，Supabase 会发送登录链接。登录后即可在电脑和手机同步投递记录。";
  }
}

function clearForm() {
  form.reset();
  recordId.value = "";
  date.valueAsDate = new Date();
  submitBtn.textContent = "保存记录";
}

function editRecord(id) {
  const record = records.find((item) => item.id === id);
  if (!record) return;

  recordId.value = record.id;
  company.value = record.company;
  position.value = record.position;
  link.value = record.link;
  date.value = record.date;
  status.value = record.status;
  notes.value = record.notes;
  submitBtn.textContent = "更新记录";
  company.focus();
}

function getFilteredRecords() {
  const keyword = searchInput.value.trim().toLowerCase();
  const selectedStatus = statusFilter.value;

  return records
    .filter((item) => selectedStatus === "全部" || item.status === selectedStatus)
    .filter((item) => {
      const text = `${item.company} ${item.position} ${item.notes}`.toLowerCase();
      return !keyword || text.includes(keyword);
    })
    .sort((a, b) => new Date(b.date) - new Date(a.date));
}

function render() {
  const visibleRecords = getFilteredRecords();
  recordsBody.innerHTML = "";

  visibleRecords.forEach((record) => {
    const row = document.createElement("tr");
    row.innerHTML = `
      <td>${escapeHtml(record.company)}</td>
      <td>${escapeHtml(record.position)}</td>
      <td>${formatDate(record.date)}</td>
      <td><span class="${getStatusClass(record.status)}">${escapeHtml(record.status)}</span></td>
      <td>${renderLink(record.link)}</td>
      <td>${escapeHtml(record.notes || "-")}</td>
      <td>
        <div class="row-actions">
          <button class="text-action" data-action="edit" data-id="${record.id}" type="button">编辑</button>
          <button class="danger-action" data-action="delete" data-id="${record.id}" type="button">删除</button>
        </div>
      </td>
    `;
    recordsBody.appendChild(row);
  });

  emptyState.classList.toggle("visible", visibleRecords.length === 0);
  resultCount.textContent = visibleRecords.length ? `显示 ${visibleRecords.length} 条` : "暂无记录";
  renderStats();
}

function renderStats() {
  const today = new Date().toISOString().slice(0, 10);
  const inactive = new Set(["已拒绝", "已结束"]);

  totalCount.textContent = records.length;
  activeCount.textContent = records.filter((item) => !inactive.has(item.status)).length;
  offerCount.textContent = records.filter((item) => item.status === "Offer").length;
  todayCount.textContent = records.filter((item) => item.date === today).length;
}

function renderLink(value) {
  if (!value) return "-";
  return `<a class="link-action" href="${escapeAttribute(value)}" target="_blank" rel="noreferrer">打开</a>`;
}

function getStatusClass(value) {
  const classes = ["status-pill"];
  if (value === "Offer") classes.push("offer");
  if (value === "已拒绝") classes.push("rejected");
  if (value === "已结束") classes.push("closed");
  return classes.join(" ");
}

function formatDate(value) {
  if (!value) return "-";
  return new Intl.DateTimeFormat("zh-CN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(`${value}T00:00:00`));
}

function exportCsv() {
  if (!records.length) {
    window.alert("暂无可导出的投递记录。");
    return;
  }

  const headers = ["企业名称", "岗位名称", "投递链接", "投递日期", "当前状态", "备注"];
  const rows = records.map((item) => [
    item.company,
    item.position,
    item.link,
    item.date,
    item.status,
    item.notes,
  ]);
  const csv = [headers, ...rows].map((row) => row.map(toCsvCell).join(",")).join("\n");
  const blob = new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `秋招投递记录-${new Date().toISOString().slice(0, 10)}.csv`;
  anchor.click();
  URL.revokeObjectURL(url);
}

function setSyncStatus(message, type = "") {
  syncStatus.textContent = message;
  syncStatus.className = `sync-status ${type}`.trim();
}

function setSavingState(saving, message = saving ? "正在保存..." : "云端数据已同步", type = "") {
  isSaving = saving;
  submitBtn.disabled = saving;
  resetBtn.disabled = saving;
  submitBtn.textContent = saving ? "保存中..." : recordId.value ? "更新记录" : "保存记录";
  setSyncStatus(message, type);
}

function showAuthMessage(message, type) {
  authMessage.textContent = message;
  authMessage.className = `auth-message ${type}`.trim();
}

async function runWithTimeout(promise, action) {
  let timeoutId;
  const timeoutPromise = new Promise((resolve) => {
    timeoutId = window.setTimeout(() => {
      resolve({
        data: null,
        error: `${action}超时，请检查网络后重试。`,
      });
    }, requestTimeoutMs);
  });

  try {
    const result = await Promise.race([promise, timeoutPromise]);
    window.clearTimeout(timeoutId);
    if (result?.error) {
      return {
        data: result.data || null,
        error: normalizeError(result.error, action),
      };
    }

    return {
      data: result?.data ?? result,
      error: null,
    };
  } catch (error) {
    window.clearTimeout(timeoutId);
    return {
      data: null,
      error: normalizeError(error, action),
    };
  }
}

function normalizeError(error, action) {
  const message = typeof error === "string" ? error : error?.message || String(error);

  if (message.includes("Failed to fetch") || message.includes("NetworkError")) {
    return `${action}失败：网络无法连接 Supabase，请稍后重试。`;
  }

  if (message.includes("permission denied") || message.includes("row-level security")) {
    return `${action}失败：数据库权限策略未通过，请确认已登录且 RLS SQL 已执行。`;
  }

  return `${action}失败：${message}`;
}

function toCsvCell(value) {
  return `"${String(value || "").replaceAll('"', '""')}"`;
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function escapeAttribute(value) {
  return escapeHtml(value).replaceAll("`", "&#096;");
}
