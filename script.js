const subjects = [
  "Информатика", "Химия", "Русский язык", "Биология", "Математика",
  "Иностранный язык", "История", "Физика", "География", "Литература",
  "Физическая культура", "Обществознание",
  "Основы безопасности и защиты Родины", "Инженерный проект"
];

const SUPABASE_URL = "https://itbmhjaqhyvtgamtvwpq.supabase.co";
const SUPABASE_KEY = "sb_publishable_OLvtHlWWmCKV6kc-nER3jA_IGOYKP3E";
const FAMILY_FUNCTION_URL = SUPABASE_URL + "/functions/v1/hello-world";
const FAMILY_TOKEN_KEY = "gradetrack_family_access";
const ADMIN_UID = "575f176f-0129-44bd-81bc-df918e04b255";
const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
const STORAGE_KEY = "gradetrack_grades";

let grades = [];
let currentPeriod = "week";
let editingGradeId = null;
let gradesChart = null;
let chartLibraryPromise = null;
let currentUser = null;
let appStarted = false;
let isFamilyMode = false;

function getLocalGrades() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    return Array.isArray(saved) ? saved : [];
  } catch (error) { return []; }
}

function saveLocalGrades() {
  if (isFamilyMode) return;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(grades));
}

function createLoginScreen() {
  const overlay = document.createElement("div");
  overlay.id = "loginOverlay";
  overlay.style.cssText = `
    position:fixed;inset:0;z-index:99999;background:#08111f;
    display:none;align-items:center;justify-content:center;padding:20px;
    font-family:Arial,sans-serif;overflow-y:auto;
  `;
  overlay.innerHTML = `
    <div style="width:100%;max-width:440px;background:#101e31;border:1px solid #263d58;border-radius:18px;padding:30px;color:#e8f2ff;box-sizing:border-box">
      <div style="font-size:30px;font-weight:bold;margin-bottom:8px;color:#35baff">Grade<span style="color:#f2c94c">Track</span></div>
      <p style="color:#a9bad0;margin-bottom:25px">Личный электронный журнал</p>
      <div style="padding-bottom:24px;border-bottom:1px solid #263d58">
        <h3 style="margin-top:0">Вход администратора</h3>
        <form id="loginForm">
          <label style="display:block;margin-bottom:8px">Электронная почта</label>
          <input id="loginEmail" type="email" required autocomplete="username" placeholder="Введите почту"
            style="width:100%;padding:13px;box-sizing:border-box;border-radius:9px;border:1px solid #34516e;background:#08111f;color:white;margin-bottom:15px">
          <label style="display:block;margin-bottom:8px">Пароль</label>
          <input id="loginPassword" type="password" required autocomplete="current-password" placeholder="Введите пароль"
            style="width:100%;padding:13px;box-sizing:border-box;border-radius:9px;border:1px solid #34516e;background:#08111f;color:white;margin-bottom:18px">
          <button id="loginButton" type="submit"
            style="width:100%;padding:14px;border:0;border-radius:9px;background:#35baff;color:#06111e;font-size:16px;font-weight:bold;cursor:pointer">Войти как администратор</button>
          <p id="loginMessage" style="color:#ff8585;font-size:14px;margin-top:12px;line-height:1.5"></p>
        </form>
      </div>
      <div style="padding-top:22px">
        <h3 style="margin-top:0">Семейный доступ</h3>
        <p style="color:#a9bad0;font-size:14px;line-height:1.5">Просмотр оценок, графиков и статистики.</p>
        <form id="familyForm">
          <label style="display:block;margin-bottom:8px">Семейный код</label>
          <input id="familyToken" type="password" required autocomplete="off" placeholder="Введите семейный код"
            style="width:100%;padding:13px;box-sizing:border-box;border-radius:9px;border:1px solid #34516e;background:#08111f;color:white;margin-bottom:15px">
          <button id="familyButton" type="submit"
            style="width:100%;padding:14px;border:1px solid #35baff;border-radius:9px;background:#142b43;color:#e8f2ff;font-size:16px;font-weight:bold;cursor:pointer">Войти для просмотра</button>
          <p id="familyMessage" style="color:#ff8585;font-size:14px;margin-top:12px;line-height:1.5"></p>
        </form>
      </div>
    </div>`;
  document.body.appendChild(overlay);
  document.getElementById("loginForm").addEventListener("submit", loginAdmin);
  document.getElementById("familyForm").addEventListener("submit", loginFamily);
}

