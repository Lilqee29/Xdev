import test from 'node:test';
import assert from 'node:assert/strict';
import {searchFaq,faqForLog,validRegistration} from '../src/deploymentSupport.ts';
test('FAQ search matches 409, widget and hotspot symptoms without unrelated categories',()=>{
  assert.deepEqual(searchFaq('409','All').map(e=>e.id),['registration']);
  assert.deepEqual(searchFaq('hotspot','Wi-Fi').map(e=>e.id),['network']);
  assert.deepEqual(searchFaq('widget','App features').map(e=>e.id),['widgets']);
  assert.equal(searchFaq('409','USB').length,0);
});
test('only known safe diagnostic prefixes map to specific help',()=>{
  assert.equal(faqForLog('Provisioning rejected (HTTP 409): details'),'registration');
  assert.equal(faqForLog('USB Run timed out. Check device listing'),'usb-stall');
  assert.equal(faqForLog('Signed IPA command failed before installation.'),'connected');
  assert.equal(faqForLog('arbitrary HTTP 409'),undefined);
});
test('registration counts are consistent and distinguish unavailable from empty',()=>{
  const base={total:0,eligible:0,disabled:0,other:0,unknown:0};
  for(const state of ['empty','unavailable'])assert.ok(validRegistration({...base,state}));
  assert.ok(validRegistration({...base,state:'eligible',total:1,eligible:1}));
  assert.ok(validRegistration({...base,state:'noEligible',total:1,disabled:1}));
  assert.ok(validRegistration({...base,state:'inconclusive',total:1,unknown:1}));
  for(const report of [{...base,state:'eligible'},{...base,state:'empty',total:1,eligible:1},{...base,state:'unavailable',total:1,disabled:1},{...base,state:'noEligible',total:1,unknown:1},{...base,state:'empty',total:-1},{...base,state:'empty',eligible:'0'},null])assert.equal(validRegistration(report),false);
});
