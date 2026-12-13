import {anchors, delta, digits, easiest, motions, pitches, presets, readPair, span, tuning} from './model.mjs';
import {ready, silence, strum} from './play.mjs';

const $ = id => document.getElementById(id);
const sides = ['from','to'];
const pretty = s => s.replaceAll('#','♯').replace(/([A-G])b/g,'$1♭');
function tag(type,text='',classes='') {
  const e=document.createElement(type); e.textContent=text; e.className=classes; return e;
}
function svg(type,attributes,text='') {
  const el=document.createElementNS('http://www.w3.org/2000/svg',type);
  for(const [k,v] of Object.entries(attributes)) el.setAttribute(k,v);
  el.textContent=text;
  return el;
}

let chords, pair, noteMode, timer, generation=0, tick=0, looping=false;
const beats=()=>Number($('beats').value);
const settings=()=>pair.map(p=>chords[p.symbol].shapes[p.index]);
function loadPair(){
  const params=new URLSearchParams(location.hash.slice(1));
  pair=readPair(location.hash,chords);
  noteMode=params.get('view')==='notes';
  $('left').checked=params.get('hand')==='left';
  const speed=Number(params.get('bpm'));
  $('bpm').value=speed>=40 && speed<=160 ? speed : 72;
  $('beats').value=['1','2','3','4','8'].includes(params.get('beats')) ? params.get('beats') : '4';
  refresh();
}
function link(){
  const params=new URLSearchParams();
  pair.forEach(({symbol,index},i)=>{
    params.set(sides[i],symbol);
    if(index) params.set(sides[i]+'Pos',index+1);
  });
  if(noteMode) params.set('view','notes');
  if($('left').checked) params.set('hand','left');
  if($('bpm').value!=='72')params.set('bpm',$('bpm').value);
  if(beats()!==4)params.set('beats',beats());
  $('share').href='#'+params.toString();
  if (location.hash!==$('share').hash) history.replaceState(null,'',$('share').href);
}
function draw(side,shape,held) {
  const first=Math.max(1,Math.min(...shape.frets.filter(n=>n>0)));
  const rows=Math.max(4, Math.max(...shape.frets.filter(n=>n>0))-first+1);
  const x=i=>42+($('left').checked?5-i:i)*39;
  const pitch=180/rows;
  const y=n=>40+pitch*(n-first+.5);
  const board=svg('svg',{viewBox:'0 0 264 268',class:'neck',role:'group','aria-label':'Strings of '+pretty(pair[side].symbol)});
  const circle=(cx,cy,r,cls)=>svg('circle',{cx,cy,r,class:cls});
  const line=(x1,y1,x2,y2,w,cls)=>svg('line',{x1,y1,x2,y2,'stroke-width':w,class:cls});
  const label=(x,y,t,cls)=>svg('text',{x,y,class:cls,'text-anchor':'middle','dominant-baseline':'central'},t);
  board.append(svg('rect',{x:25,y:40,width:229,height:180,rx:5,class:'wood'}));
  for(let i=0;i<rows;i++){
    const n=i+first;
    board.append(line(25,40+pitch*i,254,40+pitch*i,i===0&&first===1?6:2,i===0&&first===1?'nut':'fret'));
    board.append(label(11,y(n),n,'position'));
    if([3,5,7,9,15,17,19,21].includes(n))board.append(circle(139.5,y(n),6,'inlay'));
    if(n===12)board.append(circle(100.5,y(n),5,'inlay'),circle(178.5,y(n),5,'inlay'));
  }
  board.append(line(25,220,254,220,2,'fret'));
  for(let i=0;i<6;i++)board.append(line(x(i),42,x(i),220,3.4-.45*i,'wire'));
  for(let i=1;i<=4;i++){
    const s=span(shape,i);
    if(s && s.first!==s.last)board.append(line(x(s.first),y(s.fret),x(s.last),y(s.fret),21,'barre'));
  }
  const pitchesHere=pitches(shape);
  shape.frets.forEach((n,i)=>{
    const g=svg('g',{class:'string', 'data-finger':shape.fingers[i]});
    const sound=n!=='x', freq=pitchesHere[i], finger=shape.fingers[i];
    const text=tuning[i]+' string, '+(sound ? (n?'fret '+n+', '+digits[finger]:'open')+', '+shape.notes[i] : 'skip');
    const stringLabel=sound?pretty(shape.notes[i]):'–';
    if(n==='x' || n===0){
      g.append(label(x(i),17,n===0?'○':'×','empty'));
    } else {
      if(held[i]) g.append(circle(x(i),y(n),18,'anchor'));
      g.append(circle(x(i),y(n),14.5,'finger'));
      g.append(label(x(i),y(n),noteMode?stringLabel:finger,'number'+(noteMode&&stringLabel.length>1?' small':'')));
    }
    g.append(label(x(i),243,stringLabel,'note'),label(x(i),261,'EADGBe'[i],'open-name'));
    g.prepend(svg('title',{},text));
    g.append(svg('rect',{x:x(i)-18,y:2,width:36,height:263,rx:7,class:'hit'}));
    if(sound){
      g.setAttribute('role','button');g.setAttribute('tabindex',0);
      g.setAttribute('aria-label','Play '+text);
      g.addEventListener('click',()=>playNotes([freq],text));
      g.addEventListener('keydown',e=>{if(['Enter',' '].includes(e.key)){ e.preventDefault(); playNotes([freq],text); }});
    } else {g.setAttribute('role','img'); g.setAttribute('aria-label',text);}
    board.append(g);
  });
  $(sides[side]+'Diagram').replaceChildren(board);
}

