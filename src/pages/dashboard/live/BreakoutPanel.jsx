import { useState } from 'react';
import { DoorOpen, Hand, LogIn, Megaphone, Pencil, Plus, Shuffle, Trash2, UserPlus, Users } from 'lucide-react';
import { Btn, Field, IconButton, Input, Sheet, Stepper, Switch } from '../../../components/ui/Controls.jsx';
import { metaOf } from './useLiveRoom.js';
import { roomIdOf, roomsOf, spread } from './rooms.js';
import { ar } from './liveUtils.js';
import l from './live.module.css';

const MAX = 20;
const count = (n) => (n === 0 ? 'لا أحد' : n === 1 ? 'واحد' : n === 2 ? 'اثنان' : ar(n));

function Setup({ people, mod }) {
  const [rooms, setRooms] = useState(2);
  const [auto, setAuto] = useState(true);
  const [busy, setBusy] = useState(false);
  const n = Math.min(MAX, Math.max(1, Number(rooms) || 1));
  const open = async () => {
    setBusy(true);
    const groups = auto ? spread(people.map((p) => p.identity), n) : Array.from({ length: n }, () => []);
    await mod({ action: 'breakout_open', rooms: groups.map((members) => ({ members })) }, { done: 'فُتحت الغرف' });
    setBusy(false);
  };
  return (
    <div className={l.panelBody}>
      <p className={l.muted}>كل غرفة تسمع نفسها فقط، والطلاب يتكلمون فيها بلا إذن. تدخل أي غرفة وتنقل بينها من تشاء.</p>
      <Field label="عدد الغرف"><Stepper label="عدد الغرف" value={rooms} min={1} max={MAX} onChange={setRooms} /></Field>
      <Switch checked={auto} onChange={setAuto}>وزّع الموجودين تلقائيًا</Switch>
      <p className={l.muted}>{auto ? (people.length ? `${ar(people.length)} في الاجتماع: حوالي ${ar(Math.ceil(people.length / n))} في كل غرفة.` : 'لا يوجد طلاب في الاجتماع بعد.') : 'تفتح الغرف فارغة، ثم تضيف الطلاب بنفسك.'}</p>
      <Btn block large icon={auto ? Shuffle : DoorOpen} disabled={busy} onClick={open}>افتح الغرف</Btn>
    </div>
  );
}

// اختيار طلاب لغرفة: مكان كل واحد الآن ظاهر بجانب اسمه
function AddSheet({ room, people, state, mod, onClose }) {
  const [busy, setBusy] = useState('');
  const names = new Map(roomsOf(state).map((r) => [r.id, r.name]));
  const move = async (id) => { setBusy(id); await mod({ action: 'breakout_move', target: id, room: room.id }); setBusy(''); };
  const rest = people.filter((p) => roomIdOf(state, p.identity) !== room.id);
  return (
    <Sheet title={`إضافة إلى ${room.name}`} onClose={onClose}>
      {!rest.length && <p className={l.muted}>كل الموجودين في هذه الغرفة.</p>}
      <ul className={l.options}>
        {rest.map((p) => <li key={p.identity}><button type="button" disabled={Boolean(busy)} onClick={() => move(p.identity)}><span>{p.name}</span><small>{names.get(roomIdOf(state, p.identity)) || 'الرئيسية'}</small></button></li>)}
      </ul>
    </Sheet>
  );
}

function MoveSheet({ person, state, mod, onClose }) {
  const at = roomIdOf(state, person.id);
  const go = (room) => { onClose(); mod({ action: 'breakout_move', target: person.id, room }); };
  return (
    <Sheet title={`نقل ${person.name}`} onClose={onClose}>
      <ul className={l.options}>
        {[{ id: null, name: 'الغرفة الرئيسية' }, ...roomsOf(state)].filter((r) => r.id !== at).map((r) => <li key={r.id || 'main'}><button type="button" onClick={() => go(r.id)}><span>{r.name}</span></button></li>)}
      </ul>
    </Sheet>
  );
}

function RenameSheet({ room, mod, onClose }) {
  const [name, setName] = useState(room.name);
  const save = async (e) => { e.preventDefault(); if (name.trim() && await mod({ action: 'breakout_rename', room: room.id, name: name.trim() })) onClose(); };
  return (
    <Sheet title="اسم الغرفة" onClose={onClose}>
      <form className={l.chatForm} onSubmit={save}>
        <Input value={name} maxLength={40} aria-label="اسم الغرفة" onChange={(e) => setName(e.target.value)} />
        <Btn type="submit" disabled={!name.trim()}>حفظ</Btn>
      </form>
    </Sheet>
  );
}

