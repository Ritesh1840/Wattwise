import {calculateBill,money,num} from "./tariff-engine.js";
import {applianceUnits,householdUnits,validateAppliance} from "./calculator.js";
import {renderAppliances} from "./appliances.js";
import {renderDonut,renderMonthly,renderRanking} from "./charts.js";
import {recommendation,recommendations} from "./recommendations.js";
import {renderScenario,renderSliders} from "./scenarios.js";
import {loadState,saveState,loadTheme,saveTheme} from "./storage.js";
import {currentUser,logout,isConfigured} from "./firebase/auth.js";
import {loadUserData,saveUserData,saveBill,listBills,removeBill,saveProfileName,deleteAccountData,sendFeedback,loadTariffs,isAdmin,saveTariff,deleteTariff,saveProfilePhoto,createShare,listShares,deleteShare} from "./firebase/firestore.js";
import {updateName,sendVerification,reauth,removeAccount,authMessage} from "./firebase/auth.js";

const $=id=>document.getElementById(id);
const uid=()=>`a${Date.now().toString(36)}${Math.random().toString(36).slice(2,6)}`;
let households=[],activeHid="",photoData="",isAdminUser=false,remoteTariffs=[],budget={amount:0,maxUnits:0,targetUnits:0},user=null,cloudTheme=null,syncTimer,tariffs=[],profiles={},appliances=[],selectedTariff,days=30,profile="Medium Family",scenarioHours={},savedScenarios=[],activePage="calculator",season="custom",editing=null;
const colors=["#0b9b70","#4389d7","#e7b949","#9274d5","#e27e63"];
const defaultTips=[
 ["AC","wind","Set AC to a moderate temperature","A moderate setpoint can reduce compressor workload. Keep doors and windows closed while cooling.","Varies","Easy"],
 ["AC","fan","Use a fan with your AC","Air circulation can improve comfort and may let you use a slightly higher AC setpoint.","Varies","Easy"],
 ["AC","sun","Block direct sunlight","Curtains or blinds can reduce heat entering rooms during peak sunshine.","Varies","Easy"],
 ["Lighting","lightbulb","Switch to LED lighting","LEDs generally use substantially less electricity than incandescent bulbs for similar light output.","Depends on bulbs replaced","Easy"],
 ["Lighting","sunrise","Use daylight when possible","Open curtains during the day and switch off lights in naturally bright rooms.","Depends on routine","Easy"],
 ["Kitchen","chef-hat","Use appliances efficiently","Run full loads in dishwashers or washing machines where practical.","Varies","Moderate"],
 ["Kitchen","cooking-pot","Match cookware to burner size","Using a suitably sized pan can reduce wasted heat during cooking.","Varies","Easy"],
 ["Refrigeration","refrigerator","Keep refrigerator airflow clear","Leave space around the appliance and avoid frequent, prolonged door opening.","Varies","Easy"],
 ["Refrigeration","thermometer","Set sensible cooling levels","Avoid setting the refrigerator colder than needed; follow the manufacturer's guidance.","Varies","Easy"],
 ["Electronics","monitor","Enable power-saving settings","Use sleep modes and lower screen brightness where comfortable.","Varies","Easy"],
 ["Electronics","power","Switch off standby devices","Turn off devices and chargers when not needed, where safe and practical.","Varies","Easy"],
 ["Habits","house","Build a switch-off routine","Check unused rooms before leaving and turn off unnecessary lights and fans.","Varies","Easy"]
];
async function init(){
 const [t,p,base]=await Promise.all([fetch("./data/tariffs.json").then(r=>r.json()),fetch("./data/household-profiles.json").then(r=>r.json()),fetch("./data/appliances.json").then(r=>r.json())]);
 tariffs=t.tariffs;profiles=p;
 if(isConfigured){user=await currentUser();if(!user){location.replace("login.html");return}}
 let saved=null;if(user)await mergeRemoteTariffs();
 if(user){try{const c=await loadUserData(user);if(c){const st=c.settings;cloudTheme=st.theme;households=c.households;photoData=c.photoData;const h=households.find(x=>x.id===st.activeHousehold)||households[0];activeHid=h?h.id:"";saved={appliances:h?h.appliances:[],scenarios:h?h.scenarios:[],tariffId:st.preferredState,days:st.billingDays,profile:(h&&h.type)||st.profile,season:st.season};if(st.budget)budget=st.budget}$("syncState").textContent="Synced"}catch(e){console.error(e);$("syncState").textContent="Offline";toast("Could not load your saved data. Check your connection.")}}
 else{saved=loadState();toast("Firebase is not configured — changes stay in this browser only.")}
 if(saved){appliances=saved.appliances||[];profile=saved.profile||profile;selectedTariff=tariffs.find(x=>x.id===saved.tariffId)||tariffs[0];days=saved.days||30;savedScenarios=saved.scenarios||[];season=saved.season||"custom"}
 else{appliances=(profiles[profile]||base).map(a=>({...a,id:uid()}));selectedTariff=tariffs[0]}
 populateControls();restoreFromUrl();$("profileSelect").value=profile;$("stateSelect").value=selectedTariff.id;$("billingDays").value=days;$("seasonSelect").value=season;applyTheme(cloudTheme||loadTheme());bindEvents();renderAll();
}
function populateControls(){
 $("profileSelect").innerHTML=Object.keys(profiles).map(x=>`<option>${x}</option>`).join("")+`<option>Custom Household</option>`;
 $("profileSelect").value=profile;
 $("stateSelect").innerHTML=tariffs.map(t=>`<option value="${t.id}">${esc(t.state)} — ${statusLabel(t)}</option>`).join("");$("stateSelect").value=selectedTariff.id;
 $("billingDays").value=days;$("seasonSelect").value=season;
}
function persist(){
 syncActive();
 const s={appliances,profile,tariffId:selectedTariff.id,days,scenarios:savedScenarios,season,budget,households,activeHid};
 if(!user){saveState(s);return}
 $("syncState").textContent="Saving…";clearTimeout(syncTimer);
 syncTimer=setTimeout(()=>saveUserData(user.uid,s,document.documentElement.dataset.theme).then(()=>$("syncState").textContent="Synced").catch(e=>{console.error(e);$("syncState").textContent="Not saved";toast("Changes could not be saved. Check your connection.")}),800);
}
function renderAll(){
 const units=householdUnits(appliances,days),bill=calculateBill(units,selectedTariff);
 $("billTotal").textContent=money(bill.total);$("totalUnits").innerHTML=`${num(units)} <small>kWh</small>`;$("fixedTotal").textContent=money(bill.fixed);$("dailyUnits").textContent=`${num(units/days)} units / day`;$("dailyCost").textContent=money(bill.total/days);$("dutyTotal").textContent=`Duty ${money(bill.duty)}`;$("billState").textContent=selectedTariff.state+" demo tariff";
 renderAppliances(appliances,days,openEdit,removeAppliance,changeHours);
 renderDonut(appliances,days,selectedTariff);renderMonthly(units,bill.total);renderRanking(appliances,days,selectedTariff);
 $("smartRecommendation").textContent=recommendation(appliances,days);
 renderBreakdown(bill,units);renderScenarioPage();renderTips();persist();icons();
}
function renderBreakdown(bill,units){
 $("breakdownTotal").textContent=money(bill.total);$("billMeta").textContent=`${num(units)} units · ${days}-day billing period · ${selectedTariff.discom}`;
 $("slabRows").innerHTML=bill.slabs.map((s,i)=>`<div class="slab-row"><i class="slab-color" style="background:${colors[i%colors.length]}"></i><div class="slab-info"><strong>${s.lower+1}–${s.upper===Infinity?"Above":s.upper} units</strong><small>${num(s.units)} units × ${money(s.rate)} / unit</small></div><div class="slab-cost">${money(s.cost)}<small>${units?Math.round(s.units/units*100):0}% of units</small></div></div>`).join("");
 const totalUnits=bill.slabs.reduce((s,x)=>s+x.units,0)||1;
 $("slabBar").innerHTML=bill.slabs.map((s,i)=>`<span class="slab-segment" title="${num(s.units)} units · ${money(s.cost)}" style="width:${s.units/totalUnits*100}%;background:${colors[i%colors.length]}"></span>`).join("");
 $("slabAxis").innerHTML=`<span>0 units</span><span>${num(units)} units consumed</span>`;
 const next=selectedTariff.slabs.find(s=>s.upto!==null&&units<s.upto);
 $("thresholdNote").textContent=units===0?"No appliance consumption entered yet.":next?`You are using ${num(units)} units. ${num(next.upper-units)} more units would take you to the next slab threshold (${next.upper} units).`:`Your consumption is in the highest configured slab.`;
 const charges=[["Energy charges",bill.energy],["Fixed monthly charge",bill.fixed],...(selectedTariff.otherCharges||[]).map(c=>[c.name,c.amount]),[`Electricity duty (${bill.dutyRate}% ${bill.dutyType==="percent_total"?"of subtotal":"of energy"})`,bill.duty]];
 $("chargeRows").innerHTML=charges.map(([n,v])=>`<div class="charge-row"><span>${n}</span><strong>${money(v)}</strong></div>`).join("");$("chargeGrandTotal").textContent=money(bill.total);
}
function renderScenarioPage(){
 renderSliders(appliances,scenarioHours,()=>{const result=renderScenario(appliances,scenarioHours,days,selectedTariff);updateSliderImpacts(result);persist()});
 const result=renderScenario(appliances,scenarioHours,days,selectedTariff);updateSliderImpacts(result);
 $("savedScenarios").innerHTML=savedScenarios.length?savedScenarios.map((s,i)=>`<div class="saved-item"><div><strong>${esc(s.name)}</strong><br><span>${money(s.total)} · ${num(s.units)} kWh</span></div><button data-load-scenario="${i}">Load</button><button data-delete-scenario="${i}">×</button></div>`).join(""):'<div class="empty-state">Your saved experiments will appear here.</div>';
 $("savedScenarios").querySelectorAll("[data-load-scenario]").forEach(b=>b.onclick=()=>{scenarioHours={...savedScenarios[+b.dataset.loadScenario].hours};renderScenarioPage();toast("Scenario loaded")});
 $("savedScenarios").querySelectorAll("[data-delete-scenario]").forEach(b=>b.onclick=()=>{savedScenarios.splice(+b.dataset.deleteScenario,1);renderScenarioPage();persist()});
}
function updateSliderImpacts(result){
 appliances.forEach(a=>{const el=$(`impact-${a.id}`);if(!el)return;const before=a.watts*a.qty*a.hours/1000*days,after=a.watts*a.qty*(scenarioHours[a.id]??a.hours)/1000*days;el.textContent=`${num(before-after)} kWh change`});
}
function renderTips(filter="All"){
 renderExtras();
 const recs=recommendations(appliances,days,selectedTariff);
 $("recList").innerHTML=recs.length?recs.map(r=>`<article class="tip-card"><h3>${esc(r.title)}</h3><p>${esc(r.why)}</p><p><strong>Action:</strong> ${esc(r.action)}</p><div class="tip-meta"><span class="tip-saving">${r.saving>0?`Est. saving ${money(r.saving)}/month`:"Saving varies"}</span><span class="difficulty">${r.difficulty}</span></div></article>`).join(""):'<div class="empty-state">Add appliances with daily hours to get recommendations.</div>';
 $("tipsGrid").innerHTML=defaultTips.filter(t=>filter==="All"||t[0]===filter).map(t=>`<article class="tip-card"><div class="tip-icon"><i data-lucide="${t[1]}"></i></div><h3>${t[2]}</h3><p>${t[3]}</p><div class="tip-meta"><span class="tip-saving">Potential: ${t[4]}</span><span class="difficulty">${t[5]}</span></div></article>`).join("");icons();
 $("seasonTitle").textContent=season==="winter"?"Winter energy guide":"Summer energy guide";$("seasonDescription").textContent=season==="winter"?"Adjust seasonal appliance use and make the most of natural light.":"Stay comfortable while keeping cooling costs in check.";$("applySeason").textContent=`Apply ${season==="winter"?"winter":"summer"} preset`;
}
function changeHours(id,h){const a=appliances.find(x=>x.id===id);if(a){a.hours=h;if(season!=="custom")season="custom";$("seasonSelect").value=season;renderAll()}}
function openEdit(id){editing=appliances.find(x=>x.id===id);$("modalTitle").textContent="Edit appliance";$("editId").value=id;$("applianceName").value=editing.name;$("applianceWatts").value=editing.watts;$("applianceQty").value=editing.qty;$("applianceHours").value=editing.hours;$("applianceIcon").value=editing.icon||"zap";$("formError").textContent="";$("applianceModal").classList.remove("hidden")}
function openAdd() {editing=null;$("modalTitle").textContent="Add an appliance";$("editId").value="";$("applianceForm").reset();$("applianceQty").value=1;$("applianceHours").value=1;$("applianceIcon").value="zap";$("formError").textContent="";$("applianceModal").classList.remove("hidden")}
function closeModal(){$("applianceModal").classList.add("hidden")}
function removeAppliance(id){if(!confirm("Remove this appliance from your household?"))return;appliances=appliances.filter(a=>a.id!==id);delete scenarioHours[id];renderAll();toast("Appliance removed")}
function bindEvents(){
 document.querySelectorAll(".nav-link").forEach(b=>b.onclick=()=>navigate(b.dataset.page));
 document.querySelectorAll("[data-goto]").forEach(b=>b.onclick=()=>navigate(b.dataset.goto));
 $("menuBtn").onclick=()=>$("sidebar").classList.toggle("open");
 $("profileSelect").onchange=e=>{const value=e.target.value;if(value==="Custom Household"){profile=value;toast("Custom household selected — edit or add appliances");persist();return}if(!confirm("Replace your current appliance list with this profile? Your current custom appliance values will be replaced.")){e.target.value=profile;return}profile=value;appliances=profiles[profile].map(a=>({...a,id:uid()}));scenarioHours={};season="custom";$("seasonSelect").value=season;renderAll()};
 $("stateSelect").onchange=e=>{selectedTariff=tariffs.find(t=>t.id===e.target.value);renderAll()};
 $("billingDays").onchange=e=>{days=Number(e.target.value);renderAll()};
 $("seasonSelect").onchange=e=>{const next=e.target.value;if(next==="custom"){season=next;persist();return}if(!confirm(`Apply the ${next} preset? This will change appliance usage hours.`)){e.target.value=season;return}applySeason(next)};
 $("addApplianceBtn").onclick=openAdd;$("closeModal").onclick=closeModal;$("cancelModal").onclick=closeModal;
 $("applianceModal").onclick=e=>{if(e.target===$("applianceModal"))closeModal()};
 $("applianceForm").onsubmit=e=>{e.preventDefault();const a={id:$("editId").value||uid(),name:$("applianceName").value.trim(),watts:Number($("applianceWatts").value),qty:Number($("applianceQty").value),hours:Number($("applianceHours").value),icon:$("applianceIcon").value};const error=validateAppliance(a);if(error){$("formError").textContent=error;return}if($("editId").value){appliances=appliances.map(x=>x.id===a.id?a:x)}else{appliances.push(a);profile="Custom Household";$("profileSelect").value=profile}closeModal();renderAll();toast("Appliance saved")};
 $("restoreProfile").onclick=()=>{if(!profiles[profile]){toast("Choose a household profile to restore defaults");return}if(confirm("Restore the selected profile's default appliances?")){appliances=profiles[profile].map(a=>({...a,id:uid()}));scenarioHours={};renderAll();toast("Profile defaults restored")}};
 $("calcToggle").onclick=()=>{const open=$("calcDetails").classList.toggle("hidden");$("calcToggle").setAttribute("aria-expanded",String(!open))};
 $("printBill").onclick=()=>window.print();
 $("resetScenario").onclick=()=>{scenarioHours={};renderScenarioPage();toast("Scenario reset")};
 $("saveScenario").onclick=()=>{const name=prompt("Name this scenario (e.g. Weekday savings):");if(!name?.trim())return;const r=renderScenario(appliances,scenarioHours,days,selectedTariff);savedScenarios.push({name:name.trim().slice(0,32),hours:{...scenarioHours},units:r.newUnits,total:r.next.total});renderScenarioPage();persist();toast("Scenario saved")};
 $("compareScenario").onclick=showCompare;$("closeCompare").onclick=()=>$("comparePanel").classList.add("hidden");
 $("tipFilters").querySelectorAll("button").forEach(b=>b.onclick=()=>{document.querySelectorAll(".filter-chip").forEach(x=>x.classList.remove("active"));b.classList.add("active");renderTips(b.dataset.filter)});
 $("applySeason").onclick=()=>{const next=season==="winter"?"winter":"summer";if(confirm(`Apply the ${next} preset to your appliances? Current hours will be replaced.`))applySeason(next)};
 $("themeBtn").onclick=()=>{applyTheme(document.documentElement.dataset.theme==="dark"?"light":"dark");persist()};
 $("logoutBtn").onclick=async()=>{if(!confirm("Sign out of WattWise?"))return;if(user){clearTimeout(syncTimer);await logout()}location.replace("index.html")};
 $("shareBtn").onclick=shareConfig;bindExtras();bindMore();bindMore2();
}
function applySeason(s){
 season=s;
 const factors=s==="summer"?{"Air Conditioner":1.25,"Ceiling Fan":1.2,"Water Heater":.65,"Refrigerator":1.05}:{"Air Conditioner":.15,"Ceiling Fan":.7,"Water Heater":1.25,"LED Bulb":1.05};
 appliances=appliances.map(a=>({...a,hours:Math.max(0,Math.min(24,Math.round(a.hours*(factors[a.name]??1)*4)/4))}));
 $("seasonSelect").value=season;renderAll();toast(`${s[0].toUpperCase()+s.slice(1)} preset applied`);
}
function showCompare(){
 if(savedScenarios.length<1){toast("Save at least one scenario to compare");return}
 $("comparePanel").classList.remove("hidden");
 const current=calculateBill(householdUnits(appliances,days),selectedTariff);
 $("compareContent").innerHTML=`<table class="compare-table"><thead><tr><th>Scenario</th><th>Units</th><th>Bill</th><th>vs current</th></tr></thead><tbody><tr><td>Current</td><td>${num(householdUnits(appliances,days))}</td><td>${money(current.total)}</td><td>—</td></tr>${savedScenarios.map(s=>`<tr><td>${esc(s.name)}</td><td>${num(s.units)}</td><td>${money(s.total)}</td><td>${money(current.total-s.total)}</td></tr>`).join("")}</tbody></table>`;
}
function navigate(page){
 activePage=page;document.querySelectorAll(".page").forEach(p=>p.classList.toggle("active",p.id===`page-${page}`));document.querySelectorAll(".nav-link").forEach(b=>b.classList.toggle("active",b.dataset.page===page));
 const titles={calculator:"Overview",breakdown:"Bill breakdown",simulator:"What-if simulator",tips:"Energy-saving tips",history:"Bill history",profile:"Profile & settings",admin:"Tariff management",compare:"Actual vs estimated",budget:"Budget & alerts",help:"Help & about"};if(page==="history")loadBills();if(page==="profile")renderProfile();if(page==="budget")renderBudget();if(page==="admin")renderTariffAdmin();if(page==="compare")renderCompare();$("crumbTitle").textContent=titles[page]||"Overview";$("sidebar").classList.remove("open");window.scrollTo({top:0,behavior:"smooth"});
}
function applyTheme(theme){document.documentElement.dataset.theme=theme;saveTheme(theme);$("themeBtn").innerHTML=theme==="dark"?'<i data-lucide="sun"></i>':'<i data-lucide="moon"></i>';icons()}
function shareConfig(){
 const payload={a:appliances.map(({name,watts,qty,hours,icon})=>({name,watts,qty,hours,icon})),t:selectedTariff.id,d:days,p:profile,s:season};
 const encoded=btoa(unescape(encodeURIComponent(JSON.stringify(payload))));const url=new URL(location.href);url.hash=`w=${encoded}`;
 navigator.clipboard?.writeText(url.toString()).then(()=>toast("Shareable link copied")).catch(()=>{prompt("Copy this shareable link:",url.toString())});
}
function restoreFromUrl(){
 const match=location.hash.match(/(?:^#|&)w=([^&]+)/);if(!match)return;
 try{const data=JSON.parse(decodeURIComponent(escape(atob(match[1]))));if(Array.isArray(data.a)&&data.a.length<60){appliances=data.a.map(a=>({...a,id:uid()}));profile=data.p||"Custom Household";selectedTariff=tariffs.find(t=>t.id===data.t)||selectedTariff;days=[28,30,31].includes(data.d)?data.d:30;season=data.s||"custom"}}catch{toast("The shared configuration link could not be read")}
}

let bills=[],histChart;
const monthLabel=m=>{const[y,mo]=String(m).split("-");return new Date(y,mo-1).toLocaleString("en-IN",{month:"short",year:"numeric"})};
function billSnapshot(){
 const units=householdUnits(appliances,days),b=calculateBill(units,selectedTariff),t=selectedTariff;
 return{billingMonth:$("billMonth").value,totalUnits:+units.toFixed(2),energyCharges:b.energy,fixedCharges:b.fixed,additionalCharges:b.other,electricityDuty:b.duty,estimatedTotal:b.total,tariffId:t.id,days,
  slabs:b.slabs.map(s=>({lower:s.lower,upper:s.upper===Infinity?null:s.upper,units:s.units,rate:s.rate,cost:s.cost})),
  tariff:{state:t.state,discom:t.discom||"",fixedCharge:t.fixedCharge,duty:t.duty,otherCharges:t.otherCharges||[],slabs:t.slabs,status:"Demonstration data, not an official tariff"},
  appliances:appliances.map(({name,watts,qty,hours})=>({name,watts,qty,hours}))};
}
async function onSaveBill(e){
 const btn=e.currentTarget;
 if(!user)return toast("Sign in with Firebase configured to save bills.");
 if(!$("billMonth").value)return toast("Choose the billing month first.");
 if(!appliances.length)return toast("Add appliances before saving a bill.");
 btn.disabled=true;
 try{await saveBill(user.uid,billSnapshot());toast("Bill saved to your history")}catch(err){console.error(err);toast("Could not save the bill. Check your connection.")}finally{btn.disabled=false}
}
async function loadBills(){
 if(!user){bills=[];renderHistory();return}
 try{bills=await listBills(user.uid);shares=await listShares(user.uid)}catch(err){console.error(err);toast("Could not load bill history.")}
 renderHistory();
}
const estBills=()=>bills.filter(b=>b.kind!=="actual"),actBills=()=>bills.filter(b=>b.kind==="actual");
function renderHistory(){
 const f=$("histFilter").value,list=estBills().filter(b=>!f||b.billingMonth===f);
 const cur=calculateBill(householdUnits(appliances,days),selectedTariff).total;
 $("histList").innerHTML=!user?'<div class="empty-state">Bill history needs a signed-in account with Firebase configured.</div>':list.length?list.map(b=>{const d=cur-b.estimatedTotal;return `<details class="hist-item"><summary><strong>${esc(monthLabel(b.billingMonth))}</strong><span>${num(b.totalUnits)} kWh</span><span>${money(b.estimatedTotal)}</span></summary><div class="hist-body"><p class="fine-print">${esc(b.tariff.state)} · ${esc(b.tariff.status)} · ${b.days} days</p>${b.slabs.map(s=>`<div class="charge-row"><span>${s.lower+1}–${s.upper==null?"Above":s.upper} units: ${num(s.units)} × ₹${num(s.rate)}</span><strong>${money(s.cost)}</strong></div>`).join("")}<div class="charge-row"><span>Fixed + other charges</span><strong>${money(b.fixedCharges+b.additionalCharges)}</strong></div><div class="charge-row"><span>Electricity duty</span><strong>${money(b.electricityDuty)}</strong></div><p>Your current estimate is ${money(cur)}, ${money(Math.abs(d))} ${d>=0?"higher":"lower"} than this bill.</p><div class="row-actions"><button class="outline-btn" data-print="${b.id}">Print / save as PDF</button><button class="outline-btn" data-share="${b.id}">Share link</button><button class="outline-btn" data-del="${b.id}">Delete</button></div></div></details>`}).join(""):'<div class="empty-state">No saved bills'+(f?" for this month":"")+'. Save one from Bill breakdown.</div>';
 drawHistory(list);drawForecast();renderCompare();renderAlerts();renderShares();
}
function drawHistory(list){
 const rows=[...list].sort((a,b)=>a.billingMonth.localeCompare(b.billingMonth));
 $("histEmpty").classList.toggle("hidden",rows.length>0);$("histChart").parentElement.classList.toggle("hidden",!rows.length);
 histChart?.destroy();if(!rows.length||!window.Chart)return;
 const css=getComputedStyle(document.documentElement),g=css.getPropertyValue("--green").trim(),bl=css.getPropertyValue("--blue").trim(),mu=css.getPropertyValue("--muted").trim();
 histChart=new Chart($("histChart"),{data:{labels:rows.map(r=>monthLabel(r.billingMonth)),datasets:[{type:"bar",label:"Units (kWh)",data:rows.map(r=>r.totalUnits),backgroundColor:g,yAxisID:"y"},{type:"line",label:"Estimated bill (₹)",data:rows.map(r=>Math.round(r.estimatedTotal)),borderColor:bl,backgroundColor:bl,yAxisID:"y1"}]},options:{responsive:true,maintainAspectRatio:false,scales:{x:{ticks:{color:mu}},y:{ticks:{color:mu},title:{display:true,text:"kWh",color:mu}},y1:{position:"right",grid:{drawOnChartArea:false},ticks:{color:mu},title:{display:true,text:"₹",color:mu}}},plugins:{legend:{labels:{color:mu}}}}});
}
function drawForecast(){
 const last=[...estBills()].sort((a,b)=>b.billingMonth.localeCompare(a.billingMonth)).slice(0,3);
 $("forecast").innerHTML=last.length<2?'<div class="empty-state">Save at least two bills to see a forecast.</div>':`<div class="metric-value">${money(last.reduce((s,b)=>s+b.estimatedTotal,0)/last.length)}</div><p>${num(last.reduce((s,b)=>s+b.totalUnits,0)/last.length)} kWh expected</p><p class="fine-print">Estimate only: the average of your last ${last.length} saved bills. It is not a guaranteed future bill.</p>`;
}
function printSavedBill(b){
 const w=window.open("","_blank");if(!w)return toast("Allow pop-ups to print this bill.");
 const rows=b.slabs.map(s=>`<tr><td>${s.lower+1}–${s.upper==null?"Above":s.upper} units</td><td>${num(s.units)} × ₹${num(s.rate)}</td><td>${money(s.cost)}</td></tr>`).join("");
 w.document.write(`<!doctype html><title>WattWise bill ${esc(b.billingMonth)}</title><style>body{font:14px system-ui;max-width:640px;margin:32px auto}table{width:100%;border-collapse:collapse}td{padding:6px;border-bottom:1px solid #ddd}td:last-child{text-align:right}</style><h1>WattWise bill estimate: ${esc(monthLabel(b.billingMonth))}</h1><p>${esc(b.tariff.state)} · ${b.days} days · ${num(b.totalUnits)} kWh<br><em>${esc(b.tariff.status)}. This is an estimate, not a utility bill.</em></p><table>${rows}<tr><td colspan=2>Fixed + other charges</td><td>${money(b.fixedCharges+b.additionalCharges)}</td></tr><tr><td colspan=2>Electricity duty</td><td>${money(b.electricityDuty)}</td></tr><tr><td colspan=2><strong>Estimated total</strong></td><td><strong>${money(b.estimatedTotal)}</strong></td></tr></table><h3>Appliances used</h3><ul>${b.appliances.map(a=>`<li>${esc(a.name)}: ${a.watts} W × ${a.qty}, ${num(a.hours)} h/day</li>`).join("")}</ul>`);
 w.document.close();w.focus();w.print();
}
function renderProfile(){
 $("pfName").value=user?.displayName||"";$("pfEmail").value=user?.email||"Not signed in";
 $("pfTariff").innerHTML=tariffs.map(t=>`<option value="${t.id}">${esc(t.state)} (${statusLabel(t)})</option>`).join("");$("pfTariff").value=selectedTariff.id;
 $("pfDays").value=days;renderAccount();$("pfTheme").value=document.documentElement.dataset.theme;
}
async function saveProfile(e){
 const btn=e.currentTarget,name=$("pfName").value.trim();
 if(user&&name.length<2)return toast("Enter a name of at least 2 characters.");
 btn.disabled=true;
 try{
  if(user&&name!==(user.displayName||"")){await updateName(name);await saveProfileName(user.uid,name)}
  selectedTariff=tariffs.find(t=>t.id===$("pfTariff").value)||selectedTariff;days=Number($("pfDays").value);
  $("stateSelect").value=selectedTariff.id;$("billingDays").value=days;applyTheme($("pfTheme").value);renderAll();toast("Settings saved");
 }catch(err){console.error(err);toast("Could not save settings.")}finally{btn.disabled=false}
}
function bindExtras(){
 $("saveBill").onclick=onSaveBill;$("pfSave").onclick=saveProfile;$("pfLogout").onclick=()=>$("logoutBtn").click();
 $("billMonth").value=new Date().toISOString().slice(0,7);
 $("histFilter").onchange=renderHistory;$("histClear").onclick=()=>{$("histFilter").value="";renderHistory()};
 $("histList").onclick=async e=>{
  const p=e.target.closest("[data-print]"),d=e.target.closest("[data-del]");
  if(p)printSavedBill(bills.find(b=>b.id===p.dataset.print));
  if(e.target.closest("[data-share]"))shareBill(e.target.closest("[data-share]").dataset.share);
  if(d&&confirm("Delete this saved bill? This cannot be undone.")){try{await removeBill(user.uid,d.dataset.del);bills=bills.filter(b=>b.id!==d.dataset.del);renderHistory();toast("Bill deleted")}catch(err){console.error(err);toast("Could not delete the bill.")}}
 };
}

const signed=()=>user||(toast("Sign in with Firebase configured to use this feature."),false);
const sgn=v=>v>0?"+":v<0?"−":"";
function reasons(du,eu){
 const r=eu?du/eu:0,l=[];
 l.push(r>.1?"Actual usage is higher than modelled: appliances may run longer than entered, or some devices are not listed.":r<-.1?"Actual usage is lower than modelled: appliances may run fewer hours than entered (travel, season).":"Units are close, so any amount gap likely comes from billing rules WattWise does not model.");
 l.push("Meter reading dates and billing-cycle length can differ from the days you selected.");
 l.push("Surcharges, taxes, meter rent, arrears or subsidies on a real bill are not fully modelled.");
 return l.map(x=>`<li>${x}</li>`).join("");
}
function renderCompare(){
 const el=$("cmpList");
 if(!user){el.innerHTML='<div class="empty-state">Recording actual bills needs a signed-in account with Firebase configured.</div>';return}
 const acts=[...actBills()].sort((x,y)=>y.billingMonth.localeCompare(x.billingMonth));
 if(!acts.length){el.innerHTML='<div class="empty-state">No actual bills yet. Enter one above to compare it with your estimate.</div>';return}
 const cu=householdUnits(appliances,days),cur={units:cu,total:calculateBill(cu,selectedTariff).total,src:"current estimate (no saved estimate for this month)"};
 el.innerHTML=acts.map(a=>{
  const s=estBills().find(b=>b.billingMonth===a.billingMonth),e=s?{units:s.totalUnits,total:s.estimatedTotal,src:"saved estimate for this month"}:cur;
  const du=a.actualUnits-e.units,da=a.actualTotal-e.total;
  return `<article class="hist-item cmp"><h3>${esc(monthLabel(a.billingMonth))} <span class="badge">Actual</span></h3><div class="table-scroll"><table class="cmp-table"><tr><th></th><th>Actual</th><th>Estimated</th><th>Difference</th></tr><tr><td>Units (kWh)</td><td>${num(a.actualUnits)}</td><td>${num(e.units)}</td><td>${sgn(du)}${num(Math.abs(du))}</td></tr><tr><td>Amount</td><td>${money(a.actualTotal)}</td><td>${money(e.total)}</td><td>${sgn(da)}${money(Math.abs(da))}</td></tr></table></div><p class="fine-print">Compared with the ${e.src}.${a.billDate?` Bill date ${esc(a.billDate)}.`:""}${a.note?` Note: ${esc(a.note)}`:""}</p><ul>${reasons(du,e.units)}</ul><button class="outline-btn" data-delact="${a.id}">Delete record</button></article>`}).join("");
}
async function onSaveActual(ev){
 const btn=ev.currentTarget,m=$("actMonth").value,uRaw=$("actUnits").value,tRaw=$("actTotal").value,u=Number(uRaw),t=Number(tRaw);
 if(!signed())return;
 if(!m)return toast("Choose the billing month.");
 if(uRaw===""||!(u>=0&&u<=100000))return toast("Enter units between 0 and 100000.");
 if(tRaw===""||!(t>=0))return toast("Enter the bill amount.");
 btn.disabled=true;
 try{await saveBill(user.uid,{kind:"actual",billingMonth:m,actualUnits:u,actualTotal:t,billDate:$("actDate").value,note:$("actNote").value.trim().slice(0,200),tariffId:selectedTariff.id,tariffState:selectedTariff.state});
  ["actUnits","actTotal","actNote","actDate"].forEach(i=>$(i).value="");toast("Actual bill saved");await loadBills()}
 catch(err){console.error(err);toast("Could not save the bill. Check your connection.")}finally{btn.disabled=false}
}
function computeAlerts(){
 const u=householdUnits(appliances,days),b=calculateBill(u,selectedTariff).total,out=[],sl=selectedTariff.slabs;
 if(budget.amount>0&&b>budget.amount)out.push({lvl:"danger",t:`Estimated bill ${money(b)} is over your ${money(budget.amount)} budget.`});
 if(budget.maxUnits>0&&u>budget.maxUnits)out.push({lvl:"danger",t:`Estimated ${num(u)} kWh is over your maximum of ${num(budget.maxUnits)} kWh.`});
 if(budget.targetUnits>0&&u>budget.targetUnits)out.push({lvl:"warn",t:`Estimated ${num(u)} kWh is above your target of ${num(budget.targetUnits)} kWh.`});
 const cs=sl.find(s=>s.upto!=null&&s.upto>=u),nx=cs&&sl[sl.indexOf(cs)+1];
 if(nx&&cs.upto-u<=Math.max(10,cs.upto*.1))out.push({lvl:"warn",t:`You are ${num(cs.upto-u)} units from the next slab (₹${num(nx.rate)}/unit).`});
 const last=[...estBills()].sort((a,c)=>c.billingMonth.localeCompare(a.billingMonth))[0];
 if(last&&last.totalUnits>0&&u>last.totalUnits*1.2)out.push({lvl:"warn",t:`Estimated usage is ${Math.round((u/last.totalUnits-1)*100)}% above your last saved estimate.`});
 return out;
}
function renderAlerts(){
 const a=computeAlerts();
 $("alertPill").textContent=a.length?`${a.length} alert${a.length>1?"s":""}`:"No alerts";$("alertPill").classList.toggle("has-alerts",a.length>0);
 $("alertList").innerHTML=a.length?a.map(x=>`<div class="alert-item ${x.lvl}" role="alert">${esc(x.t)}</div>`).join(""):`<div class="empty-state">${budget.amount||budget.maxUnits||budget.targetUnits?"All within your limits.":"Set a budget or unit limit above to enable alerts."}</div>`;
}
function renderBudget(){$("bdAmount").value=budget.amount||"";$("bdMax").value=budget.maxUnits||"";$("bdTarget").value=budget.targetUnits||"";renderAlerts()}
function saveBudget(){
 const v=["bdAmount","bdMax","bdTarget"].map(i=>Number($(i).value||0));
 if(v.some(x=>!Number.isFinite(x)||x<0))return toast("Limits must be zero or more.");
 budget={amount:v[0],maxUnits:v[1],targetUnits:v[2]};persist();renderAlerts();toast("Limits saved");
}
const csvCell=v=>{let s=String(v??"");if(/^[=+@]/.test(s))s="'"+s;return /[",\n]/.test(s)?`"${s.replace(/"/g,'""')}"`:s};
function exportCsv(){
 const k=a=>a.watts*a.qty*a.hours/1000;
 const rows=[["Appliances"],["name","watts","quantity","hours_per_day","daily_kWh","monthly_kWh"],...appliances.map(a=>[a.name,a.watts,a.qty,a.hours,k(a).toFixed(3),(k(a)*days).toFixed(2)]),[],["Bills"],["type","month","units_kWh","amount_INR","tariff_state"],
  ...bills.map(b=>b.kind==="actual"?["actual",b.billingMonth,b.actualUnits,b.actualTotal,b.tariffState||""]:["estimated",b.billingMonth,b.totalUnits,Number(b.estimatedTotal).toFixed(2),b.tariff?.state||""])];
 const url=URL.createObjectURL(new Blob([rows.map(r=>r.map(csvCell).join(",")).join("\n")],{type:"text/csv"}));
 const a=document.createElement("a");a.href=url;a.download="wattwise-data.csv";a.click();URL.revokeObjectURL(url);
}
function renderAccount(){
 $("verifyState").textContent=!user?"Not signed in.":user.emailVerified?"Email verified.":"Email not verified.";
 $("verifyBtn").classList.toggle("hidden",!user||user.emailVerified);
 $("delPwWrap").classList.toggle("hidden",!user||user.providerData[0]?.providerId==="google.com");
 $("delAccount").disabled=!user;
}
async function deleteAccount(ev){
 if(!user||!confirm("Permanently delete your account and all saved data? This cannot be undone."))return;
 const btn=ev.currentTarget;btn.disabled=true;
 try{await reauth($("delPw").value);clearTimeout(syncTimer);await deleteAccountData(user.uid);await removeAccount();location.replace("index.html")}
 catch(err){console.error(err);toast(authMessage(err));btn.disabled=false}
}
async function sendFb(ev){
 const m=$("fbText").value.trim();
 if(!signed())return;if(m.length<5)return toast("Write at least a few words.");
 ev.currentTarget.disabled=true;
 try{await sendFeedback(user.uid,m.slice(0,1000));$("fbText").value="";toast("Thanks, feedback sent")}catch(err){console.error(err);toast("Could not send feedback.")}finally{ev.currentTarget.disabled=false}
}
function bindMore(){
 const d=new Date().toISOString().slice(0,7);$("actMonth").value=d;
 $("actSave").onclick=onSaveActual;$("bdSave").onclick=saveBudget;$("csvBtn").onclick=exportCsv;$("delAccount").onclick=deleteAccount;$("fbSend").onclick=sendFb;
 $("verifyBtn").onclick=async()=>{try{await sendVerification();toast("Verification email sent.")}catch(e){toast(authMessage(e))}};
 $("alertPill").onclick=()=>document.querySelector('[data-page="budget"]').click();
 $("cmpList").onclick=async e=>{const b=e.target.closest("[data-delact]");if(b&&confirm("Delete this actual bill record?")){try{await removeBill(user.uid,b.dataset.delact);bills=bills.filter(x=>x.id!==b.dataset.delact);renderCompare();toast("Record deleted")}catch(err){console.error(err);toast("Could not delete the record.")}}};
 if(user)loadBills();
}

// ---------- households, tariff admin, photo, sharing, benchmark ----------
let shares=[],benchData=null,hhEditId="",tfEditing=false;
const statusLabel=t=>t.status==="verified"?"verified":t.status==="user"?"user-configured":"demo";
function renderExtras(){renderAlerts();renderTariffPill();renderHouseholds();renderAvatar();renderBenchmark();$("navAdmin").classList.toggle("hidden",!isAdminUser)}
function renderTariffPill(){
 const st=selectedTariff?.status;$("tariffPillText").textContent=st==="verified"?"Verified tariff":st==="user"?"User tariff":"Demo tariff";
 $("tariffPill").classList.toggle("ok",st==="verified");
}
async function mergeRemoteTariffs(){
 try{remoteTariffs=await loadTariffs();isAdminUser=await isAdmin(user.uid)}catch(e){console.warn("Tariffs not loaded",e);return}
 for(const r of remoteTariffs){if(r.active===false)continue;const i=tariffs.findIndex(t=>t.id===r.id);if(i>=0)tariffs[i]=r;else tariffs.push(r)}
}
// Households: each has its own appliances, scenarios and type. `appliances` always points at the active one.
function syncActive(){
 if(!user)return;
 if(!households.length){activeHid=uid();households.push({id:activeHid,name:"My home",type:profile,appliances,scenarios:savedScenarios})}
 const h=households.find(x=>x.id===activeHid);if(h){h.appliances=appliances;h.scenarios=savedScenarios;h.type=profile}
}
function renderHouseholds(){
 syncActive();
 const list=households.length?households:[{id:"",name:"My home",appliances}];
 $("hhSelect").innerHTML=list.map(h=>`<option value="${esc(h.id)}">${esc(h.name)}</option>`).join("");$("hhSelect").value=activeHid;
 $("hhList").innerHTML=households.length?households.map(h=>`<div class="hh-row"><div><strong>${esc(h.name)}</strong>${h.id===activeHid?' <span class="badge">Active</span>':""}<span class="muted">${h.appliances.length} appliances · ${esc(h.type||"Custom Household")}</span></div><div class="row-actions"><button class="outline-btn small" data-hhren="${esc(h.id)}">Rename</button><button class="outline-btn small danger" data-hhdel="${esc(h.id)}">Delete</button></div></div>`).join(""):'<div class="empty-state">Sign in with Firebase configured to manage several households.</div>';
}
function switchHousehold(id){
 syncActive();const h=households.find(x=>x.id===id);if(!h)return;
 activeHid=id;appliances=h.appliances;savedScenarios=h.scenarios;profile=h.type||"Custom Household";scenarioHours={};
 $("profileSelect").value=profile;renderAll();toast(`Switched to ${h.name}`);
}
function saveHousehold(){
 if(!user)return toast("Sign in to manage households.");
 const name=$("hhName").value.trim();
 if(!name||name.length>40)return toast("Enter a household name (up to 40 characters).");
 if(hhEditId){const h=households.find(x=>x.id===hhEditId);if(h)h.name=name;hhEditId="";$("hhAdd").textContent="Add household";$("hhName").value="";renderAll();toast("Household renamed");return}
 if(households.length>=8)return toast("You can have up to 8 households.");
 syncActive();const h={id:uid(),name,type:"Custom Household",appliances:[],scenarios:[]};households.push(h);$("hhName").value="";switchHousehold(h.id);
}
function onHhList(e){
 const ren=e.target.closest("[data-hhren]"),del=e.target.closest("[data-hhdel]");
 if(ren){const h=households.find(x=>x.id===ren.dataset.hhren);hhEditId=h.id;$("hhName").value=h.name;$("hhAdd").textContent="Save name";$("hhName").focus()}
 if(del){
  if(households.length<2)return toast("Keep at least one household.");
  if(!confirm("Delete this household and all its appliances and scenarios?"))return;
  const id=del.dataset.hhdel;households=households.filter(x=>x.id!==id);
  if(id===activeHid)switchHousehold(households[0].id);else renderAll();
 }
}
// Profile photo: cropped to 160×160 JPEG in the browser and stored on the user's own profile document (~10 KB).
function renderAvatar(){
 const b=$("avatarBtn"),ok=photoData.startsWith("data:image/jpeg;base64,");
 b.style.backgroundImage=ok?`url("${photoData}")`:"";b.textContent=ok?"":(user?.displayName||user?.email||"WW").trim().slice(0,2).toUpperCase();
 $("pfPhotoPrev").style.backgroundImage=b.style.backgroundImage;$("pfPhotoPrev").textContent=b.textContent;
}
async function onPhoto(e){
 const f=e.target.files[0];e.target.value="";if(!f)return;
 if(!user)return toast("Sign in to add a profile photo.");
 if(!f.type.startsWith("image/")||f.size>8e6)return toast("Choose an image smaller than 8 MB.");
 try{
  const img=await new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=rej;i.src=URL.createObjectURL(f)});
  const c=document.createElement("canvas");c.width=c.height=160;const m=Math.min(img.width,img.height);
  c.getContext("2d").drawImage(img,(img.width-m)/2,(img.height-m)/2,m,m,0,0,160,160);URL.revokeObjectURL(img.src);
  const data=c.toDataURL("image/jpeg",.82);await saveProfilePhoto(user.uid,data);photoData=data;renderAvatar();toast("Profile photo updated");
 }catch(err){console.error(err);toast("Could not use that image.")}
}
async function removePhoto(){if(!user||!photoData)return;try{await saveProfilePhoto(user.uid,"");photoData="";renderAvatar();toast("Photo removed")}catch(err){console.error(err);toast("Could not remove the photo.")}}
// Tariff admin (UI is hidden for non-admins; Firestore rules are the real enforcement).
function parseSlabs(txt){
 const rows=txt.split("\n").map(l=>l.trim()).filter(Boolean);if(!rows.length||rows.length>12)throw new Error("Enter 1 to 12 slab lines.");
 let prev=0;
 return rows.map((l,i)=>{const[u,r]=l.split(",").map(x=>x.trim()),rate=Number(r),last=i===rows.length-1;
  if(r===undefined||r===""||!(rate>=0))throw new Error(`Slab line ${i+1}: the rate must be a number.`);
  if(last){if(u)throw new Error("Leave the upper limit blank on the last slab, e.g. “,8”.");return{upto:null,rate}}
  const up=Number(u);if(!(up>prev))throw new Error(`Slab line ${i+1}: the upper limit must be above ${prev}.`);prev=up;return{upto:up,rate}});
}
function parseOther(txt){
 return txt.split("\n").map(l=>l.trim()).filter(Boolean).map((l,i)=>{const k=l.lastIndexOf(","),name=l.slice(0,k).trim(),amount=Number(l.slice(k+1));
  if(k<1||!name||!(amount>=0))throw new Error(`Additional charge line ${i+1}: use “name, amount”.`);return{name:name.slice(0,60),amount}});
}
async function onSaveTariff(ev){
 const btn=ev.currentTarget;
 try{
  const id=$("tfId").value.trim(),state=$("tfState").value.trim(),status=$("tfStatus").value,src=$("tfSource").value.trim(),fixed=Number($("tfFixed").value||0),duty=Number($("tfDuty").value||0);
  if(!/^[a-z0-9-]{3,40}$/.test(id))throw new Error("Tariff ID: 3–40 characters, lowercase letters, numbers and hyphens.");
  if(!state||state.length>40)throw new Error("Enter the state name.");
  if(!(fixed>=0)||!(duty>=0&&duty<=100))throw new Error("Fixed charge must be 0 or more and duty between 0 and 100%.");
  if(status==="verified"&&!/^https:\/\//.test(src))throw new Error("A verified tariff needs an https source URL (the official tariff order).");
  const t={id,state,discom:$("tfDiscom").value.trim().slice(0,60),category:$("tfCat").value,status,sourceUrl:src,effectiveFrom:$("tfDate").value,fixedCharge:fixed,duty:{type:"percent_energy",value:duty},otherCharges:parseOther($("tfOther").value),slabs:parseSlabs($("tfSlabs").value),active:$("tfActive").checked};
  btn.disabled=true;await saveTariff(t);toast("Tariff saved. Reloading…");setTimeout(()=>location.reload(),900);
 }catch(err){if(!/^(Tariff|Enter|Fixed|A verified|Slab|Leave|Additional)/.test(err.message))console.error(err);toast(/permission/i.test(err.message)?"Only administrators can save tariffs.":err.message);btn.disabled=false}
}
function fillTariffForm(t){
 tfEditing=true;$("tfTitle").textContent="Edit tariff";$("tfId").value=t?.id||"";$("tfId").disabled=!!t;$("tfState").value=t?.state||"";$("tfDiscom").value=t?.discom||"";$("tfCat").value=t?.category||"domestic";
 $("tfStatus").value=t?.status||"demo";$("tfSource").value=t?.sourceUrl||"";$("tfDate").value=t?.effectiveFrom||"";$("tfFixed").value=t?.fixedCharge??"";$("tfDuty").value=t?.duty?.value??"";
 $("tfSlabs").value=(t?.slabs||[{upto:100,rate:0},{upto:null,rate:0}]).map(s=>`${s.upto??""},${s.rate}`).join("\n");$("tfOther").value=(t?.otherCharges||[]).map(c=>`${c.name}, ${c.amount}`).join("\n");$("tfActive").checked=t?t.active!==false:true;
}
function renderTariffAdmin(){
 $("tfList").innerHTML=remoteTariffs.length?remoteTariffs.map(t=>`<div class="hh-row"><div><strong>${esc(t.state)}</strong> <span class="badge">${statusLabel(t)}</span>${t.active===false?' <span class="badge">inactive</span>':""}<span class="muted">${esc(t.id)} · ${esc(t.discom||"")}</span></div><div class="row-actions"><button class="outline-btn small" data-tfedit="${esc(t.id)}">Edit</button><button class="outline-btn small danger" data-tfdel="${esc(t.id)}">Delete</button></div></div>`).join(""):'<div class="empty-state">No tariffs stored in Firestore yet. Tariffs you add here appear for every user and override bundled demo tariffs with the same ID.</div>';
 if(!tfEditing)fillTariffForm(null),tfEditing=false;
}
async function onTfList(e){
 const ed=e.target.closest("[data-tfedit]"),del=e.target.closest("[data-tfdel]");
 if(ed){fillTariffForm(remoteTariffs.find(t=>t.id===ed.dataset.tfedit));window.scrollTo({top:0,behavior:"smooth"})}
 if(del&&confirm("Delete this tariff? Saved bills keep their own tariff snapshot.")){try{await deleteTariff(del.dataset.tfdel);remoteTariffs=remoteTariffs.filter(t=>t.id!==del.dataset.tfdel);renderTariffAdmin();toast("Tariff deleted. Reload to refresh the selector.")}catch(err){console.error(err);toast("Could not delete (administrators only).")}}
}
// Shareable links
async function shareBill(id){
 const b=bills.find(x=>x.id===id);if(!b||!user)return;
 if(!confirm("Anyone with the link can view this estimate (units, charges and tariff). Your name, email and appliances are not included."))return;
 try{
  const sid=await createShare(user.uid,{billingMonth:b.billingMonth,totalUnits:b.totalUnits,energyCharges:b.energyCharges,fixedCharges:b.fixedCharges,additionalCharges:b.additionalCharges,electricityDuty:b.electricityDuty,estimatedTotal:b.estimatedTotal,days:b.days,slabs:b.slabs,tariff:{state:b.tariff.state,status:b.tariff.status}});
  await copyShare(sid);shares=await listShares(user.uid);renderShares();
 }catch(err){console.error(err);toast("Could not create the link.")}
}
async function copyShare(sid){const u=new URL("share.html",location.href);u.search="?id="+sid;try{await navigator.clipboard.writeText(u.href);toast("Link copied")}catch{prompt("Copy this link",u.href)}}
function renderShares(){
 $("shareList").innerHTML=shares.length?shares.map(s=>`<div class="hh-row"><div><strong>${esc(monthLabel(s.billingMonth))}</strong><span class="muted">${money(s.estimatedTotal)}</span></div><div class="row-actions"><button class="outline-btn small" data-copyshare="${esc(s.id)}">Copy link</button><button class="outline-btn small danger" data-revoke="${esc(s.id)}">Revoke</button></div></div>`).join(""):'<div class="empty-state">No shared links. Use “Share link” on a saved bill.</div>';
}
async function onShareList(e){
 const c=e.target.closest("[data-copyshare]"),r=e.target.closest("[data-revoke]");
 if(c)copyShare(c.dataset.copyshare);
 if(r&&confirm("Revoke this link? It will stop working immediately.")){try{await deleteShare(r.dataset.revoke);shares=shares.filter(s=>s.id!==r.dataset.revoke);renderShares();toast("Link revoked")}catch(err){console.error(err);toast("Could not revoke the link.")}}
}
// Benchmark (illustrative ranges from data/benchmarks.json, clearly labelled as not official)
async function renderBenchmark(){
 const el=$("benchBody");
 benchData??=await fetch("data/benchmarks.json").then(r=>r.json()).catch(()=>({types:{},note:""}));
 const r=benchData.types[profile],u=householdUnits(appliances,days)*30/days;
 if(!r){el.innerHTML='<div class="empty-state">Pick a household type on Overview (Small, Medium or Large Family, Student) to see a benchmark.</div>';return}
 const max=Math.max(r.high*1.4,u*1.15),pos=x=>(x/max*100).toFixed(1),v=u<r.low?"below":u>r.high?"above":"within";
 el.innerHTML=`<div class="bench" role="img" aria-label="Your estimate is ${v} the typical range"><span class="bench-range" style="left:${pos(r.low)}%;width:${pos(r.high-r.low)}%"></span><span class="bench-you" style="left:${pos(u)}%"></span></div><p>Your estimate is <strong>${num(u)} kWh/month</strong>, ${v} the illustrative range for a ${esc(profile)} household (${r.low}–${r.high} kWh).</p><p class="fine-print">${esc(benchData.note)}</p>`;
}
function bindMore2(){
 $("hhSelect").onchange=e=>{if(e.target.value)switchHousehold(e.target.value)};
 $("hhAdd").onclick=saveHousehold;$("hhList").onclick=onHhList;
 $("pfPhoto").onchange=onPhoto;$("pfPhotoDel").onclick=removePhoto;$("avatarBtn").onclick=()=>document.querySelector('[data-page="profile"]').click();
 $("sideLogout").onclick=()=>$("logoutBtn").click();$("tfSave").onclick=onSaveTariff;$("tfReset").onclick=()=>{tfEditing=false;renderTariffAdmin()};$("tfList").onclick=onTfList;$("shareList").onclick=onShareList;
 document.addEventListener("click",e=>{const s=$("sidebar");if(s.classList.contains("open")&&!e.target.closest("#sidebar,#menuBtn"))s.classList.remove("open")});
 document.querySelectorAll(".nav-link").forEach(b=>b.addEventListener("click",()=>$("sidebar").classList.remove("open")));
}
function toast(msg){const el=$("toast");el.textContent=msg;el.classList.add("show");clearTimeout(window._toastTimer);window._toastTimer=setTimeout(()=>el.classList.remove("show"),2400)}
function icons(){if(window.lucide)window.lucide.createIcons()}
function esc(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
init().catch(err=>{console.error(err);document.querySelector(".page-wrap").innerHTML='<div class="panel"><h2>WattWise could not load</h2><p>Please run this project using a local web server (not by opening index.html directly), and check that the data JSON files are present.</p></div>'});