function initBoard(side){
  const id=sides[side], parent=$(id);
  const line=tag('div','','caption'),label=tag('label',id.toUpperCase(),'tag'), select=tag('select');
  label.htmlFor=select.id=id+'Chord';
  const groups=new Map();
  for(const [sym,record] of Object.entries(chords)){
    if(!groups.has(record.root)){
      const opt=tag('optgroup');
      opt.label=pretty(record.root);
      groups.set(record.root,opt); select.append(opt);
    }
    groups.get(record.root).append(new Option(pretty(sym),sym));
  }
  select.onchange=()=>{
    pair[side]={symbol:select.value,index:0};
    refresh();
  };
  const listen=tag('button','Play','listen');
  listen.id=id+'Play';
  listen.onclick=()=>playNotes(pitches(settings()[side]),pretty(pair[side].symbol));
  line.append(label,listen);
  const position=tag('select','','position-select');
  position.id=id+'Position';position.setAttribute('aria-label',id+' chord position');
  position.onchange=()=>{ pair[side].index=Number(position.value); refresh(); };
  const source=tag('a','','source');
  source.id=id+'Source';
  const diagram=tag('div');
  diagram.id=id+'Diagram';
  parent.append(line,select,source,position,diagram);
}
function fingerSummary(a,b){
  delete $('studio').dataset.trace;
  $('moves').replaceChildren();
  for(const m of motions(a,b)){
    const row=tag('button','','move action-'+m.action);
    row.setAttribute('aria-pressed','false');
    row.onclick=()=>{
      const active=row.getAttribute('aria-pressed')==='true';
      for (const entry of $('moves').children) entry.setAttribute('aria-pressed','false');
      if(active) delete $('studio').dataset.trace;
      else {
        $('studio').dataset.trace=m.finger;
        row.setAttribute('aria-pressed','true');
      }
    };
    const description=tag('span');
    description.append(tag('strong',m.action+' '+m.name.toLowerCase()),tag('span',m.detail));
    row.append(tag('span',m.finger,'bubble'),description);
    $('moves').append(row);
  }
  $('closest').disabled=chords[pair[1].symbol].shapes.length<=1;
  $('explain').textContent=$('closest').disabled?'One position available for '+pretty(pair[1].symbol)+'.':'Compare positions by how many fingers change.';
  $('transition').textContent=pair.map(p=>pretty(p.symbol)).join(' → ');
  function desc(shape,i){
    const midi=pitches(shape)[i];
    if(midi===null)return 'Skip';
    return pretty(shape.notes[i])+(Math.floor(midi/12)-1)+(shape.frets[i]?' · fret '+shape.frets[i]:' · open');
  }
  $('first').textContent=pretty(pair[0].symbol)+' · first';
  $('second').textContent=pretty(pair[1].symbol)+' · next';
  $('pitches').replaceChildren(...tuning.map((label,i)=>{
    const row=tag('tr'); const head=tag('th',label);
    head.scope='row'; row.append(head,tag('td',desc(a,i)),tag('td',desc(b,i)),tag('td',delta(pitches(a)[i],pitches(b)[i])));
    return row;
  }));
}

