import assert from 'node:assert/strict';
import test from 'node:test';
import { clockFieldsFor, countdownParts, dateShortcut, localTargetMs, readCountdowns, sortCountdowns, validateCountdownSchedule } from '../src/utils/countdown.ts';

test('uses a valid local leap date down to the selected second', () => {
  const local = new Date(2028, 1, 29, 13, 15, 52);
  assert.equal(localTargetMs(clockFieldsFor(local.getTime())), local.getTime());
});
test('rejects invalid dates, times, and partially typed fields without rolling forward', () => {
  const fields = { day: '29', month: '02', year: '2027', hour: '09', minute: '00', second: '00' };
  for (const patch of [{}, {year:'2028',hour:'24'}, {year:'2028',second:'60'}, {year:'2028',minute:''}, {year:'028'}, {year:'2028',month:'00'}]) {
    assert.equal(localTargetMs({...fields,...patch}),null);
  }
});
test('date shortcuts follow the local calendar across month and year boundaries', () => {
  assert.deepEqual(dateShortcut(new Date(2026,11,31,23).getTime(),1),{day:'01',month:'01',year:'2027'});
});
test('splits days, hours, minutes, seconds and clamps at zero', () => {
  assert.deepEqual(countdownParts(90061000,0),{days:1,hours:1,minutes:1,seconds:1,ended:false});
  assert.equal(countdownParts(1000,999).seconds,1);
  assert.deepEqual(countdownParts(1000,1000),{days:0,hours:0,minutes:0,seconds:0,ended:true});
  assert.equal(countdownParts(1000,1500).ended,true);
});
test('future dates come first, completed dates stay available most recent first', () => {
  const events=[1,9,3,6].map(n=>({id:String(n),title:'Custom',kind:'event',targetMs:n}));
  assert.deepEqual(sortCountdowns(events,4).map(e=>e.targetMs),[6,9,3,1]);
  assert.deepEqual(events.map(e=>e.targetMs),[1,9,3,6]);
  assert.deepEqual(readCountdowns(JSON.stringify(events)),events);
  assert.throws(()=>readCountdowns(JSON.stringify([...events,events[0]])));
  assert.throws(()=>readCountdowns('[{"id":"invalid","targetMs":null}]'));
});

test('Monday-first calendar includes all leap days, stable rows, and December boundaries', async () => {
  const { calendarMonth } = await import('../src/utils/countdown.ts');
  assert.equal(calendarMonth(2028,2).length,42);
  assert.equal(calendarMonth(2028,2).filter(Boolean).length,29);
  assert.equal(calendarMonth(2027,2)[0],1);
  assert.equal(calendarMonth(2026,12).at(31),31);
});
test('clock format conversion handles noon, midnight, and rejects invalid 12-hour input', async () => {
  const { to24Hour } = await import('../src/utils/countdown.ts');
  assert.equal(to24Hour('12','AM'),'00');
  assert.equal(to24Hour('12','PM'),'12');
  assert.equal(to24Hour('03','PM'),'15');
  assert.equal(to24Hour('13','PM'),null);
  assert.equal(to24Hour('0','AM'),null);
});
test('legacy seconds survive unchanged wall time but new chosen minutes begin at zero seconds', async () => {
  const { minuteTargetMs, countdownMinuteParts } = await import('../src/utils/countdown.ts');
  const previous = new Date(2027,0,14,13,15,33).getTime();
  const fields=clockFieldsFor(previous);
  assert.equal(minuteTargetMs(fields,previous),previous);
  assert.equal(minuteTargetMs(fields),previous-33000);
  assert.equal(minuteTargetMs({...fields,minute:'16'},previous),previous+27000);
  assert.equal(minuteTargetMs({...fields,minute:'60'},previous),null);
  assert.deepEqual(countdownMinuteParts(1000,999),{days:0,hours:0,minutes:1,ended:false});
  assert.deepEqual(countdownMinuteParts(1000,1000),{days:0,hours:0,minutes:0,ended:true});
});


test('countdown form identifies invalid 12h/24h hours and minutes before date errors', () => {
  const now = new Date(2027, 0, 1).getTime();
  const good = clockFieldsFor(new Date(2027, 0, 2, 9, 30).getTime());
  for (const hour of ['24', '', '-1', '1x']) {
    assert.deepEqual(validateCountdownSchedule({ ...good, hour }, null, now), { ok: false, field: 'hour' });
  }
  assert.deepEqual(validateCountdownSchedule({ ...good, hour: '00' }, 'AM', now), { ok: false, field: 'hour' });
  assert.deepEqual(validateCountdownSchedule({ ...good, hour: '13' }, 'PM', now), { ok: false, field: 'hour' });
  for (const minute of ['60', '', '-1']) {
    assert.deepEqual(validateCountdownSchedule({ ...good, minute }, 'AM', now), { ok: false, field: 'minute' });
  }
  assert.deepEqual(validateCountdownSchedule({ ...good, month: '02', day: '31' }, null, now), { ok: false, field: 'date' });
  assert.deepEqual(validateCountdownSchedule({ ...good, hour: '12' }, 'AM', now),
    { ok: true, targetMs: new Date(2027, 0, 2, 0, 30).getTime() });
  assert.deepEqual(validateCountdownSchedule({ ...good, hour: '12' }, 'PM', now),
    { ok: true, targetMs: new Date(2027, 0, 2, 12, 30).getTime() });
});

test('countdown form rejects a new past target but allows renaming an old timer without changing seconds', () => {
  const previous = new Date(2027, 0, 2, 13, 15, 33).getTime();
  const now = new Date(2027, 0, 3).getTime();
  const clock = clockFieldsFor(previous);
  assert.deepEqual(validateCountdownSchedule(clock, null, now), { ok: false, field: 'past' });
  assert.deepEqual(validateCountdownSchedule(clock, null, now, previous), { ok: true, targetMs: previous });
  assert.deepEqual(validateCountdownSchedule({ ...clock, minute: '16' }, null, now, previous), { ok: false, field: 'past' });
});


test('saved special days round-trip together with existing countdown types', () => {
  const events = [
    { id: 'birthday', title: 'Doğum günü', kind: 'special_day', targetMs: 1803053100000 },
    { id: 'legacy', title: 'Önceki kayıt', kind: 'other', targetMs: 1803053400000 },
  ];
  assert.deepEqual(readCountdowns(JSON.stringify(events)), events);
});
