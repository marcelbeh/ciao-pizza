import { iso } from '../maturity/model';
import { countdownRemaining } from '../countdown';
import type { PizzaSession } from '../session/model';
export interface SauceIngredient {id:string;name:string;grams:number;stage:'prepare'|'season'}
export interface SauceRecipe {id:string;revision:number;name:string;ingredients:SauceIngredient[];yieldGrams:number;cookMinutes:number;notes:string;createdAt:string;updatedAt:string}
export interface SauceFeedback {brand:string;consistency:''|'passend'|'zu-fluessig'|'zu-dick';taste:string;notes:string;rating:number|null;finalWeight:number|null;cookMinutes:number|null}
export interface SauceBatch {step:number;done:number[];timer:{endAt:number|null;remainingMs:number;totalMs:number};cookMs:number;extraMinutes:number;startedAt:string|null;coolStartedAt:string|null;completedAt:string|null;startWeight:number|null;endWeight:number|null;ready:boolean;feedback:SauceFeedback|null}
export interface SauceRun {id:string;sessionId:string;brand:string;recipe:SauceRecipe;pizzaCount:number;gramsPerPizza:number;startedAt:string;completedAt:string|null;batch:number;batches:SauceBatch[]}
export interface SaucePlan {sessionId:string;enabled:boolean;recipe:SauceRecipe;gramsPerPizza:number;dayBefore:boolean;coolingMinutes:number;extraMinutes:number;brand:string;runId:string|null}
export interface SauceState {version:1;revision:number;recipes:SauceRecipe[];plans:SaucePlan[];runs:SauceRun[]}
export const sauceSteps=['Vorbereitung','Zerkleinern','Einreduzieren','Konsistenzkontrolle','Abschmecken','Abkühlen & Aufbewahren'] as const;
const stamp='2026-11-29T12:00:00.000Z';
export const standardSauce=():SauceRecipe=>({id:'san-marzano-intenso-v1',revision:1,name:'San Marzano Intenso',ingredients:[{id:'tomatoes',name:'Geschälte San-Marzano-Tomaten inklusive Saft',grams:800,stage:'prepare'},{id:'salt',name:'Feines Meersalz',grams:5,stage:'season'}],yieldGrams:450,cookMinutes:60,notes:'Glatt, sämig, streichfähig. Keine weiteren Gewürze oder Zutaten.',createdAt:stamp,updatedAt:stamp});
export const emptySauces=():SauceState=>({version:1,revision:0,recipes:[standardSauce()],plans:[],runs:[]});
export const blankFeedback=():SauceFeedback=>({brand:'',consistency:'',taste:'',notes:'',rating:null,finalWeight:null,cookMinutes:null});
function bad():never{throw Error('Unbekannte oder beschädigte Pizzasoßen-Daten. Daten sichern; vorhandene Daten werden nicht überschrieben.')}
function shape(v:unknown,keys:string[]):Record<string,unknown>{if(!v||typeof v!=='object'||Array.isArray(v))return bad();const r=v as Record<string,unknown>;if(Object.keys(r).length!==keys.length||keys.some(k=>!Object.hasOwn(r,k)))bad();return r}
function text(v:unknown,max:number,empty=false){if(typeof v!=='string'||v!==v.trim()||v.length>max||(!empty&&!v))bad()}
function id(v:unknown){if(typeof v!=='string'||!/^[a-zA-Z0-9_-]{1,100}$/.test(v))bad()}
function num(v:unknown,min:number,max:number,integer=false){if(typeof v!=='number'||!Number.isFinite(v)||v<min||v>max||(integer&&!Number.isSafeInteger(v)))bad()}
function optionalWeight(v:unknown){if(v!==null)num(v,.01,100000)}
function date(v:unknown){if(v!==null)iso(v)}
export function assertSauceRecipe(v:unknown):asserts v is SauceRecipe{
 shape(v,['id','revision','name','ingredients','yieldGrams','cookMinutes','notes','createdAt','updatedAt']);const r=v as SauceRecipe;id(r.id);num(r.revision,1,100000,true);text(r.name,80);text(r.notes,2000,true);iso(r.createdAt);iso(r.updatedAt);if(r.updatedAt<r.createdAt)bad();num(r.yieldGrams,60,1500);num(r.cookMinutes,1,180,true);
 if(!Array.isArray(r.ingredients)||!r.ingredients.length||r.ingredients.length>20)bad();const ids=new Set();for(const i of r.ingredients){shape(i,['id','name','grams','stage']);id(i.id);if(ids.has(i.id))bad();ids.add(i.id);text(i.name,120);num(i.grams,.01,10000);if(!['prepare','season'].includes(i.stage))bad()}
 const start=r.ingredients.filter(i=>i.stage==='prepare').reduce((n,i)=>n+i.grams,0),late=r.ingredients.filter(i=>i.stage==='season').reduce((n,i)=>n+i.grams,0);if(start<=0||r.yieldGrams-late<1||r.yieldGrams>start+late)bad();
}
export function sauceAmounts(recipe:SauceRecipe,count:number,gramsPerPizza=75){
 assertSauceRecipe(recipe);num(count,1,50,true);num(gramsPerPizza,10,250);const factor=count*gramsPerPizza/recipe.yieldGrams,ingredients=recipe.ingredients.map(i=>({...i,total:i.grams*factor}));const prepare=ingredients.filter(i=>i.stage==='prepare').reduce((n,i)=>n+i.total,0),season=ingredients.filter(i=>i.stage==='season').reduce((n,i)=>n+i.total,0),batches=Math.max(1,Math.ceil(ingredients.filter(i=>i.stage==='prepare').reduce((n,i)=>n+Math.round(i.total*100),0)/80000));if(batches>100)throw Error('Soßenmenge zu groß: maximal 100 Chargen.');
 return{ingredients,prepare,season,target:count*gramsPerPizza,beforeSeasonTarget:count*gramsPerPizza-season,batches};
}
/** Display allocation sums exactly to the rounded total; stored recipe stays unrounded. */
export function sauceAllocation(total:number,count:number,index:number){const cents=Math.round(total*100),base=Math.floor(cents/count),extra=cents-base*count;return(base+(index<extra?1:0))/100}
export function sauceBatchAmounts(recipe:SauceRecipe,count:number,grams:number,index:number){const q=sauceAmounts(recipe,count,grams),offsets={prepare:0,season:0};const ingredients=q.ingredients.map(i=>{const cents=Math.round(i.total*100),offset=offsets[i.stage];offsets[i.stage]+=cents;const value=(Math.floor((offset+cents+q.batches-1-index)/q.batches)-Math.floor((offset+q.batches-1-index)/q.batches))/100;return{...i,value}});const prepare=ingredients.filter(i=>i.stage==='prepare').reduce((n,i)=>n+Math.round(i.value*100),0)/100,season=ingredients.filter(i=>i.stage==='season').reduce((n,i)=>n+Math.round(i.value*100),0)/100,target=sauceAllocation(q.target,q.batches,index);return{ingredients,prepare,season,target,beforeSeasonTarget:Math.round((target-season)*100)/100,batches:q.batches}}
export function sauceReduction(start:number|null,end:number|null){if(start===null||end===null)return null;if(!Number.isFinite(start)||!Number.isFinite(end)||start<=0||end<0||end>start)throw Error('Endgewicht muss zwischen 0 und dem Ausgangsgewicht liegen.');return(1-end/start)*100}
export function newSaucePlan(sessionId:string,recipe=standardSauce()):SaucePlan{return{sessionId,enabled:false,recipe:structuredClone(recipe),gramsPerPizza:recipe.yieldGrams/6,dayBefore:false,coolingMinutes:60,extraMinutes:0,brand:'',runId:null}}
export function runFor(state:SauceState,plan:SaucePlan){return state.runs.find(r=>r.id===plan.runId)??null}
export function remainingSauceTimer(batch:SauceBatch,now:number){return countdownRemaining(batch.timer,now,batch.timer.totalMs)}
function secondsFor(step:number,r:SauceRecipe,cooling:number){return step===1?5:step===2?r.cookMinutes*60:step===4?10:step===5?cooling*60:0}
export function newSauceRun(session:PizzaSession,plan:SaucePlan,now=Date.now()):SauceRun{
 if(session.scheduleRemoved||session.completed)throw Error('Bitte einen offenen Teigplan mit Backtermin wählen.');const q=sauceAmounts(plan.recipe,session.monitor.formula.count,plan.gramsPerPizza);
 return{id:crypto.randomUUID(),sessionId:session.id,brand:plan.brand,recipe:structuredClone(plan.recipe),pizzaCount:session.monitor.formula.count,gramsPerPizza:plan.gramsPerPizza,startedAt:new Date(now).toISOString(),completedAt:null,batch:0,batches:Array.from({length:q.batches},()=>({step:0,done:[],timer:{endAt:null,remainingMs:0,totalMs:0},cookMs:0,extraMinutes:0,startedAt:null,coolStartedAt:null,completedAt:null,startWeight:null,endWeight:null,ready:false,feedback:null}))};
}
function settle(batch:SauceBatch,now:number){if(batch.step===2)batch.cookMs+=batch.timer.totalMs-remainingSauceTimer(batch,now);batch.timer={endAt:null,remainingMs:0,totalMs:0}}
export function moveSauceStep(run:SauceRun,step:number,cooling:number,now=Date.now()){
 num(step,0,5,true);const b=run.batches[run.batch];if(b.completedAt)throw Error('Diese Charge ist abgeschlossen.');settle(b,now);b.step=step;if(step===2&&!b.done.includes(2))b.ready=false;if(step===5&&b.ready)b.coolStartedAt??=new Date(now).toISOString();const ms=secondsFor(step,run.recipe,cooling)*1000;const remaining=step===5&&b.coolStartedAt?Math.max(0,ms-(now-Date.parse(b.coolStartedAt))):ms;b.timer={endAt:null,remainingMs:remaining,totalMs:ms};
}
export function toggleSauceTimer(run:SauceRun,now=Date.now()){
 const b=run.batches[run.batch];if(b.completedAt||b.done.includes(b.step)||!b.timer.totalMs)throw Error('Hier ist kein aktiver Timer verfügbar.');const remaining=remainingSauceTimer(b,now);if(remaining===0)throw Error('Timer ist abgelaufen.');b.startedAt??=new Date(now).toISOString();b.timer={...b.timer,remainingMs:remaining,endAt:b.timer.endAt===null?now+remaining:null};
}
export function resetSauceTimer(run:SauceRun,now=Date.now()){const b=run.batches[run.batch];if(b.completedAt||b.done.includes(b.step)||!b.timer.totalMs)throw Error('Kein zurücksetzbarer Timer.');const ms=b.timer.totalMs;settle(b,now);b.timer={endAt:null,remainingMs:ms,totalMs:ms};if(b.step===2)b.ready=false}
export function extendSauce(run:SauceRun,minutes:15|30,now=Date.now()){
 const b=run.batches[run.batch];if(b.completedAt||b.step!==3||b.done.includes(4))throw Error('Bitte zuerst die Konsistenz kontrollieren.');if(b.extraMinutes+minutes>240)throw Error('Zusätzliche Kochzeit ist auf 240 Minuten begrenzt. Rezept und Geräteeinstellungen prüfen.');b.extraMinutes+=minutes;b.ready=false;b.done=b.done.filter(n=>n!==2&&n!==3);b.step=2;b.startedAt??=new Date(now).toISOString();b.timer={endAt:null,remainingMs:minutes*60000,totalMs:minutes*60000};
}
export function readySauce(run:SauceRun,cooling:number,now=Date.now()){const b=run.batches[run.batch];if(b.step!==3||b.completedAt)throw Error('Bitte die Konsistenzkontrolle öffnen.');b.ready=true;if(!b.done.includes(3))b.done.push(3);b.startedAt??=new Date(now).toISOString();moveSauceStep(run,4,cooling,now)}
export function finishSauceBatch(run:SauceRun,feedback:SauceFeedback|null,now=Date.now()){
 const b=run.batches[run.batch];if(b.step!==5||!b.ready||!b.startedAt||b.completedAt)throw Error('Bitte zuerst die Konsistenz bestätigen und anschließend abschmecken und abkühlen.');if(feedback)assertFeedback(feedback);settle(b,now);b.completedAt=new Date(now).toISOString();if(!b.done.includes(5))b.done.push(5);b.feedback=feedback?structuredClone(feedback):null;
 if(run.batches.every(x=>x.completedAt))run.completedAt=b.completedAt;else run.batch=run.batches.findIndex(x=>!x.completedAt);
}
function assertFeedback(v:unknown):asserts v is SauceFeedback{shape(v,['brand','consistency','taste','notes','rating','finalWeight','cookMinutes']);const f=v as SauceFeedback;text(f.brand,120,true);text(f.taste,300,true);text(f.notes,2000,true);if(!['','passend','zu-fluessig','zu-dick'].includes(f.consistency))bad();if(f.rating!==null)num(f.rating,1,5,true);optionalWeight(f.finalWeight);if(f.cookMinutes!==null)num(f.cookMinutes,.01,420)}
export function sauceEstimate(state:SauceState,recipe:SauceRecipe,batchWeight:number,brand='',now=Date.now()){
 const values:number[]=[];for(const run of state.runs){if(run.recipe.id!==recipe.id||run.recipe.revision!==recipe.revision)continue;const q=sauceAmounts(run.recipe,run.pizzaCount,run.gramsPerPizza);for(const b of run.batches){if(!b.completedAt||Date.parse(b.completedAt)>now||b.feedback?.consistency!=='passend'||(brand&&b.feedback.brand.toLocaleLowerCase()!==brand.toLocaleLowerCase()))continue;const weight=b.startWeight??q.prepare/q.batches;if(Math.abs(weight-batchWeight)>batchWeight*.2)continue;const minutes=b.feedback.cookMinutes??b.cookMs/60000;if(minutes>0&&minutes<=420)values.push(minutes)}}
 values.sort((a,b)=>a-b);return{minutes:values.length>=3?Math.ceil(((values[Math.floor((values.length-1)/2)]+values[Math.floor(values.length/2)])/2)/5)*5:recipe.cookMinutes,samples:values.length,personal:values.length>=3};
}
/** Preserve the previous calendar day's local clock in the session's stored zone. */
export function previousSauceDay(at:number,zone:string){
 const f=new Intl.DateTimeFormat('en-GB',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
 const civil=(time:number)=>{const p=Object.fromEntries(f.formatToParts(new Date(time)).filter(x=>x.type!=='literal').map(x=>[x.type,Number(x.value)]));return Date.UTC(p.year,p.month-1,p.day,p.hour,p.minute,p.second)};
 const target=civil(at)-86400000,ms=((at%1000)+1000)%1000;let candidate=at-86400000;for(let i=0;i<4;i++){const delta=target-civil(candidate);if(!delta){if([1800000,3600000,7200000].some(shift=>civil(candidate-shift)===target||civil(candidate+shift)===target))throw Error('Die Vortag-Uhrzeit ist wegen Zeitumstellung doppeldeutig. Bitte bewusst eine andere Planung wählen.');return candidate}candidate+=delta}
 if(civil(candidate)!==target)throw Error('Die Vortag-Uhrzeit existiert wegen Zeitumstellung nicht. Bitte bewusst eine andere Planung wählen.');return Math.floor(candidate/1000)*1000+ms;
}
export function sauceTiming(session:PizzaSession,plan:SaucePlan,state:SauceState,now=Date.now()){
 const run=runFor(state,plan),recipe=run?.recipe??plan.recipe,q=sauceAmounts(recipe,run?.pizzaCount??session.monitor.formula.count,run?.gramsPerPizza??plan.gramsPerPizza),estimate=sauceEstimate(state,recipe,q.prepare/q.batches,run?.brand??plan.brand,now);
 const anchor=Date.parse(session.monitor.schedule.bakeAt)-3*3600000;const start=new Date(plan.dayBefore?previousSauceDay(anchor,session.timeZone):anchor),base=Math.max(estimate.minutes,recipe.cookMinutes);const budget=(b:SauceBatch)=>Math.max(base,recipe.cookMinutes+b.extraMinutes,b.cookMs/60000+(b.step===2?b.timer.totalMs/60000:0))+plan.extraMinutes;
 const cooking=run?run.batches.reduce((n,b)=>n+budget(b),0):q.batches*(base+plan.extraMinutes);
 const minutes=q.batches*(5+15/60)+cooking+plan.coolingMinutes,end=new Date(start.getTime()+minutes*60000);
 const remainingHot=run?.batches.filter(b=>!b.completedAt).reduce((sum,b)=>{
  const expected=budget(b);
  const spent=b.cookMs/60000+(b.step===2?(b.timer.totalMs-remainingSauceTimer(b,now))/60000:0);
  const cooking=b.step<=3?Math.max(0,expected-spent):0;
  const early=b.step===0?5+5/60:b.step===1?(b.timer.totalMs?remainingSauceTimer(b,now)/60000:5/60):0;
  const seasoning=b.step<4?10/60:b.step===4?(b.timer.totalMs?remainingSauceTimer(b,now)/60000:10/60):0;
  return sum+cooking+early+seasoning;
 },0)??0;
 const existingCool=run?.batches.filter(b=>!b.completedAt&&b.coolStartedAt).reduce((m,b)=>Math.max(m,Math.max(0,plan.coolingMinutes-(now-Date.parse(b.coolStartedAt!))/60000)),0)??0;
 const remainingCool=Math.max(existingCool,remainingHot>0?plan.coolingMinutes:0);
 const projected=run?run.completedAt?Date.parse(run.completedAt):Math.max(now,Date.parse(run.startedAt))+(remainingHot+remainingCool)*60000:null;
 return{startAt:start.toISOString(),endAt:end.toISOString(),coolAt:new Date(end.getTime()-plan.coolingMinutes*60000).toISOString(),minutes,estimate,batches:q.batches,late:Date.parse(end.toISOString())>Date.parse(session.monitor.schedule.bakeAt),actualStart:run?.startedAt??null,actualEnd:run?.completedAt??null,projectedEnd:projected===null?null:new Date(projected).toISOString()};
}
export function assertSauceState(v:unknown):asserts v is SauceState{
 shape(v,['version','revision','recipes','plans','runs']);const s=v as SauceState;if(s.version!==1)bad();num(s.revision,0,1e9,true);if(!Array.isArray(s.recipes)||s.recipes.length>100||!Array.isArray(s.plans)||s.plans.length>100||!Array.isArray(s.runs)||s.runs.length>200)bad();const recipeIds=new Set(),planIds=new Set(),runIds=new Set();for(const r of s.recipes){assertSauceRecipe(r);if(recipeIds.has(r.id))bad();recipeIds.add(r.id)}
 for(const r of s.runs){shape(r,['id','sessionId','brand','recipe','pizzaCount','gramsPerPizza','startedAt','completedAt','batch','batches']);id(r.id);id(r.sessionId);text(r.brand,120,true);if(runIds.has(r.id))bad();runIds.add(r.id);assertSauceRecipe(r.recipe);iso(r.startedAt);date(r.completedAt);const q=sauceAmounts(r.recipe,r.pizzaCount,r.gramsPerPizza);if(!Array.isArray(r.batches)||r.batches.length!==q.batches)bad();num(r.batch,0,r.batches.length-1,true);
 for(const [batchIndex,b] of r.batches.entries()){shape(b,['step','done','timer','cookMs','extraMinutes','startedAt','coolStartedAt','completedAt','startWeight','endWeight','ready','feedback']);num(b.step,0,5,true);if(!Array.isArray(b.done)||new Set(b.done).size!==b.done.length)bad();for(const step of b.done)num(step,0,5,true);if(b.ready&&!b.done.includes(3))bad();num(b.cookMs,0,30*3600000);num(b.extraMinutes,0,240,true);if(typeof b.ready!=='boolean')bad();date(b.startedAt);date(b.coolStartedAt);date(b.completedAt);if(b.startedAt&&b.startedAt<r.startedAt||b.completedAt&&(!b.startedAt||!b.ready||b.completedAt<b.startedAt)||b.coolStartedAt&&(!b.startedAt||b.coolStartedAt<b.startedAt))bad();optionalWeight(b.startWeight);optionalWeight(b.endWeight);if(b.endWeight!==null&&b.endWeight>(b.startWeight??sauceBatchAmounts(r.recipe,r.pizzaCount,r.gramsPerPizza,batchIndex).prepare))bad();shape(b.timer,['endAt','remainingMs','totalMs']);num(b.timer.totalMs,0,4*3600000,true);num(b.timer.remainingMs,0,b.timer.totalMs);if(b.timer.endAt!==null)num(b.timer.endAt,1,8.64e15,true);if(b.timer.totalMs>0&&![1,2,4,5].includes(b.step)||b.timer.endAt!==null&&(!b.timer.totalMs||b.completedAt))bad();if(b.completedAt&&(!b.coolStartedAt||b.step!==5))bad();if(b.feedback!==null)assertFeedback(b.feedback)}
 if((r.completedAt!==null)!==r.batches.every(b=>b.completedAt!==null)||r.completedAt&&(r.completedAt<r.startedAt||r.batches.some(b=>b.completedAt!>r.completedAt!)))bad();}
 for(const p of s.plans){shape(p,['sessionId','enabled','recipe','gramsPerPizza','dayBefore','coolingMinutes','extraMinutes','brand','runId']);id(p.sessionId);if(planIds.has(p.sessionId))bad();planIds.add(p.sessionId);assertSauceRecipe(p.recipe);if(typeof p.enabled!=='boolean'||typeof p.dayBefore!=='boolean')bad();num(p.gramsPerPizza,10,250);num(p.coolingMinutes,15,240,true);num(p.extraMinutes,0,120,true);text(p.brand,120,true);if(p.runId!==null){id(p.runId);if(!s.runs.some(r=>r.id===p.runId&&r.sessionId===p.sessionId))bad()}}
}