async function loginAdmin(event) {
  event.preventDefault();
  const email = document.getElementById("loginEmail").value.trim();
  const password = document.getElementById("loginPassword").value;
  const button = document.getElementById("loginButton");
  const message = document.getElementById("loginMessage");
  button.disabled = true;
  button.textContent = "Выполняется вход...";
  message.textContent = "";
  try {
    const result = await supabaseClient.auth.signInWithPassword({email, password});
    if (result.error) throw result.error;
    currentUser = result.data.user;
    if (!currentUser || currentUser.id !== ADMIN_UID) {
      await supabaseClient.auth.signOut();
      currentUser = null;
      message.textContent = "У этой учётной записи нет доступа администратора.";
      return;
    }
    isFamilyMode = false;
    await startApplication();
  } catch (error) {
    console.error(error);
    message.textContent = "Не удалось войти. Проверь почту и пароль.";
  } finally {
    button.disabled = false;
    button.textContent = "Войти как администратор";
  }
}

async function loginFamily(event) {
  event.preventDefault();
  const token = document.getElementById("familyToken").value.trim();
  const button = document.getElementById("familyButton");
  const message = document.getElementById("familyMessage");
  button.disabled = true;
  button.textContent = "Проверка кода...";
  message.textContent = "";
  try {
    const response = await fetch(FAMILY_FUNCTION_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "apikey": SUPABASE_KEY,
        "Authorization": "Bearer " + SUPABASE_KEY
      },
      body: JSON.stringify({token})
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Не удалось проверить семейный код.");
    if (!Array.isArray(result.grades)) throw new Error("Сервер вернул неверный формат данных.");
    localStorage.setItem(FAMILY_TOKEN_KEY, token);
    grades = result.grades.map(item => ({
      id: item.id, subject: item.subject, value: Number(item.value),
      date: item.date, comment: item.comment || ""
    }));
    isFamilyMode = true;
    currentUser = null;
    await startApplication();
  } catch (error) {
    console.error(error);
    message.textContent = error.message || "Ошибка семейного доступа.";
  } finally {
    button.disabled = false;
    button.textContent = "Войти для просмотра";
  }
}

function addLogoutButton() {
  if (document.getElementById("logoutButton")) return;

  const button = document.createElement("button");
  button.id = "logoutButton";
  button.type = "button";
  button.textContent = "Выйти из аккаунта";
  button.setAttribute("aria-label", "Выйти из аккаунта");
  button.style.cssText = `
    position: fixed;
    top: 18px;
    right: 22px;
    z-index: 100000;
    padding: 11px 17px;
    border: 1px solid #35baff;
    border-radius: 10px;
    background: #142b43;
    color: #e8f2ff;
    font-size: 14px;
    font-weight: 700;
    cursor: pointer;
    box-shadow: 0 6px 22px rgba(0,0,0,.28);
  `;

  button.addEventListener("click", async function() {
    if (!confirm("Выйти из GradeTrack и вернуться к выбору входа?")) return;
    button.disabled = true;
    button.textContent = "Выход...";
    try {
      localStorage.removeItem(FAMILY_TOKEN_KEY);
      if (!isFamilyMode) {
        const result = await supabaseClient.auth.signOut();
        if (result.error) throw result.error;
      }
      location.reload();
    } catch (error) {
      console.error("Ошибка выхода:", error);
      button.disabled = false;
      button.textContent = "Выйти из аккаунта";
      alert("Не удалось выйти. Попробуй обновить страницу.");
    }
  });

  document.body.appendChild(button);
}

