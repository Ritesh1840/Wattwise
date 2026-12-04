import {applianceUnits} from "./calculator.js";
import {money,num} from "./tariff-engine.js";
export function renderAppliances(list, days, onEdit, onDelete, onHours){
 const host=document.getElementById("applianceList");
 host.innerHTML="";
 document.getElementById("applianceCount").textContent=list.length;
 if(!list.length){host.innerHTML='<div class="empty-state">No appliances yet. Add an appliance to start estimating your usage.</div>';return}
 list.forEach(a=>{
  const u=applianceUnits(a,days);
  const row=document.createElement("div");row.className="appliance-row";
  row.innerHTML=`<div class="appliance-icon"><i data-lucide="${a.icon||"zap"}"></i></div>
   <div><div class="appliance-name" title="${escapeHtml(a.name)}">${escapeHtml(a.name)}</div><div class="appliance-meta">${a.watts} W · ${a.qty} unit${a.qty>1?"s":""} · ${num(u.monthly)} kWh</div></div>
   <div class="usage-control"><input aria-label="${escapeHtml(a.name)} hours per day" type="range" min="0" max="24" step=".25" value="${a.hours}" data-hours="${a.id}"><output>${num(a.hours)}h</output></div>
   <div class="appliance-cost">${money(u.monthly)}<small>monthly energy</small></div>
   <div class="row-actions"><button class="mini-icon" data-edit="${a.id}" aria-label="Edit ${escapeHtml(a.name)}"><i data-lucide="pencil"></i></button><button class="mini-icon" data-delete="${a.id}" aria-label="Remove ${escapeHtml(a.name)}"><i data-lucide="trash-2"></i></button></div>`;
  host.appendChild(row);
 });
 host.querySelectorAll("[data-hours]").forEach(el=>el.addEventListener("input",e=>{onHours(e.target.dataset.hours,Number(e.target.value));e.target.nextElementSibling.value=`${num(Number(e.target.value))}h`}));
 host.querySelectorAll("[data-edit]").forEach(el=>el.addEventListener("click",()=>onEdit(el.dataset.edit)));
 host.querySelectorAll("[data-delete]").forEach(el=>el.addEventListener("click",()=>onDelete(el.dataset.delete)));
 if(window.lucide)window.lucide.createIcons();
}
function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