export default function BreakoutPanel({ participants, state, moderator, mod, me }) {
  const [sheet, setSheet] = useState(null); // { type, room | person }
  const rooms = roomsOf(state);
  const people = participants.filter((p) => !p.isLocal && !metaOf(p).moderator);
  if (!rooms.length) return moderator ? <Setup people={people} mod={mod} /> : null;

  const online = new Set(participants.map((p) => p.identity));
  const hands = new Set((state.hands || []).map((h) => String(h.user)));
  const mine = roomIdOf(state, me);
  const announcing = String(state.announcer || '') === me;
  const main = participants.filter((p) => !roomIdOf(state, p.identity)).map((p) => ({ user: p.identity, name: p.name, moderator: metaOf(p).moderator }));
  const go = (room) => mod({ action: 'breakout_move', target: me, room });
  const close = () => setSheet(null);
  const row = (m) => {
    const id = String(m.user);
    const body = <><span>{m.name}{id === me ? ' (أنت)' : ''}</span>{m.moderator && <small>مدير</small>}{!online.has(id) && <small>غير متصل</small>}{hands.has(id) && <Hand size={16} className={l.handIcon} aria-label="رفع يده" />}</>;
    return <li key={id} data-off={!online.has(id) || undefined}>{moderator && !m.moderator ? <button type="button" onClick={() => setSheet({ type: 'move', person: { id, name: m.name } })} aria-label={`نقل ${m.name}`}>{body}</button> : <div>{body}</div>}</li>;
  };
  const card = ({ id, name, members }) => (
    <section key={id || 'main'} className={l.breakout} data-mine={mine === id || undefined}>
      <header>
        <strong>{name}</strong><small><Users size={13} aria-hidden="true" /> {count(members.length)}</small>
        {moderator && id && <IconButton icon={UserPlus} small label={`إضافة طلاب إلى ${name}`} onClick={() => setSheet({ type: 'add', room: { id, name } })} />}
        {moderator && id && <IconButton icon={Pencil} small label={`تغيير اسم ${name}`} onClick={() => setSheet({ type: 'name', room: { id, name } })} />}
        {moderator && id && <IconButton icon={Trash2} small label={`حذف ${name}`} onClick={() => mod({ action: 'breakout_delete', room: id }, members.length ? { ask: { title: `حذف ${name}؟`, description: 'يرجع من فيها إلى الغرفة الرئيسية.', confirmLabel: 'حذف', danger: true } } : {})} />}
        {moderator && mine !== id && <Btn variant="soft" icon={LogIn} onClick={() => go(id)}>ادخل</Btn>}
      </header>
      {members.length > 0 && <ul>{members.map(row)}</ul>}
    </section>
  );
  return (
    <div className={l.panelBody}>
      {moderator && <Btn block variant={announcing ? 'primary' : 'outline'} icon={Megaphone} aria-pressed={announcing} onClick={() => mod({ action: 'breakout_announce', enabled: !announcing })}>{announcing ? 'صوتك يصل لكل الغرف — إيقاف' : 'كلّم كل الغرف'}</Btn>}
      {card({ id: null, name: 'الغرفة الرئيسية', members: main })}
      {rooms.map(card)}
      {moderator && rooms.length < MAX && <Btn block variant="soft" icon={Plus} onClick={() => mod({ action: 'breakout_add' })}>غرفة جديدة</Btn>}
      {moderator && <Btn block variant="danger" icon={DoorOpen} onClick={() => mod({ action: 'breakout_close' }, { ask: { title: 'إغلاق الغرف؟', description: 'يرجع الجميع إلى الغرفة الرئيسية.', confirmLabel: 'إغلاق الغرف' }, done: 'رجع الجميع' })}>إغلاق الغرف ورجوع الجميع</Btn>}
      {sheet?.type === 'add' && <AddSheet room={sheet.room} people={people} state={state} mod={mod} onClose={close} />}
      {sheet?.type === 'move' && <MoveSheet person={sheet.person} state={state} mod={mod} onClose={close} />}
      {sheet?.type === 'name' && <RenameSheet room={sheet.room} mod={mod} onClose={close} />}
    </div>
  );
}