function configureFamilyView() {
  const addSection = document.querySelector(".add-grade");
  const editSection = document.getElementById("editGradeSection");
  if (isFamilyMode) {
    if (addSection) addSection.hidden = true;
    if (editSection) editSection.hidden = true;
    const subtitle = document.querySelector(".subtitle");
    if (subtitle) subtitle.textContent = "Семейный просмотр успеваемости";
    const headerLabel = document.querySelector(".header-label");
    if (headerLabel) headerLabel.textContent = "СЕМЕЙНЫЙ ПРОСМОТР";
  } else {
    if (addSection) addSection.hidden = false;
    const subtitle = document.querySelector(".subtitle");
    if (subtitle) subtitle.textContent = "Личный электронный журнал";
    const headerLabel = document.querySelector(".header-label");
    if (headerLabel) headerLabel.textContent = "УСПЕВАЕМОСТЬ";
  }
}

async function loadGradesFromSupabase() {
  const result = await supabaseClient.from("grades").select("*").order("date", {ascending:false});
  if (result.error) throw result.error;
  let remoteGrades = result.data || [];
  if (remoteGrades.length === 0) {
    const localGrades = getLocalGrades();
    if (localGrades.length > 0) {
      const records = localGrades.map(item => ({
        subject:item.subject, value:Number(item.value), date:item.date,
        comment:item.comment || "", user_id:currentUser.id
      }));
      const insertResult = await supabaseClient.from("grades").insert(records).select("*");
      if (insertResult.error) throw insertResult.error;
      remoteGrades = insertResult.data || [];
      alert("Старые оценки перенесены в облачную базу!");
    }
  }
  grades = remoteGrades.map(item => ({
    id:item.id, subject:item.subject, value:Number(item.value),
    date:item.date, comment:item.comment || ""
  }));
  saveLocalGrades();
}

async function startApplication() {
  if (appStarted) return;
  appStarted = true;
  try {
    if (!isFamilyMode) await loadGradesFromSupabase();
    configureFamilyView();
    setupPeriodTabs();
    if (!isFamilyMode) setupForm();
    renderAll();
    addLogoutButton();
    const overlay = document.getElementById("loginOverlay");
    if (overlay) overlay.remove();
  } catch (error) {
    appStarted = false;
    console.error("Ошибка запуска:", error);
    const message = document.getElementById("loginMessage");
    if (message) message.textContent = "Не удалось запустить журнал: " + (error && error.message ? error.message : "неизвестная ошибка") + ". Обнови страницу и попробуй снова.";
  }
}

async function initializeApplication() {
  createLoginScreen();
  const result = await supabaseClient.auth.getSession();
  if (result.error) {
    console.error(result.error);
    const overlay = document.getElementById("loginOverlay");
    if (overlay) overlay.style.display = "flex";
    return;
  }
  const session = result.data.session;
  if (session) {
    currentUser = session.user;
    if (currentUser.id === ADMIN_UID) {
      isFamilyMode = false;
      localStorage.removeItem(FAMILY_TOKEN_KEY);
      await startApplication();
      return;
    }
    await supabaseClient.auth.signOut();
    currentUser = null;
  }

  const savedFamilyToken = localStorage.getItem(FAMILY_TOKEN_KEY);
  if (savedFamilyToken) {
    try {
      const response = await fetch(FAMILY_FUNCTION_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "apikey": SUPABASE_KEY,
          "Authorization": "Bearer " + SUPABASE_KEY
        },
        body: JSON.stringify({token: savedFamilyToken})
      });
      const familyResult = await response.json();
      if (!response.ok || !Array.isArray(familyResult.grades)) {
        throw new Error(familyResult.error || "Семейный доступ больше не действует.");
      }
      grades = familyResult.grades.map(item => ({
        id: item.id, subject: item.subject, value: Number(item.value),
        date: item.date, comment: item.comment || ""
      }));
      isFamilyMode = true;
      currentUser = null;
      await startApplication();
    } catch (error) {
      localStorage.removeItem(FAMILY_TOKEN_KEY);
      const message = document.getElementById("familyMessage");
      if (message) message.textContent = "Сессия семейного просмотра завершилась. Введи код ещё раз.";
      console.warn("Не удалось восстановить семейный доступ:", error);
    }
  }

  // Показываем форму входа только после проверки сохранённой авторизации.
  const loginOverlay = document.getElementById("loginOverlay");
  if (loginOverlay) loginOverlay.style.display = "flex";
}

