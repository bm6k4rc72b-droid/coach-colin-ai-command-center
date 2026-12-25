import { R } from './camera-recipes.js';
import { SHOTS, plannedShots } from './shots.js';

export function lensFields(drawn) {
  return drawn ? ['look','mm'] : ['body','look','mm','f'];
}
export function lensOptions(plan,pick,saved={}) {
  const numbers=(list,...extra)=>[...new Set([...list,...extra.filter(Number.isFinite)])].sort((a,b)=>a-b);
  return {body:['Full frame','Super 35'],look:['natural','soft','crisp'],
    mm:numbers([16,18,24,28,35,50,70,85,100,135,200],plan.mm,pick.mm,saved.mm),
    f:numbers([1.4,2,2.8,4,5.6,8,11,16,22],plan.f,saved.f)};
}
export function lensPlan({camera='',see='',beat=''}) {
  const plan={};
  const sensor=/\b(?:super[\s-]*35|s35)(?:\s*mm)?\b/gi;
  const normalized=camera.replaceAll('ƒ','f').replace(/[‐‑]/g,'-').replace(/(\d)-mm\b/gi,'$1 mm');
  const withoutSensor=normalized.replace(sensor,'');
  // Film gauge describes the stock, not the focal length.
  // A zoom's range can precede the actual setting, e.g. "24–70 mm zoom at 50 mm".
  const settings=withoutSensor.replace(/\b(?:8|16|35|65|70)\s*mm\s+film\b/gi,'')
    .replace(/\b\d+(?:\.\d+)?\s*(?:mm\s*)?(?:to|[–—-])\s*\d+(?:\.\d+)?\s*mm\s+zoom\b/gi,'');
  const single=(key,re,min,max)=>{
    const values=[...settings.matchAll(re)].map(m=>Number(m[1]));
    if(new Set(values).size===1 && values[0]>=min && values[0]<=max)plan[key]=values[0];
  };
  // Either end of a range may carry the unit, as in "24 mm–70" or "24–70 mm".
  if(!/\d\s*mm\s*(?:to|or|[\/–—-])\s*\d|\d\s*(?:to|or|[\/–—-])\s*\d+(?:\.\d+)?\s*mm/i.test(settings))
    single('mm',/(?<![-−.])\b(\d+(?:\.\d+)?)\s*mm\b/gi,8,600);
  if(!/\bf\s*\/?\s*\d+(?:\.\d+)?\s*(?:to|or|[\/–—-])\s*\d/i.test(settings))
    single('f',/\bf\s*\/?\s*(\d+(?:\.\d+)?)\b/gi,0.7,64);
  const full=/\bfull[- ]frame\b/i.test(normalized),super35=withoutSensor!==normalized;
  if(full!==super35)plan.body=full?'Full frame':'Super 35';
  const looks=new Set([...camera.matchAll(/\b(natural|soft|crisp)\s+(?:lens|look)\b/gi)].map(m=>m[1].toLowerCase()));
  if(looks.size===1)[plan.look]=looks;
  const sig=SHOTS[plannedShots('SHOT: '+camera)[0]?.key];
  const focal=Number(sig?.lens.match(/(\d+)\s*mm/i)?.[1]);
  if(focal)return {plan,pick:{mm:focal,why:sig.says}};
  const cues=/\b(wide|ews|ws|cu|close[- ]?up|insert)\b/i.test(camera)?camera:camera+' '+beat+' '+see;
  const job=/\b(wide|ews|ws|room|landscape)\b/i.test(cues)?'documentary':
    /\b(chase|run|fight|action)\b/i.test(cues)?'action':
    /\b(cu|close[- ]?up|face|eyes?|tear)\b/i.test(cues)?'truth':
    /\b(insert|detail|product)\b/i.test(cues)?'product':'calm';
  const recipe=R[job];
  return {plan,pick:{mm:parseInt(recipe[2],10),why:job==='documentary'?
    'Show the whole space so the viewer can place the subject.':recipe[5]}};
}
// Thin lens, all lengths in mm. Keep a 1.5 m field height at focus.
// Project other planes onto the same sensor. Blur is the circle of confusion in pixels.
export function optics(mm,f,width=36) {
  const d=mm*(1+1500/(width*9/16)),back=d+5000;
  return {background:d/back,foreground:d/(d-350),
    blur:mm*mm*5000/(f*back*(d-mm))*640/width};
}
export function latestLenses(messages) {
  return new Map(messages.filter(m=>m.kind==='lens'&&m.who==='maker'&&!m.undone).map(m=>[m.shot,m]));
}
export function lensSentence({mm,f,look,body}) {
  return 'Use '+mm+' mm'+(f?' at f/'+f:'')+(body?' on '+body:'')+(look?' with a '+look+' look':'')+'.';
}
export function lensRequest(tree,n,lens,messages=[]) {
  const shot=tree?.shots.find(s=>s.n===n);
  if(!Number.isSafeInteger(n)||!shot||!lens||typeof lens!=='object'||Array.isArray(lens))throw Error('Choose a shot and lens.');
  const fields=lensFields(tree.drawn),{plan,pick}=lensPlan(shot);
  const options=lensOptions(plan,pick,latestLenses(messages).get(n)?.lens);
  if(!Object.hasOwn(lens,'mm')||Object.keys(lens).some(k=>!fields.includes(k)||!options[k].includes(lens[k])))
    throw Error('Choose one of the listed lens settings.');
  return 'Owner choice for Shot '+n+(shot.tries?.length?' (needs making again)':'')+' — '+lensSentence(lens);
}
