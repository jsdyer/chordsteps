// Karplus–Strong string synthesis with one new excitation per note.
let context;
let players=[];
export async function ready(){
  context ??= new AudioContext();
  await context.resume();
}
export function silence(){
  if (!context) return;
  for (const [node,gain] of players) {
    gain.gain.setTargetAtTime(0,context.currentTime,.009);
    node.stop(context.currentTime+.05);
  }
  players=[];
}
export function strum(notes){
  const rate=context.sampleRate;
  notes.filter(n=>n!==null).forEach((midi,i)=>{
    const hz=440 * 2**((midi-69)/12);
    const delay=Math.max(2,Math.round(rate/hz-.5));
    const buffer=context.createBuffer(1,Math.floor(rate*2.5),rate);
    const string=buffer.getChannelData(0);
    let mean=0;
    for(let j=0;j<delay;j++){ string[j]=2*Math.random()-1; mean+=string[j]/delay; }
    for(let j=0;j<delay;j++) string[j]-=mean;
    for(let j=delay;j<string.length;j++) string[j]=.498*(string[j-delay]+(string[j-delay-1]??0));
    const source=context.createBufferSource(),amp=context.createGain();
    const time=context.currentTime+.01+i*.034;
    source.buffer=buffer;
    amp.gain.setValueAtTime(0,time);
    amp.gain.linearRampToValueAtTime(.18,time+.004);
    amp.gain.exponentialRampToValueAtTime(.001,time+2.46);
    source.connect(amp).connect(context.destination);
    players.push([source,amp]);
    source.onended=()=>{ players=players.filter(([node])=>node!==source); };
    source.start(time);
  });
}