function getAverage(list) {
  if (list.length === 0) return "—";
  let sum = 0;
  list.forEach(item => { sum += Number(item.value); });
  return (sum / list.length).toFixed(2);
}

function parseGradeDate(date) {
  const parts = date.split("-");
  return new Date(Number(parts[0]), Number(parts[1])-1, Number(parts[2]));
}

function getFilteredGrades() {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let start, end;
  if (currentPeriod === "week") {
    const day = today.getDay();
    const difference = day === 0 ? 6 : day - 1;
    start = new Date(today);
    start.setDate(today.getDate() - difference);
    end = new Date(start);
    end.setDate(start.getDate() + 6);
  }
  if (currentPeriod === "month") {
    start = new Date(today.getFullYear(), today.getMonth(), 1);
    end = new Date(today.getFullYear(), today.getMonth()+1, 0);
  }
  if (currentPeriod === "semester1") {
    let year = today.getFullYear();
    if (today.getMonth() < 8) year--;
    start = new Date(year, 8, 1);
    end = new Date(year+1, 0, 31);
  }
  if (currentPeriod === "semester2") {
    let year = today.getFullYear();
    if (today.getMonth() >= 8) year++;
    start = new Date(year, 1, 1);
    end = new Date(year, 5, 30);
  }
  return grades.filter(item => {
    if (!item.date) return false;
    const gradeDate = parseGradeDate(item.date);
    return gradeDate >= start && gradeDate <= end;
  });
}

function loadChartLibrary() {
  if (window.Chart) return Promise.resolve();
  if (chartLibraryPromise) return chartLibraryPromise;
  chartLibraryPromise = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://cdn.jsdelivr.net/npm/chart.js";
    script.onload = resolve;
    script.onerror = function() {
      chartLibraryPromise = null;
      reject(new Error("Не удалось загрузить Chart.js"));
    };
    document.head.appendChild(script);
  });
  return chartLibraryPromise;
}

function getChartData() {
  const filteredGrades = getFilteredGrades();
  const grouped = {};
  filteredGrades.forEach(item => {
    if (!grouped[item.date]) grouped[item.date] = [];
    grouped[item.date].push(Number(item.value));
  });
  const dates = Object.keys(grouped).sort();
  const labels = dates.map(date => parseGradeDate(date).toLocaleDateString("ru-RU", {day:"numeric", month:"short"}));
  const averages = dates.map(date => {
    const values = grouped[date];
    const sum = values.reduce((total, value) => total + value, 0);
    return Number((sum / values.length).toFixed(2));
  });
  return {labels, averages};
}

async function renderChart() {
  const canvas = document.getElementById("gradesChart");
  const emptyMessage = document.getElementById("chartEmpty");
  if (!canvas) return;
  const data = getChartData();
  if (data.labels.length === 0) {
    if (gradesChart) { gradesChart.destroy(); gradesChart = null; }
    emptyMessage.hidden = false;
    canvas.hidden = true;
    return;
  }
  emptyMessage.hidden = true;
  canvas.hidden = false;
  try { await loadChartLibrary(); }
  catch (error) {
    console.error(error);
    emptyMessage.textContent = "Не удалось загрузить график. Проверь подключение к интернету.";
    emptyMessage.hidden = false;
    canvas.hidden = true;
    return;
  }
  const updatedData = getChartData();
  if (gradesChart) gradesChart.destroy();
  gradesChart = new window.Chart(canvas, {
    type:"line",
    data:{
      labels:updatedData.labels,
      datasets:[{
        label:"Средний балл", data:updatedData.averages,
        borderColor:"#39b9ff", backgroundColor:"rgba(57,185,255,.14)",
        borderWidth:3, pointRadius:5, pointHoverRadius:8,
        pointBackgroundColor:"#39b9ff", pointBorderColor:"#ffffff",
        pointBorderWidth:2, tension:.35, fill:true
      }]
    },
    options:{
      responsive:true, maintainAspectRatio:false,
      plugins:{legend:{labels:{color:"#dceaff"}}},
      scales:{
        y:{min:2,max:5,ticks:{stepSize:.5,color:"#a9bad0"},grid:{color:"rgba(150,180,210,.12)"}},
        x:{ticks:{color:"#a9bad0"},grid:{color:"rgba(150,180,210,.08)"}}
      }
    }
  });
}

