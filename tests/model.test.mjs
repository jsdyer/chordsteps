import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {anchors, delta, easiest, motions, pitches, presets, readPair, span} from '../web/model.mjs';
const {chords}=JSON.parse(readFileSync(new URL('../web/shapes.json',import.meta.url)));
const shape=s=>chords[s].shapes[0];
test('all shapes agree with the physical strings and pitch spellings',()=>{
  for (const pair of presets)for(const sym of pair) assert.ok(Object.hasOwn(chords,sym));
  for(const chord of Object.values(chords)){
    assert.match(chord.url,/^https:\/\/openguitarchords\.com\/chords\//);
    assert.ok(chord.shapes.length>0);
    for(const v of chord.shapes){
      assert.equal(v.fingers.length,6);
      assert.equal(v.notes.length,6);
      assert.equal(v.frets.length,6);
      for(const [i,midi] of pitches(v).entries()){
        const note=v.notes[i];
        if(midi===null) assert.equal(note,null);
        else assert.equal(('C D EF G A B'.indexOf(note[0])+(note.includes('#')?1:0)-(note.includes('b')?1:0)+12)%12,midi%12);
        assert.equal(Boolean(v.fingers[i]),v.frets[i]>0);
        assert.ok(v.fingers[i]>=0&&v.fingers[i]<=4);
      }
      for(const [i,f] of v.fingers.entries()) if(f) assert.equal(span(v,f).fret,v.frets[i]);
    }
  }
});
test('default move and direction',()=>{
  assert.deepEqual(anchors(shape('C'),shape('Am')),[false,false,true,false,true,false]);
  assert.deepEqual(motions(shape('C'),shape('Am')).map(x=>x.action),['Keep','Keep','Move']);
  assert.equal(motions(shape('C'),shape('Am'))[2].detail,'A, fret 3 → G, fret 2');
  assert.deepEqual(pitches(shape('C')),[null,48,52,55,60,64]);
  assert.equal(delta(60,62),'Up 2 semitones');
  assert.equal(delta(61,60),'Down 1 semitone');
  assert.equal(delta(null,60),'Start playing');
});
test('barre, lift, add and nearest alternate',()=>{
  assert.deepEqual(span(shape('F'),1),{first:0,last:5,fret:1});
  assert.equal(motions(shape('E'),shape('Em'))[0].action,'Lift');
  assert.equal(motions(shape('Em'),shape('E'))[0].action,'Add');
  assert.equal(easiest(chords.C.shapes[3],chords.C.shapes),3);
});
test('valid, unsupported and expanded chord selections',()=>{
  const expanded={...chords,Custom:chords.F};
  assert.equal(readPair('#from=Custom',expanded)[0].symbol,'Custom');
  assert.equal(readPair('#from=constructor&to=Unknown',chords)[0].symbol,'C');
  assert.deepEqual(readPair('#from=F%23&to=G%2FB&fromPos=2&toPos=999',chords),[{symbol:'F#',index:1},{symbol:'G/B',index:0}]);
});
