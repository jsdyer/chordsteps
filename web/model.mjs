export const presets = [['C','Am'], ['Em','G'], ['G','D'], ['Dm','F'], ['A','E7'], ['C','Cmaj7']];
export const tuning = ['low E', 'A', 'D', 'G', 'B', 'high E'];
export const digits = ['','Index','Middle','Ring','Pinky'];
export const midi = [40,45,50,55,59,64];

export function pitches(shape) {
  return shape.frets.map((n,i) => n === 'x' ? null : n + midi[i]);
}
export function anchors(a,b) {
  return a.fingers.map((n,i) => Boolean(n && n === b.fingers[i] && a.frets[i] === b.frets[i]));
}
export function span(shape,n) {
  const at = shape.fingers.flatMap((f,i)=>f === n ? [i] : []);
  if (!at.length) return null;
  return {first:at[0],last:at.at(-1),fret:shape.frets[at[0]]};
}
export function placement({first,last,fret}) {
  return (first === last ? tuning[first] : tuning[first]+' through '+tuning[last]) + ', fret '+fret;
}
export function motions(a,b) {
  return digits.slice(1).flatMap((name,i)=>{
    const first=span(a,i+1),last=span(b,i+1);
    if (!first && !last) return [];
    let action='Move', detail;
    if (!first) { action='Add'; detail=placement(last); }
    else if (!last) { action='Lift'; detail=placement(first); }
    else if (first.fret===last.fret && first.first===last.first && first.last===last.last) {
      action='Keep'; detail=placement(first);
    } else if (first.fret===last.fret && first.first===first.last && last.first===last.last) {
      detail=tuning[first.first]+' to '+tuning[last.first]+', fret '+first.fret;
    } else {
      action=first.fret===last.fret && first.first<=last.last && last.first<=first.last ? 'Adjust' : 'Move';
      detail=placement(first)+' → '+placement(last);
    }
    return [{finger:i+1,name,action,detail}];
  });
}
export function easiest(a,choices) {
  // Count changed finger spans, then compare travel of both ends of each span.
  const scores=choices.map((b,i)=>{
    const changes=motions(a,b).filter(m=>m.action!=='Keep');
    let travel=0;
    for(const m of changes){
      const x=span(a,m.finger),y=span(b,m.finger);
      travel+= x&&y ? Math.abs(x.first-y.first)+Math.abs(x.last-y.last)+2*Math.abs(x.fret-y.fret) : 2;
    }
    return {i,changes:changes.length,travel};
  });
  return scores.sort((x,y)=>x.changes-y.changes || x.travel-y.travel)[0].i;
}
export function readPair(hash,chords){
  const params=new URLSearchParams(hash.replace(/^#/,''));
  return ['from','to'].map((key,i)=>{
    const name=params.get(key);
    const symbol=Object.hasOwn(chords,name)?name:presets[0][i];
    const p=Number(params.get(key+'Pos'))-1;
    return {symbol,index:Number.isInteger(p) && p>=0 && p<chords[symbol].shapes.length ? p : 0};
  });
}
export function delta(from,to){
  if(from===null) return to===null?'Skip both':'Start playing';
  if(to===null) return 'Stop playing';
  const d=to-from;
  return d===0?'Same pitch':(d>0?'Up ':'Down ')+Math.abs(d)+(Math.abs(d)===1?' semitone':' semitones');
}