function renderGradeStatistics() {
  const filteredGrades = getFilteredGrades();
  const counts = {5:0,4:0,3:0,2:0};
  filteredGrades.forEach(item => {
    const value = Number(item.value);
    if (counts[value] !== undefined) counts[value]++;
  });
  document.getElementById("count5").textContent = counts[5];
  document.getElementById("count4").textContent = counts[4];
  document.getElementById("count3").textContent = counts[3];
  document.getElementById("count2").textContent = counts[2];
  document.getElementById("totalGrades").textContent = filteredGrades.length;
}

function fillSubjectSelect(selectId, placeholder) {
  const select = document.getElementById(selectId);
  if (!select) return;
  select.innerHTML = "";
  if (placeholder) {
    const firstOption = document.createElement("option");
    firstOption.value = "";
    firstOption.textContent = placeholder;
    select.appendChild(firstOption);
  }
  subjects.forEach(subject => {
    const option = document.createElement("option");
    option.value = subject;
    option.textContent = subject;
    select.appendChild(option);
  });
}

function getTodayLocalDate() {
  const today = new Date();
  return new Date(today.getTime() - today.getTimezoneOffset()*60000).toISOString().slice(0,10);
}

function addGradeEntryRow() {
  const container = document.getElementById("gradeEntries");
  const row = document.createElement("div");
  row.className = "grade-entry";
  const count = container.children.length + 1;
  const heading = document.createElement("div");
  heading.className = "grade-entry-title";
  const title = document.createElement("strong");
  title.textContent = "Оценка " + count;
  heading.appendChild(title);
  if (count > 1) {
    const removeButton = document.createElement("button");
    removeButton.type = "button";
    removeButton.className = "remove-grade-entry";
    removeButton.textContent = "Убрать";
    removeButton.addEventListener("click", () => { row.remove(); renumberGradeEntries(); });
    heading.appendChild(removeButton);
  }
  const valueLabel = document.createElement("label");
  valueLabel.textContent = "Значение";
  const value = document.createElement("select");
  value.className = "batch-grade-value";
  value.innerHTML = '<option value="5">5 — Отлично</option><option value="4">4 — Хорошо</option><option value="3">3 — Удовлетворительно</option><option value="2">2 — Неудовлетворительно</option>';
  const dateLabel = document.createElement("label");
  dateLabel.textContent = "Дата получения";
  const date = document.createElement("input");
  date.type = "date";
  date.className = "batch-grade-date";
  date.value = getTodayLocalDate();
  const commentLabel = document.createElement("label");
  commentLabel.textContent = "Комментарий";
  const comment = document.createElement("input");
  comment.type = "text";
  comment.className = "batch-grade-comment";
  comment.placeholder = "Например, контрольная работа";
  comment.maxLength = 200;
  row.append(heading, valueLabel, value, dateLabel, date, commentLabel, comment);
  container.appendChild(row);
}

function renumberGradeEntries() {
  document.querySelectorAll(".grade-entry-title strong").forEach((title,index) => {
    title.textContent = "Оценка " + (index + 1);
  });
}

