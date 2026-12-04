import {money,num} from "./tariff-engine.js";
export function renderDonut(appliances,days,tariff){
 const entries=appliances.map(a=>({name:a.name,units:a.watts*a.qty*a.hours/1000*days,cost:a.watts*a.qty*a.hours/1000*days*tariff.slabs[0].rate}));
 const colors=["#0b9b70","#4389d7","#e7b949","#9274d5","#e27e63","#58aaa5"];
 const total=entries.reduce((s,x)=>s+x.units,0);
 let angle=0,parts=[];
 entries.sort((a,b)=>b.units-a.units).slice(0,5).forEach((x,i)=>{const next=angle+(total?x.units/total*100:0);parts.push(`${colors[i]} ${angle}% ${next}%`);angle=next});
 if(angle<100)parts.push(`var(--line) ${angle}% 100%`);
 document.getElementById("usageDonut").style.background=`conic-gradient(${parts.join(",")})`;
 document.getElementById("donutUnits").textContent=num(total);
 document.getElementById("donutLegend").innerHTML=entries.sort((a,b)=>b.units-a.units).slice(0,4).map((x,i)=>`<div class="legend-item"><i class="legend-dot" style="background:${colors[i]}"></i><span>${escapeHtml(x.name)}</span><strong>${total?Math.round(x.units/total*100):0}%</strong></div>`).join("")||'<span class="muted">Add appliances</span>';
}
export function renderMonthly(units,total){
 const labels=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
 const seasonal=[.78,.76,.82,.96,1.12,1.24,1.28,1.18,1.05,.92,.82,.76];
 const values=seasonal.map(v=>units*v);
 const max=Math.max(10,...values)*1.15,w=660,h=190,left=34,bottom=28,top=12,plotH=h-top-bottom;
 const bars=values.map((v,i)=>{const x=left+i*51+5,bh=v/max*plotH,y=top+plotH-bh;return `<rect x="${x}" y="${y}" width="26" height="${bh}" rx="4" fill="${i===5?"#087f5b":"#b8e6d5"}"/><text x="${x+13}" y="${h-8}" text-anchor="middle" font-size="9" fill="var(--muted)">${labels[i]}</text>`}).join("");
 document.getElementById("monthlyChart").innerHTML=`<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="Simulated monthly electricity units bar chart"><line x1="${left}" y1="${top+plotH}" x2="${w-10}" y2="${top+plotH}" stroke="var(--line)"/>${[0,.5,1].map(p=>`<line x1="${left}" y1="${top+plotH*(1-p)}" x2="${w-10}" y2="${top+plotH*(1-p)}" stroke="var(--line)" stroke-dasharray="3 4"/><text x="0" y="${top+plotH*(1-p)+3}" font-size="8" fill="var(--muted)">${Math.round(max*p)}</text>`).join("")}${bars}</svg><div class="chart-footnote">Simulated seasonal pattern · illustrative units, not meter history</div>`;
}
export function renderRanking(appliances,days,tariff){
 const rows=appliances.map(a=>{const units=a.watts*a.qty*a.hours/1000*days;const bill=estimateEnergy(units,tariff);return {name:a.name,cost:bill,units}}).sort((a,b)=>b.cost-a.cost);
 const max=rows[0]?.cost||1;
 document.getElementById("applianceRanking").innerHTML=rows.slice(0,5).map((r,i)=>`<div class="rank-row"><span class="rank-number">0${i+1}</span><div class="rank-info"><strong>${escapeHtml(r.name)}</strong><div class="rank-track"><span style="width:${r.cost/max*100}%"></span></div></div><span class="rank-value">${money(r.cost)}</span></div>`).join("")||'<div class="empty-state">No appliance data yet.</div>';
}
function estimateEnergy(units,t){let rem=units,lo=0,c=0;for(const s of t.slabs){let cap=s.upto==null?rem:s.upto-lo;let u=Math.min(rem,cap);c+=u*s.rate;rem-=u;lo=s.upto??lo;if(rem<=0)break}return c}
function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
