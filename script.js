const API_URL="http://localhost:3000/api/analyze";
const HISTORY_KEY="safetext_v7_history";
const THEME_KEY="safetext_theme";
let history=[],currentType="auto";
const $=id=>document.getElementById(id);
const all=s=>document.querySelectorAll(s);

function loadHistory(){
 try{
  const data=JSON.parse(localStorage.getItem(HISTORY_KEY)||"[]");
  history=Array.isArray(data)?data:[];
 }catch{history=[]}
}
function saveHistory(){
 localStorage.setItem(HISTORY_KEY,JSON.stringify(history));
}
function escapeHTML(value){
 return String(value??"").replace(/[&<>"']/g,c=>({
  "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
 }[c]));
}
function showPage(name){
 all(".dashboard-section,.analyzer-section,.history-section,.about-section")
 .forEach(s=>s.classList.remove("section-active"));
 $(name)?.classList.add("section-active");
 all(".nav-item").forEach(a=>
  a.classList.toggle("active",a.getAttribute("href")==="#"+name));
 $("sidebar")?.classList.remove("open");
}
function themeLoad(){
 document.body.classList.toggle("light",localStorage.getItem(THEME_KEY)==="light");
}
function themeToggle(){
 const light=!document.body.classList.contains("light");
 localStorage.setItem(THEME_KEY,light?"light":"dark");
 themeLoad();
}
function updateCount(){
 if($("messageInput")&&$("charCount"))
 $("charCount").textContent=$("messageInput").value.length;
}
function getType(message){
 if(currentType!=="auto")return currentType;
 if(/https?:\/\/|www\./i.test(message))return "url";
 if(/@|subject:|dear customer/i.test(message))return "email";
 if(/\b(otp|sms|mobile)\b/i.test(message))return "sms";
 return "text";
}
function setItems(id,items){
 const el=$(id);
 if(!el)return;
 el.innerHTML=(Array.isArray(items)?items:[])
 .map(x=>`<li>${escapeHTML(x)}</li>`).join("")
 ||"<li>No specific indicators found.</li>";
}
function displayResult(data){
 const level=String(data.riskLevel||"LOW").toLowerCase();
 const valid=["high","medium","low"].includes(level)?level:"low";
 const score=Math.max(0,Math.min(100,Number(data.riskScore)||0));
 const result=$("result"),badge=$("riskBadge");
 result?.classList.remove("hidden");
 if(!result||!badge)return;
 result.className="result-card risk-"+valid;
 badge.className="risk-badge "+valid;
 void badge.offsetWidth;
 badge.textContent=valid.toUpperCase()+" RISK";
 $("riskTitle").textContent=valid.toUpperCase()+" INDICATED RISK";
 $("riskDescription").textContent=data.summary||"Analysis completed.";
 $("riskScore").textContent=score+"/100";
 $("scoreBar").style.width=score+"%";
 $("scoreBar").style.background={
  high:"#ef4444",medium:"#f59e0b",low:"#22c55e"
 }[valid];
 $("resultIcon").textContent={
  high:"⚠️",medium:"⚡",low:"🛡️"
 }[valid];
 setItems("riskReasons",data.reasons);
 const advice=$("riskAdvice");
 if(advice){
  advice.innerHTML=(Array.isArray(data.recommendations)?data.recommendations:[])
  .map(x=>`<p>✓ ${escapeHTML(x)}</p>`).join("")
  ||"<p>Stay cautious and verify the sender.</p>";
 }
 result.scrollIntoView({behavior:"smooth",block:"nearest"});
}
function updateDashboard(){
 const count={HIGH:0,MEDIUM:0,LOW:0};
 history.forEach(h=>{
  if(count[h.riskLevel]!==undefined)count[h.riskLevel]++;
 });
 $("totalAnalyses").textContent=history.length;
 $("highCount").textContent=count.HIGH;
 $("mediumCount").textContent=count.MEDIUM;
 $("lowCount").textContent=count.LOW;
}
function renderHistory(){
 const body=$("historyBody");
 if(!body)return;
 const query=($("historySearch").value||"").toLowerCase();
 const filter=($("historyFilter").value||"ALL").toUpperCase();
 const rows=history.filter(h=>
  (filter==="ALL"||h.riskLevel===filter)&&
  String(h.message||"").toLowerCase().includes(query));
 body.innerHTML=rows.map(h=>`
 <tr>
  <td><span class="history-risk ${String(h.riskLevel).toLowerCase()}">${escapeHTML(h.riskLevel)}</span></td>
  <td>${Number(h.riskScore)||0}/100</td>
  <td>${escapeHTML(h.date||"")}</td>
  <td><button class="table-action" data-id="${escapeHTML(h.id)}">View</button></td>
 </tr>`).join("")||
 '<tr><td colspan="4" class="empty-history">No analysis history found.</td></tr>';
}
function addHistory(data,message){
 const item={
  id:String(Date.now())+Math.random().toString(16).slice(2),
  message,
  riskLevel:String(data.riskLevel||"LOW").toUpperCase(),
  riskScore:Number(data.riskScore)||0,
  date:new Date().toLocaleString(),
  summary:data.summary||"",
  reasons:data.reasons||[],
  recommendations:data.recommendations||[]
 };
 history.unshift(item);
 history=history.slice(0,100);
 saveHistory();
 renderHistory();
 updateDashboard();
}
async function analyzeMessage(){
 const message=$("messageInput").value.trim();
 if(!message){alert("Please enter a message first.");return}
 const button=$("analyzeBtn"),loader=$("loadingIndicator");
 button.disabled=true;
 loader.classList.remove("hidden");
 $("result").classList.add("hidden");
 try{
  const response=await fetch(API_URL,{
   method:"POST",
   headers:{"Content-Type":"application/json"},
   body:JSON.stringify({
    message,
    messageType:getType(message)
   })
  });
  const data=await response.json();
  if(!response.ok)throw new Error(data.error||"Server error");
  if(!data.riskLevel)throw new Error("Invalid analysis response");
  displayResult(data);
  addHistory(data,message);
 }catch(error){
  alert("Analysis failed: "+error.message+
  "\n\nCheck that the backend is running on port 3000.");
 }finally{
  button.disabled=false;
  loader.classList.add("hidden");
 }
}
function clearInput(){
 $("messageInput").value="";
 updateCount();
 $("result").classList.add("hidden");
}
function openHistory(id){
 const item=history.find(h=>h.id===id);
 if(!item)return;
 $("modalDetails").innerHTML=`
 <p><b>Risk:</b> ${escapeHTML(item.riskLevel)}</p>
 <p><b>Score:</b> ${Number(item.riskScore)||0}/100</p>
 <p><b>Date:</b> ${escapeHTML(item.date)}</p>
 <p><b>Message:</b></p>
 <p>${escapeHTML(item.message)}</p>
 <p><b>Summary:</b> ${escapeHTML(item.summary)}</p>
 <p><b>Detected indicators:</b></p>
 <ul>${(item.reasons||[]).map(x=>`<li>${escapeHTML(x)}</li>`).join("")}</ul>
 <p><b>Recommendations:</b></p>
 <ul>${(item.recommendations||[]).map(x=>`<li>${escapeHTML(x)}</li>`).join("")}</ul>`;
 $("historyModal").classList.remove("hidden");
}
function reportText(){
 return [
 "SAFETEXT SECURITY REPORT",
 "Risk: "+$("riskBadge").textContent,
 "Score: "+$("riskScore").textContent,
 "Summary: "+$("riskDescription").textContent,
 "Detected indicators:",
 $("riskReasons").innerText,
 "Recommendations:",
 $("riskAdvice").innerText,
 "Risk scores are indicators, not probabilities."
 ].join("\n");
}
async function copyReport(){
 try{
  await navigator.clipboard.writeText(reportText());
  alert("Security report copied.");
 }catch{alert("Copy is unavailable in this browser.");}
}
function downloadReport(){
 const file=new Blob([reportText()],{type:"text/plain"});
 const url=URL.createObjectURL(file);
 const link=document.createElement("a");
 link.href=url;
 link.download="SafeText-Report.txt";
 link.click();
 URL.revokeObjectURL(url);
}
function startShieldAnimation(){
 const splash=document.createElement("div");
 splash.className="splash-screen";
 splash.innerHTML=`
 <div class="splash-shield">🛡️</div>
 <div class="splash-title">SAFETEXT</div>
 <div class="splash-line"></div>`;
 document.body.appendChild(splash);
 setTimeout(()=>splash.classList.add("done"),1900);
 setTimeout(()=>splash.remove(),2600);
}
document.addEventListener("DOMContentLoaded",()=>{
 startShieldAnimation();
 loadHistory();
 themeLoad();
 updateDashboard();
 renderHistory();
 showPage("dashboard");
 updateCount();

 $("messageInput").addEventListener("input",updateCount);
 $("analyzeBtn").addEventListener("click",analyzeMessage);
 $("clearBtn").addEventListener("click",clearInput);
 $("resetBtn").addEventListener("click",clearInput);
 $("themeButton").addEventListener("click",themeToggle);
 $("menuButton").addEventListener("click",()=>$("sidebar").classList.toggle("open"));

 $("historySearch").addEventListener("input",renderHistory);
 $("historyFilter").addEventListener("change",renderHistory);

 $("clearHistoryBtn").addEventListener("click",()=>{
  if(confirm("Delete all analysis history?")){
   history=[];
   saveHistory();
   renderHistory();
   updateDashboard();
  }
 });
 $("historyBody").addEventListener("click",e=>{
  const button=e.target.closest("[data-id]");
  if(button)openHistory(button.dataset.id);
 });
 $("closeModal").addEventListener("click",()=>
  $("historyModal").classList.add("hidden"));
 $("historyModal").addEventListener("click",e=>{
  if(e.target.id==="historyModal")
  $("historyModal").classList.add("hidden");
 });
 $("copyReportBtn").addEventListener("click",copyReport);
 $("downloadReportBtn").addEventListener("click",downloadReport);

 all(".nav-item").forEach(link=>link.addEventListener("click",e=>{
  e.preventDefault();
  showPage(link.getAttribute("href").slice(1));
 }));
 all(".type-tab").forEach(tab=>tab.addEventListener("click",()=>{
  all(".type-tab").forEach(t=>t.classList.remove("active"));
  tab.classList.add("active");
  currentType=tab.dataset.type||"auto";
 }));
});