function setupForm() {
  fillSubjectSelect("gradeSubject", "Выбери предмет");
  fillSubjectSelect("editGradeSubject");
  addGradeEntryRow();
  document.getElementById("addGradeEntryBtn").addEventListener("click", () => addGradeEntryRow());
  document.getElementById("saveGradeBtn").addEventListener("click", addGrade);
  document.getElementById("updateGradeBtn").addEventListener("click", updateGrade);
  document.getElementById("cancelEditBtn").addEventListener("click", cancelEdit);
}

function setupPeriodTabs() {
  if (document.body.dataset.periodTabsReady === "true") return;
  document.body.dataset.periodTabsReady = "true";

  document.addEventListener("click", function(event) {
    const button = event.target.closest(".tabs button[data-period]");
    if (!button) return;

    event.preventDefault();
    document.querySelectorAll(".tabs button").forEach(item => item.classList.remove("active"));
    button.classList.add("active");
    currentPeriod = button.dataset.period;
    renderAll();
  }, true);
}

async function addGrade() {
  if (isFamilyMode || !currentUser) return;
  const subject = document.getElementById("gradeSubject").value;
  const entries = Array.from(document.querySelectorAll(".grade-entry"));
  if (!subject) { alert("Выбери учебный предмет."); return; }
  if (entries.length === 0) { alert("Добавь хотя бы одну оценку."); return; }
  const records = [];
  for (const entry of entries) {
    const value = Number(entry.querySelector(".batch-grade-value").value);
    const date = entry.querySelector(".batch-grade-date").value;
    const comment = entry.querySelector(".batch-grade-comment").value.trim();
    if (!date) {
      alert("Укажи дату для каждой оценки.");
      entry.querySelector(".batch-grade-date").focus();
      return;
    }
    records.push({subject,value,date,comment,user_id:currentUser.id});
  }
  const button = document.getElementById("saveGradeBtn");
  button.disabled = true;
  button.textContent = "Сохранение...";
  const result = await supabaseClient.from("grades").insert(records).select();
  button.disabled = false;
  button.textContent = "Сохранить все оценки";
  if (result.error) {
    console.error(result.error);
    alert("Не удалось сохранить оценки в облачной базе.");
    return;
  }
  (result.data || []).forEach(item => grades.push({
    id:item.id,subject:item.subject,value:Number(item.value),date:item.date,comment:item.comment||""
  }));
  saveLocalGrades();
  renderAll();
  document.getElementById("gradeSubject").value = "";
  document.getElementById("gradeEntries").innerHTML = "";
  addGradeEntryRow();
}

function editGrade(id) {
  if (isFamilyMode) return;
  const item = grades.find(grade => String(grade.id) === String(id));
  if (!item) return;
  editingGradeId = id;
  document.getElementById("editGradeSubject").value = item.subject;
  document.getElementById("editGradeValue").value = String(item.value);
  document.getElementById("editGradeDate").value = item.date;
  document.getElementById("editGradeComment").value = item.comment || "";
  const section = document.getElementById("editGradeSection");
  section.hidden = false;
  section.scrollIntoView({behavior:"smooth",block:"center"});
}

async function updateGrade() {
  if (isFamilyMode || !currentUser || !editingGradeId) return;
  const subject = document.getElementById("editGradeSubject").value;
  const value = Number(document.getElementById("editGradeValue").value);
  const date = document.getElementById("editGradeDate").value;
  const comment = document.getElementById("editGradeComment").value.trim();
  if (!subject || !date) { alert("Выбери предмет и укажи дату."); return; }
  const result = await supabaseClient.from("grades").update({subject,value,date,comment})
    .eq("id", editingGradeId).select().single();
  if (result.error) {
    console.error(result.error);
    alert("Не удалось обновить оценку.");
    return;
  }
  const index = grades.findIndex(item => String(item.id) === String(editingGradeId));
  if (index !== -1) {
    grades[index] = {
      id:result.data.id, subject:result.data.subject, value:Number(result.data.value),
      date:result.data.date, comment:result.data.comment || ""
    };
  }
  saveLocalGrades();
  cancelEdit();
  renderAll();
  alert("Изменения сохранены!");
}

