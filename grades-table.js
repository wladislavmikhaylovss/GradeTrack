const SUPABASE_URL = "https://itbmhjaqhyvtgamtvwpq.supabase.co";
const SUPABASE_KEY = "sb_publishable_OLvtHlWWmCKV6kc-nER3jA_IGOYKP3E";
const FAMILY_FUNCTION_URL = SUPABASE_URL + "/functions/v1/hello-world";
const FAMILY_TOKEN_KEY = "gradetrack_family_access";
const ADMIN_UID = "575f176f-0129-44bd-81bc-df918e04b255";
const client = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
const subjectNames = ["Информатика","Химия","Русский язык","Биология","Математика","Иностранный язык","История","Физика","География","Литература","Физическая культура","Обществознание","Основы безопасности и защиты Родины","Инженерный проект"];
let allGrades = [];
let selectedSemester = 1;

function showError(target, error) {
  document.getElementById(target).textContent = error && error.message ? error.message : "Не удалось загрузить оценки.";
}
function getSemesterRange(semester) {
  const now = new Date();
  let year = now.getFullYear();
  if (semester === 1 && now.getMonth() < 8) year--;
  if (semester === 2 && now.getMonth() >= 8) year++;
  if (semester === 1) return {start: year+"-09-01", end:(year+1)+"-01-31", label:"1 семестр · сентябрь — январь"};
  return {start:year+"-02-01", end:year+"-06-30", label:"2 семестр · февраль — июнь"};
}
function normalizeGrades(rows) {
  allGrades = (rows || []).map(item => ({date:item.date || "",subject:item.subject || "",value:Number(item.value),comment:item.comment || ""}));
  const currentMonth = new Date().getMonth();
  selectedSemester = currentMonth >= 8 || currentMonth === 0 ? 1 : 2;
  renderJournal();
  document.getElementById("loginOverlay").remove();
}
async function loadAdminGrades() {
  const result = await client.from("grades").select("*").order("date",{ascending:true}).order("id",{ascending:true});
  if (result.error) throw result.error;
  normalizeGrades(result.data);
}
async function loginAdmin(event) {
  event.preventDefault();
  const button = document.getElementById("adminButton");
  button.disabled = true; button.textContent = "Вход...";
  try {
    const result = await client.auth.signInWithPassword({email:document.getElementById("email").value.trim(),password:document.getElementById("password").value});
    if (result.error) throw result.error;
    if (!result.data.user || result.data.user.id !== ADMIN_UID) {
      await client.auth.signOut();
      throw new Error("У этой учётной записи нет доступа администратора.");
    }
    await loadAdminGrades();
  } catch(error) { showError("adminMessage",error); }
  finally { button.disabled=false; button.textContent="Войти"; }
}
async function loadFamilyGrades(token, remember = false) {
  const response=await fetch(FAMILY_FUNCTION_URL,{method:"POST",headers:{"Content-Type":"application/json","apikey":SUPABASE_KEY,"Authorization":"Bearer "+SUPABASE_KEY},body:JSON.stringify({token})});
  const result=await response.json();
  if(!response.ok) throw new Error(result.error || "Неверный семейный код.");
  if(!Array.isArray(result.grades)) throw new Error("Сервер вернул неверный формат данных.");
  if(remember) localStorage.setItem(FAMILY_TOKEN_KEY,token);
  normalizeGrades(result.grades);
}
async function loginFamily(event) {
  event.preventDefault();
  const button=document.getElementById("familyButton");
  button.disabled=true;button.textContent="Проверка кода...";
  try {
    const token=document.getElementById("familyToken").value.trim();
    await loadFamilyGrades(token,true);
  } catch(error) { showError("familyMessage",error); }
  finally { button.disabled=false;button.textContent="Войти для просмотра"; }
}
function makeCell(tag,text,className) {
  const cell=document.createElement(tag);
  if(text!==undefined) cell.textContent=text;
  if(className) cell.className=className;
  return cell;
}
function renderJournal() {
  const head=document.getElementById("journalHead");
  const body=document.getElementById("journalBody");
  const query=document.getElementById("searchInput").value.trim().toLocaleLowerCase("ru");
  head.innerHTML="";body.innerHTML="";
  const range=getSemesterRange(selectedSemester);
  const semesterGrades=allGrades.filter(item=>item.date>=range.start && item.date<=range.end);
  const dates=[...new Set(semesterGrades.map(item=>item.date))].sort();
  const summaryValues=semesterGrades.map(item=>item.value).filter(value=>Number.isFinite(value));
  const summaryAverage=summaryValues.length ? summaryValues.reduce((a,b)=>a+b,0)/summaryValues.length : null;
  const gradeCounts={5:0,4:0,3:0,2:0};
  summaryValues.forEach(value=>{if(gradeCounts[value]!==undefined) gradeCounts[value]++;});
  document.getElementById("semesterSummary").innerHTML=
    '<div class="summary-card"><span class="summary-label">Средний балл</span><strong>'+(summaryAverage===null?"—":summaryAverage.toFixed(2).replace(".",","))+'</strong></div>'+
    '<div class="summary-card"><span class="summary-label">Всего оценок</span><strong>'+summaryValues.length+'</strong></div>'+
    '<div class="summary-card good"><span class="summary-label">Пятёрки</span><strong>'+gradeCounts[5]+'</strong></div>'+
    '<div class="summary-card good"><span class="summary-label">Четвёрки</span><strong>'+gradeCounts[4]+'</strong></div>'+
    '<div class="summary-card mid"><span class="summary-label">Тройки</span><strong>'+gradeCounts[3]+'</strong></div>'+
    '<div class="summary-card bad"><span class="summary-label">Двойки</span><strong>'+gradeCounts[2]+'</strong></div>';
  const subjects=subjectNames.filter(name=>name.toLocaleLowerCase("ru").includes(query));
  document.getElementById("semester1").classList.toggle("active",selectedSemester===1);
  document.getElementById("semester2").classList.toggle("active",selectedSemester===2);
  const headerRow=document.createElement("tr");
  headerRow.appendChild(makeCell("th","Предмет","subject-col"));
  dates.forEach(dateValue=>{
    const date=new Date(dateValue+"T00:00:00");
    const th=makeCell("th");
    th.appendChild(makeCell("span",date.toLocaleDateString("ru-RU",{day:"2-digit",month:"2-digit"}),"day-number"));
    th.appendChild(makeCell("span",date.toLocaleDateString("ru-RU",{weekday:"short"}),"day-name"));
    headerRow.appendChild(th);
  });
  headerRow.appendChild(makeCell("th","Средний","avg-col"));
  head.appendChild(headerRow);
  let visibleCount=0;
  const allVisibleValues=[];
  subjects.forEach(subject=>{
    const rowGrades=semesterGrades.filter(item=>item.subject===subject);
    const tr=document.createElement("tr");
    tr.appendChild(makeCell("td",subject,"subject-col"));
    const subjectValues=[];
    dates.forEach(dateKey=>{
      const td=makeCell("td");
      const list=makeCell("div",undefined,"grade-list");
      rowGrades.filter(item=>item.date===dateKey).forEach(item=>{
        const grade=makeCell("span",String(item.value),"grade g"+item.value);
        if(item.comment) grade.title=item.comment;
        list.appendChild(grade);
        subjectValues.push(item.value);
        allVisibleValues.push(item.value);
        visibleCount++;
      });
      td.appendChild(list);tr.appendChild(td);
    });
    const avg=subjectValues.length ? subjectValues.reduce((a,b)=>a+b,0)/subjectValues.length : null;
    tr.appendChild(makeCell("td",avg===null?"—":avg.toFixed(2).replace(".",","),"avg-col average"));
    body.appendChild(tr);
  });
  const summary=document.createElement("tr");summary.className="summary-row";
  summary.appendChild(makeCell("td","Средний балл","subject-col"));
  dates.forEach(dateKey=>{
    const values=semesterGrades.filter(item=>item.date===dateKey && subjects.includes(item.subject)).map(item=>item.value);
    const avg=values.length ? values.reduce((a,b)=>a+b,0)/values.length : null;
    summary.appendChild(makeCell("td",avg===null?"—":avg.toFixed(2).replace(".",",")));
  });
  const overall=allVisibleValues.length ? allVisibleValues.reduce((a,b)=>a+b,0)/allVisibleValues.length : null;
  summary.appendChild(makeCell("td",overall===null?"—":overall.toFixed(2).replace(".",","),"avg-col"));
  body.appendChild(summary);
  if(dates.length===0){
    const tr=document.createElement("tr"),td=makeCell("td","За выбранный семестр оценок пока нет.","empty");
    td.colSpan=2;tr.appendChild(td);body.appendChild(tr);
  } else if(subjects.length===0){
    const tr=document.createElement("tr"),td=makeCell("td","Предмет не найден.","empty");td.colSpan=dates.length+2;tr.appendChild(td);body.appendChild(tr);
  }
  document.getElementById("gradesCount").textContent=range.label+" · Оценок: "+semesterGrades.length+" · В таблице показано: "+visibleCount;
}
document.getElementById("adminForm").addEventListener("submit",loginAdmin);
document.getElementById("familyForm").addEventListener("submit",loginFamily);
document.getElementById("searchInput").addEventListener("input",renderJournal);
document.getElementById("semester1").addEventListener("click",()=>{selectedSemester=1;renderJournal();});
document.getElementById("semester2").addEventListener("click",()=>{selectedSemester=2;renderJournal();});
document.getElementById("logoutButton").addEventListener("click",async()=>{
  localStorage.removeItem(FAMILY_TOKEN_KEY);
  try { await client.auth.signOut(); } catch(error) { console.error(error); }
  location.href="./index.html";
});
(async()=>{
  try {
    const sessionResult=await client.auth.getSession();
    if(sessionResult.error) throw sessionResult.error;
    const session=sessionResult.data.session;
    if(session && session.user.id===ADMIN_UID) {
      localStorage.removeItem(FAMILY_TOKEN_KEY);
      await loadAdminGrades();
      return;
    } else if(session) await client.auth.signOut();

    const savedFamilyToken=localStorage.getItem(FAMILY_TOKEN_KEY);
    if(savedFamilyToken) {
      try {
        await loadFamilyGrades(savedFamilyToken,false);
      } catch(error) {
        localStorage.removeItem(FAMILY_TOKEN_KEY);
        console.warn("Семейный доступ нужно подтвердить повторно:",error);
      }
    }
  } catch(error) {
    console.error("Не удалось восстановить вход:",error);
  }
  // Окно входа появляется только если ни администратор, ни семья не авторизованы.
  const overlay = document.getElementById("loginOverlay");
  if (overlay) overlay.style.display = "flex";
})();