function refresh(){
  stop();
  const shapes=settings(), held=anchors(...shapes);
  pair.forEach(({symbol,index},i)=>{
    const id=sides[i], source=chords[symbol], position=$(id+'Position');
    $(id+'Chord').value=symbol;
    $(id+'Source').href=source.url;
    $(id+'Source').textContent=pretty(source.name);
    $(id+'Play').setAttribute('aria-label','Play '+source.name);
    position.replaceChildren(...source.shapes.map((shape,n)=>{
      const label=shape.frets.includes(0)?'Open':'Fret '+Math.min(...shape.frets.filter(f=>f>0));
      return new Option((n+1)+' · '+label,n);
    }));
    position.disabled=position.options.length===1;
    position.value=index;
    draw(i,shapes[i],held);
  });
  $('notes').setAttribute('aria-pressed',noteMode);
  $('fingers').setAttribute('aria-pressed',!noteMode);
  $('speed').value=$('bpm').value;
  $('dots').replaceChildren(...Array.from({length:beats()},()=>tag('i')));
  [...$('presets').children].forEach((e,i)=>{
    e.setAttribute('aria-pressed',pair.every((p,j)=>p.symbol===presets[i][j]&&p.index===0));
  });
  fingerSummary(...shapes);
  link();
}

function stop(){
  generation++;
  clearTimeout(timer); timer=null; silence();
  $('play').textContent='Hear change';
  $('loop').setAttribute('aria-pressed','false');
  $('loop').textContent='↻ Loop';
  $('cue').textContent='Ready';
  for(const i of $('dots').children)i.classList.remove('on');
  for(const side of sides) $(side).classList.remove('playing');
}
async function unlock(){
  const gen=generation;
  try { await ready(); return gen===generation; }
  catch { $('cue').textContent='Audio unavailable'; return false; }
}
async function playNotes(notes,description){
  stop();
  if(!await unlock())return;
  strum(notes); $('heard').textContent='Playing '+description;
}
function pulse(){
  if(tick>=beats()*2&&!looping){ stop(); return; }
  const side=Math.floor(tick/beats())%2;
  if(tick%beats()===0){
    silence();
    strum(pitches(settings()[side]));
    $('cue').textContent=pretty(pair[side].symbol);
    sides.forEach((id,j)=>$(id).classList.toggle('playing',side===j));
  }
  [...$('dots').children].forEach((el,i)=>el.classList.toggle('on',i===tick%beats()));
  tick++;timer=setTimeout(pulse,60000/Number($('bpm').value));
}
async function startLoop(repeat){
  const wasPlaying=timer!==null && repeat===looping;
  stop();
  if(wasPlaying || !await unlock())return;
  tick=0;looping=repeat;
  if(looping){
    $('loop').setAttribute('aria-pressed','true');
    $('loop').textContent='■ Stop';
  } else $('play').textContent='■ Stop';
  pulse();
}

function init(data){
  chords=data.chords;
  [0,1].forEach(initBoard);
  function set(names){ pair=names.map(symbol=>({symbol,index:0})); refresh(); }
  for(const names of presets){
    const e=tag('button',names.map(pretty).join(' → '));
    e.onclick=()=>set(names);$('presets').append(e);
  }
  $('random').onclick=()=>{
    const names=Object.keys(chords),first=names.splice(Math.floor(Math.random()*names.length),1)[0];
    set([first,names[Math.floor(Math.random()*names.length)]]);
  };
  $('fingers').onclick=()=>{ noteMode=false;refresh(); };
  $('notes').onclick=()=>{ noteMode=true;refresh(); };
  $('left').onchange=refresh;
  $('swap').onclick=()=>{ pair.reverse();refresh(); };
  $('beats').onchange=refresh;
  $('bpm').oninput=()=>{ $('speed').value=$('bpm').value; };
  $('bpm').onchange=link;
  $('closest').onclick=()=>{
    const choices=chords[pair[1].symbol].shapes, best=easiest(settings()[0],choices);
    pair[1].index=best;refresh();
    $('explain').textContent='Position '+(best+1)+' of '+choices.length+' changes the fewest finger spans. Ties favour shorter travel.';
  };
  $('loop').onclick=()=>startLoop(true);
  $('play').onclick=()=>startLoop(false);
  document.addEventListener('keydown',e=>{if(e.key==='Escape')stop();});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
  window.addEventListener('pagehide',stop);
  window.addEventListener('hashchange',loadPair);
  $('credit').textContent=Object.keys(chords).length+' chords and '+Object.values(chords).reduce((n,c)=>n+c.shapes.length,0)+' positions from Open Guitar Chords, retrieved '+data.retrieved+'. Select a chord name below its symbol for the original reference.';
  $('studio').hidden=false;
  $('loading').hidden=true;
  loadPair();
}
try {
  $('loading').textContent='Loading guitar shapes…';
  const response=await fetch('./shapes.json');
  if(!response.ok) throw Error('Missing reference');
  init(await response.json());
} catch(error) {
  $('loading').hidden=false;
  $('loading').textContent='Could not open the chord reference. Reload the page to try again.';
  console.error(error);
}