function cancelEdit() {
  editingGradeId = null;
  document.getElementById("editGradeSection").hidden = true;
}

async function deleteGrade(id) {
  if (isFamilyMode || !currentUser) return;
  const result = await supabaseClient.from("grades").delete().eq("id", id).select();
  if (result.error) {
    console.error(result.error);
    alert("Не удалось удалить оценку.");
    return;
  }
  if (!result.data || result.data.length === 0) {
    alert("Запись не найдена или удаление запрещено.");
    return;
  }
  grades = grades.filter(item => String(item.id) !== String(id));
  if (String(editingGradeId) === String(id)) cancelEdit();
  saveLocalGrades();
  renderAll();
}

function renderSubjects() {
  const container = document.getElementById("subjectsList");
  const filteredGrades = getFilteredGrades();
  container.innerHTML = "";
  subjects.forEach((subject, index) => {
    const subjectGrades = filteredGrades.filter(item => item.subject === subject);
    const card = document.createElement("details");
    card.className = "subject-card";
    const title = document.createElement("summary");
    title.className = "subject-summary";
    title.textContent = (index+1) + ". " + subject;
    const average = document.createElement("span");
    average.className = "subject-average";
    average.textContent = getAverage(subjectGrades);
    title.appendChild(average);
    const content = document.createElement("div");
    content.className = "subject-details";
    const marks = document.createElement("div");
    marks.className = "subject-marks";
    if (subjectGrades.length > 0) {
      const label = document.createElement("p");
      label.textContent = "Оценки:";
      marks.appendChild(label);
      subjectGrades.forEach(item => {
        const mark = document.createElement("span");
        mark.className = "grade-" + item.value + " grade-badge";
        mark.textContent = item.value;
        marks.appendChild(mark);
      });
    } else {
      const empty = document.createElement("p");
      empty.textContent = "Оценок пока нет";
      marks.appendChild(empty);
    }
    content.appendChild(marks);
    card.appendChild(title);
    card.appendChild(content);
    container.appendChild(card);
  });
}

function renderLatestGrades() {
  const container = document.getElementById("gradesList");
  container.innerHTML = "";
  const latest = getFilteredGrades().slice().sort((a,b) => b.date.localeCompare(a.date)).slice(0,10);
  if (latest.length === 0) {
    const empty = document.createElement("p");
    empty.className = "empty-message";
    empty.textContent = "За выбранный период оценок пока нет.";
    container.appendChild(empty);
    return;
  }
  latest.forEach(item => {
    const row = document.createElement("div");
    row.className = "grade-row";
    const date = parseGradeDate(item.date).toLocaleDateString("ru-RU");
    const text = document.createElement("span");
    text.textContent = date + " · " + item.subject + " — ";
    const mark = document.createElement("strong");
    mark.textContent = item.value;
    mark.className = "grade-" + item.value;
    row.appendChild(text);
    row.appendChild(mark);
    if (item.comment) {
      const comment = document.createElement("span");
      comment.textContent = " · " + item.comment;
      row.appendChild(comment);
    }
    if (!isFamilyMode) {
      const actions = document.createElement("div");
      actions.className = "grade-actions";
      const editButton = document.createElement("button");
      editButton.type = "button";
      editButton.textContent = "Изменить";
      editButton.addEventListener("click", () => editGrade(item.id));
      const deleteButton = document.createElement("button");
      deleteButton.type = "button";
      deleteButton.textContent = "Удалить";
      deleteButton.addEventListener("click", () => deleteGrade(item.id));
      actions.appendChild(editButton);
      actions.appendChild(deleteButton);
      row.appendChild(actions);
    }
    container.appendChild(row);
  });
}

function renderOverallAverage() {
  document.getElementById("overallAverage").textContent = getAverage(getFilteredGrades());
}

function renderAll() {
  renderSubjects();
  renderLatestGrades();
  renderOverallAverage();
  renderGradeStatistics();
  renderChart();
}

initializeApplication();
