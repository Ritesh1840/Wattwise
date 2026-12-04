import {calculateBill,money,num} from "./tariff-engine.js";
import {householdUnits} from "./calculator.js";
export function recommendation(appliances,days){
 if(!appliances.length)return "Add appliances to generate an insight based on your usage.";
 const ranked=appliances.map(a=>({...a,units:a.watts*a.qty*a.hours/1000*days})).sort((a,b)=>b.units-a.units);
 const top=ranked[0],total=ranked.reduce((s,a)=>s+a.units,0);
 if(!total)return "Your listed appliances currently have zero usage. Add realistic daily hours to see insights.";
 const share=top.units/total*100, saved=top.watts*top.qty/1000*days;
 return `${top.name} is your largest listed energy user at ${num(top.units)} kWh (${Math.round(share)}% of appliance usage). Reducing its daily use by 1 hour could save about ${num(saved)} kWh per billing period, before tariff effects.`;
}

// Transparent rule-based engine (no AI). Savings are computed with the selected tariff, only where a rule gives a defensible number.
export function recommendations(apps,days,tariff){
 const units=householdUnits(apps,days),now=calculateBill(units,tariff).total,out=[];
 const save=kwh=>now-calculateBill(Math.max(0,units-kwh),tariff).total;
 const perHour=a=>a.watts*a.qty*days/1000;
 for(const a of apps){
  if(/air cond|\bac\b/i.test(a.name)&&a.hours>6)out.push({title:`Run ${a.name} 1 hour less per day`,why:`It runs ${num(a.hours)} h/day, above 6 h.`,saving:save(perHour(a)),difficulty:"Easy",action:"Set 24–26 °C and use the sleep timer."});
  if(/heater|geyser/i.test(a.name)&&a.hours>1)out.push({title:`Shorten ${a.name} use`,why:`It runs ${num(a.hours)} h/day; water heaters draw high power.`,saving:save(perHour(a)*Math.min(1,a.hours-.5)/1),difficulty:"Easy",action:"Heat water only when needed and switch off after use."});
  if(/bulb|tube|lamp|light/i.test(a.name)&&!/led/i.test(a.name)&&a.watts>=25)out.push({title:`Replace ${a.name} with 9 W LED`,why:`Rated ${a.watts} W, typical of non-LED lighting.`,saving:save((a.watts-9)*a.qty*a.hours*days/1000),difficulty:"Moderate",action:"Swap for LEDs of similar brightness."});
  if(/fridge|refrigerator/i.test(a.name))out.push({title:"Keep the refrigerator airflow clear",why:"It runs all day, so small inefficiencies add up.",saving:0,difficulty:"Easy",action:"Leave a gap behind it, check door seals, avoid long door openings."});
 }
 const ranked=apps.map(a=>({a,u:a.watts*a.qty*a.hours*days/1000})).sort((x,y)=>y.u-x.u);
 if(ranked[0]&&units>0&&ranked[0].u/units>=.4)out.push({title:`${ranked[0].a.name} drives your bill`,why:`It is ${Math.round(ranked[0].u/units*100)}% of your estimated units.`,saving:0,difficulty:"Easy",action:"Try this appliance in the What-if simulator first."});
 return out.sort((x,y)=>y.saving-x.saving);
}
