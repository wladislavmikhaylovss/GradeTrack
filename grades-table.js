const SUPABASE_URL = "https://itbmhjaqhyvtgamtvwpq.supabase.co";
const SUPABASE_KEY = "sb_publishable_OLvtHlWWmCKV6kc-nER3jA_IGOYKP3E";
const FAMILY_FUNCTION_URL = SUPABASE_URL + "/functions/v1/hello-world";
const ADMIN_UID = "575f176f-0129-44bd-81bc-df918e04b255";
const client = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
const subjectNames = ["Информатика","Химия","Русский язык","Биология","Математика","Иностранный язык","История","Физика","География","Литература","Физическая культура","Обществознание","Основы безопасности и защиты Родины","Инженерный проект"];
let allGrades = [];

function showError(target, error) {
  document.getElementById(target).textContent = error && error.message ? error.message : "Не удалось загрузить оценки.";
}
function normalizeGrades(rows) {
  allGrades = (rows || []).map(item => ({date:item.date || "",subject:item.subject || "",value:Number(item.value),comment:item.comment || ""}));
  renderTable();
  document.getElementById("loginOverlay").remove();
}
async function loadAdminGrades() {
  const result = await client.from("grades").select("*").order("date",{ascending:false}).order("id",{ascending:false});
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
function formatDate(value) {
  if(!value) return "—";
  const parts=value.split("-");
  return parts.length===3 ? new Date(Number(parts[0]),Number(parts[1])-1,Number(parts[2])).toLocaleDateString("ru-RU") : value;
}
function renderTable() {
  const query=document.getElementById("searchInput").value.trim().toLocaleLowerCase("ru");
  const subject=document.getElementById("subjectFilter").value;
  const rows=allGrades.filter(item=>(!subject || item.subject===subject) && item.subject.toLocaleLowerCase("ru").includes(query))
    .sort((a,b)=>b.date.localeCompare(a.date));
  const body=document.getElementById("gradesTableBody");
  body.innerHTML="";
  if(rows.length===0) {
    const tr=document.createElement("tr"),td=document.createElement("td");
    td.colSpan=4;td.className="empty";td.textContent="Оценок по этому запросу нет.";tr.appendChild(td);body.appendChild(tr);
  } else rows.forEach(item=>{
    const tr=document.createElement("tr");
    const date=document.createElement("td");date.textContent=formatDate(item.date);
    const name=document.createElement("td");name.textContent=item.subject;
    const grade=document.createElement("td");grade.textContent=String(item.value);grade.className="grade g"+item.value;
    const comment=document.createElement("td");comment.textContent=item.comment || "—";
    tr.append(date,name,grade,comment);body.appendChild(tr);
  });
  document.getElementById("gradesCount").textContent="Показано оценок: "+rows.length+" из "+allGrades.length;
}
document.getElementById("adminForm").addEventListener("submit",loginAdmin);
document.getElementById("familyForm").addEventListener("submit",loginFamily);
document.getElementById("searchInput").addEventListener("input",renderTable);
document.getElementById("subjectFilter").addEventListener("change",renderTable);
subjectNames.forEach(name=>{const option=document.createElement("option");option.value=name;option.textContent=name;document.getElementById("subjectFilter").appendChild(option);});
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