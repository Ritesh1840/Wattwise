import {householdUnits} from "./calculator.js";
import {calculateBill,money,num} from "./tariff-engine.js";
export function renderScenario(appliances,scenarioHours,days,tariff){
 const adjusted=appliances.map(a=>({...a,hours:scenarioHours[a.id]??a.hours}));
 const currentUnits=householdUnits(appliances,days),newUnits=householdUnits(adjusted,days);
 const current=calculateBill(currentUnits,tariff),next=calculateBill(newUnits,tariff);
 const saved=current.total-next.total,unitsSaved=currentUnits-newUnits,percent=current.total?Math.max(0,saved/current.total*100):0;
 document.getElementById("currentBill").textContent=money(current.total);
 document.getElementById("currentUnits").textContent=`${num(currentUnits)} kWh`;
 document.getElementById("optimizedBill").textContent=money(next.total);
 document.getElementById("optimizedUnits").textContent=`${num(newUnits)} kWh`;
 document.getElementById("savingsAmount").textContent=money(Math.max(0,saved));
 document.getElementById("savingsUnits").textContent=`${num(unitsSaved)} units saved · ${Math.max(0,percent).toFixed(1)}% reduction`;
 document.getElementById("comparisonMeterFill").style.width=`${Math.min(100,Math.max(0,percent))}%`;
 return {currentUnits,newUnits,current,next,saved,unitsSaved,percent,adjusted};
}
export function renderSliders(appliances,hours,onChange){
 const host=document.getElementById("scenarioSliders");
 const candidates=appliances.filter(a=>a.hours>0);
 if(!candidates.length){host.innerHTML='<div class="empty-state">Add appliances with daily usage to create a scenario.</div>';return}
 host.innerHTML=candidates.map(a=>`<div class="scenario-row"><div class="scenario-top"><strong>${esc(a.name)}</strong><span id="scenarioVal-${a.id}">${hours[a.id]??a.hours}h / day</span></div><input type="range" min="0" max="24" step=".25" value="${hours[a.id]??a.hours}" data-scenario="${a.id}" aria-label="${esc(a.name)} optimized hours"><div class="scenario-sub"><span>Current: ${a.hours}h/day</span><span id="impact-${a.id}">Adjust to explore savings</span></div></div>`).join("");
 host.querySelectorAll("[data-scenario]").forEach(el=>el.addEventListener("input",e=>{const id=e.target.dataset.scenario;hours[id]=Number(e.target.value);document.getElementById(`scenarioVal-${id}`).textContent=`${num(Number(e.target.value))}h / day`;onChange()}));
}
function esc(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
