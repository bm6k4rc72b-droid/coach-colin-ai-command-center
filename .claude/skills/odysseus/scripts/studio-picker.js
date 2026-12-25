function openLens(shot,saved){
 const {plan,pick,n}=shot,drawn=data.tree.drawn,fields=lensFields(drawn);
 const options=lensOptions(plan,pick,saved),value={},controls=[];
 const panel=el('div','lensPanel'),wheels=el('div','lensWheels'),scene=el('div','lensScene');
 const canvas=el('canvas'),caption=el('div'),summary=el('p');
 canvas.width=640;canvas.height=360;canvas.setAttribute('role','img');
 summary.setAttribute('aria-live','polite');
 const save=button('Send lens request',()=>send({kind:'lens',shot:n,lens:value}),'primary');
 const names={mm:'Focal length',f:'Aperture',body:'Camera',look:'Lens look'};
 const describe=(key,v)=>!v?'Unspecified':key==='mm'?
   (v<35?'Wide, shows the room':v<70?'Natural view':'Close, brings the background nearer')+' · '+v+' mm':
   key==='f'?(v<=2.8?'Soft background':v<=5.6?'Some detail':'More in focus')+' · f/'+v:v;
 function update(){
  for(const render of controls)render();
  save.disabled=!value.mm;
  const mm=value.mm||pick.mm,f=value.f||4;
  const view=optics(mm,f,value.body==='Super 35'?24.9:36);
  drawLens(canvas,view,drawn,value.look);
  caption.textContent='example, not your shot · '+mm+' mm'+(drawn?'':' · f/'+f)+
    (!value.mm||(!drawn&&(!value.f||!value.body))?' (unset values for preview only)':'');
  summary.textContent=[value.mm?describe('mm',value.mm):'Choose a focal length',value.f&&describe('f',value.f)].filter(Boolean).join('  /  ');
  canvas.ariaLabel='Person in front of houses. '+caption.textContent+'. '+summary.textContent
 }
 for(const key of fields){
  const values=[undefined,...options[key]],col=el('div'),dial=el('div','lensDial');
  const initial=saved?saved[key]:plan[key];
  if(initial!==undefined)value[key]=initial;
  col.append(el('b','',names[key]),dial);wheels.append(col);
  dial.tabIndex=0;dial.setAttribute('role','slider');dial.ariaLabel=names[key];
  dial.setAttribute('aria-orientation','vertical');dial.setAttribute('aria-valuemin',0);dial.setAttribute('aria-valuemax',values.length-1);
  const index=()=>values.indexOf(value[key]);
  const step=delta=>{
   const next=values[Math.max(0,Math.min(values.length-1,index()+delta))];
   if(next===undefined)delete value[key];else value[key]=next;
   update()
  };
  controls.push(()=>{
   const i=index();
   dial.setAttribute('aria-valuenow',i);dial.setAttribute('aria-valuetext',describe(key,value[key]));
   dial.replaceChildren(...[-1,0,1].map(d=>{
    const v=values[i+d];
    return el('span','',v===undefined?(i+d===0?'Unset':''):key==='mm'?v+' mm':key==='f'?'f/'+v:v)
   }))
  });
  dial.onkeydown=e=>{
   const delta={ArrowDown:-1,ArrowUp:1,ArrowLeft:-1,ArrowRight:1,Home:-values.length,End:values.length}[e.key];
   if(delta){e.preventDefault();step(delta)}
  };
  dial.onwheel=e=>{e.preventDefault();if(e.deltaY)step(Math.sign(e.deltaY))};
  let start,drag;
  dial.onpointerdown=e=>{dial.focus();dial.setPointerCapture(e.pointerId);start=e.clientY;drag=false};
  dial.onpointermove=e=>{
   if(!dial.hasPointerCapture(e.pointerId))return;
   const delta=Math.trunc((start-e.clientY)/36);
   if(delta){drag=true;start-=delta*36;step(delta)}
  };
  dial.onpointerup=e=>{if(!drag)step(Math.floor((e.clientY-dial.getBoundingClientRect().top)/dial.clientHeight*3)-1)}
 }
 scene.append(canvas,caption);panel.append(wheels,scene);
 const hint=el('p','',drawn?'This is drawn in 2D. Camera body and aperture do not affect the drawing.':'Scroll, drag or use the arrow keys. The middle row is your choice.');
 const suggest=button('Use suggestion',()=>{value.mm=pick.mm;update()});
 update();
 show(el('h2','','Shot '+n+' · Choose a lens'),el('p','',shot.camera||'No camera plan yet.'),panel,summary,
  row(suggest,el('span','','Odysseus suggests '+pick.mm+' mm. '+pick.why)),
  hint,row(save,el('span','','No approval, render or spending.')));
}
function drawLens(canvas,view,drawn,look){
 const c=canvas.getContext('2d');
 const rect=(color,...p)=>{c.fillStyle=color;c.fillRect(...p)};
 const circle=(color,x,y,r)=>{c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()};
 const sky=c.createLinearGradient(0,0,0,300);
 sky.addColorStop(0,'#68899c');sky.addColorStop(1,'#ffdaaa');
 rect(sky,0,0,640,360);rect('#536e67',0,210,640,150);
 c.save();c.translate(320,210);c.scale(view.background,view.background);
 if(!drawn)c.filter='blur('+view.blur/4+'px)';
 circle('#ffe1a5',210,-157,58);
 for(let i=-16;i<=16;i++){
  const x=i*175,h=160+65*Math.cos(i*5);
  rect(i%2?'#8c5e50':'#b88162',x,-h,172,h+60);
  rect('#384454',x-8,-h,188,18);
  for(let j=0;j<3;j++)for(let k=0;k<2;k++)rect(j===1?'#ffcf82':'#314051',x+20+j*48,-h+34+k*54,26,36)
 }
 c.restore();
 c.save();
 if(look==='soft')c.filter='blur(1.8px)';
 if(look==='crisp')c.filter='contrast(125%)';
 circle('#342532',309,108,55);circle('#da9267',327,119,44);
 circle('#342532',306,83,36);circle('#342532',346,114,4);
 rect('#bd735a',301,144,36,56);
 circle('#153b46',319,276,105);rect('#153b46',214,276,210,90);
 rect('#e2a449',281,178,81,28);rect('#e2a449',290,198,28,121);
 c.restore();
 c.save();c.translate(320,210);c.scale(view.foreground,view.foreground);
 for(let i=0;i<8;i++)circle(i%2?'#273d37':'#38584b',-292+17*i,112+40*Math.sin(i),49);
 c.restore()
}
