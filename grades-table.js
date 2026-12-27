const SUPABASE_URL = "https://itbmhjaqhyvtgamtvwpq.supabase.co";
const SUPABASE_KEY = "sb_publishable_OLvtHlWWmCKV6kc-nER3jA_IGOYKP3E";
const FAMILY_FUNCTION_URL = SUPABASE_URL + "/functions/v1/hello-world";
const ADMIN_UID = "575f176f-0129-44bd-81bc-df918e04b255";
const client = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
const subjectNames = ["Информатика","Химия","Русский язык","Биология","Математика","Иностранный язык","История","Физика","География","Литература","Физическая культура","Обществознание","Основы безопасности и защиты Родины","Инженерный проект"];
let allGrades = [];
let selectedMonth = "";

function showError(target, error) {
  document.getElementById(target).textContent = error && error.message ? error.message : "Не удалось загрузить оценки.";
}
function normalizeGrades(rows) {
  allGrades = (rows || []).map(item => ({date:item.date || "",subject:item.subject || "",value:Number(item.value),comment:item.comment || ""}));
  const dates = allGrades.map(item => item.date).filter(Boolean).sort();
  const now = new Date();
  selectedMonth = dates.length ? dates[dates.length - 1].slice(0,7) : now.getFullYear()+"-"+String(now.getMonth()+1).padStart(2,"0");
  document.getElementById("monthPicker").value = selectedMonth;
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
async function loginFamily(event) {
  event.preventDefault();
  const button=document.getElementById("familyButton");
  button.disabled=true;button.textContent="Проверка кода...";
  try {
    const token=document.getElementById("familyToken").value.trim();
    const response=await fetch(FAMILY_FUNCTION_URL,{method:"POST",headers:{"Content-Type":"application/json","apikey":SUPABASE_KEY,"Authorization":"Bearer "+SUPABASE_KEY},body:JSON.stringify({token})});
    const result=await response.json();
    if(!response.ok) throw new Error(result.error || "Неверный семейный код.");
    if(!Array.isArray(result.grades)) throw new Error("Сервер вернул неверный формат данных.");
    normalizeGrades(result.grades);
  } catch(error) { showError("familyMessage",error); }
  finally { button.disabled=false;button.textContent="Войти для просмотра"; }
}
function formatMonth(value) {
  if(!value) return "";
  const [year,month]=value.split("-").map(Number);
  return new Date(year,month-1,1).toLocaleDateString("ru-RU",{month:"long",year:"numeric"});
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
  const [year,month]=selectedMonth.split("-").map(Number);
  const daysInMonth=new Date(year,month,0).getDate();
  const monthGrades=allGrades.filter(item=>item.date.startsWith(selectedMonth));
  const subjects=subjectNames.filter(name=>name.toLocaleLowerCase("ru").includes(query));
  const headerRow=document.createElement("tr");
  headerRow.appendChild(makeCell("th","Предмет","subject-col"));
  for(let day=1;day<=daysInMonth;day++){
    const date=new Date(year,month-1,day);
    const th=makeCell("th");
    const number=makeCell("span",String(day),"day-number");
    const weekday=makeCell("span",date.toLocaleDateString("ru-RU",{weekday:"short"}),"day-name");
    th.append(number,weekday);headerRow.appendChild(th);
  }
  headerRow.appendChild(makeCell("th","Средний","avg-col"));
  head.appendChild(headerRow);
  let visibleCount=0;
  const averagesByDay=Array.from({length:daysInMonth},()=>[]);
  const allVisibleValues=[];
  subjects.forEach(subject=>{
    const rowGrades=monthGrades.filter(item=>item.subject===subject);
    const tr=document.createElement("tr");
    tr.appendChild(makeCell("td",subject,"subject-col"));
    const subjectValues=[];
    for(let day=1;day<=daysInMonth;day++){
      const dateKey=selectedMonth+"-"+String(day).padStart(2,"0");
      const dayGrades=rowGrades.filter(item=>item.date===dateKey);
      const td=makeCell("td");
      const list=makeCell("div",undefined,"grade-list");
      dayGrades.forEach(item=>{
        const grade=makeCell("span",String(item.value),"grade g"+item.value);
        if(item.comment) grade.title=item.comment;
        list.appendChild(grade);
        subjectValues.push(item.value);
        averagesByDay[day-1].push(item.value);
        allVisibleValues.push(item.value);
        visibleCount++;
      });
      td.appendChild(list);tr.appendChild(td);
    }
    const avg=subjectValues.length ? subjectValues.reduce((a,b)=>a+b,0)/subjectValues.length : null;
    tr.appendChild(makeCell("td",avg===null?"—":avg.toFixed(2).replace(".",","),"avg-col average"));
    body.appendChild(tr);
  });
  const summary=document.createElement("tr");summary.className="summary-row";
  summary.appendChild(makeCell("td","Средний балл за день","subject-col"));
  averagesByDay.forEach(values=>{
    const avg=values.length ? values.reduce((a,b)=>a+b,0)/values.length : null;
    summary.appendChild(makeCell("td",avg===null?"—":avg.toFixed(1).replace(".",",")));
  });
  const overall=allVisibleValues.length ? allVisibleValues.reduce((a,b)=>a+b,0)/allVisibleValues.length : null;
  summary.appendChild(makeCell("td",overall===null?"—":overall.toFixed(2).replace(".",","),"avg-col"));
  body.appendChild(summary);
  if(subjects.length===0){
    const tr=document.createElement("tr"),td=makeCell("td","Предмет не найден.","empty");td.colSpan=daysInMonth+2;tr.appendChild(td);body.appendChild(tr);
  }
  document.getElementById("gradesCount").textContent="Оценок за "+formatMonth(selectedMonth)+": "+monthGrades.length+" · В таблице показано: "+visibleCount;
}
function changeMonth(offset) {
  const [year,month]=selectedMonth.split("-").map(Number);
  const date=new Date(year,month-1+offset,1);
  selectedMonth=date.getFullYear()+"-"+String(date.getMonth()+1).padStart(2,"0");
  document.getElementById("monthPicker").value=selectedMonth;
  renderJournal();
}
document.getElementById("adminForm").addEventListener("submit",loginAdmin);
document.getElementById("familyForm").addEventListener("submit",loginFamily);
document.getElementById("searchInput").addEventListener("input",renderJournal);
document.getElementById("monthPicker").addEventListener("change",event=>{
  if(event.target.value){selectedMonth=event.target.value;renderJournal();}
});
document.getElementById("prevMonth").addEventListener("click",()=>changeMonth(-1));
document.getElementById("nextMonth").addEventListener("click",()=>changeMonth(1));
document.getElementById("logoutButton").addEventListener("click",async()=>{
  try { await client.auth.signOut(); } catch(error) { console.error(error); }
  location.href="./index.html";
});
(async()=>{
  try {
    const sessionResult=await client.auth.getSession();
    if(sessionResult.error) throw sessionResult.error;
    const session=sessionResult.data.session;
    if(session && session.user.id===ADMIN_UID) await loadAdminGrades();
    else if(session) await client.auth.signOut();
  } catch(error) { console.error("Не удалось восстановить вход:",error); }
})();