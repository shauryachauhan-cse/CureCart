import { useEffect, useMemo, useState } from 'react';
import { api, session } from './api';
import { Loading, Problem, SignIn, money, when } from './ui';

const overlaps = (a, b) => a.startTime < b.endTime && b.startTime < a.endTime;

export default function Booking({ plan, user, setUser, prescription, selected, onBack, onHome }) {
  const labs = useMemo(() => [...new Map(plan.selections.map((s) => [s.labId, s.labName]))], [plan]);
  const [slots, setSlots] = useState(null);
  const [chosen, setChosen] = useState({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const key = useMemo(() => crypto.randomUUID(), [chosen]);
  const items = plan.selections.reduce((sum, s) => sum + Number(s.price), 0);

  useEffect(() => {
    setSlots(null);
    Promise.all(labs.map(([id]) => api.slots(id)))
      .then((lists) => setSlots(Object.fromEntries(labs.map(([id], i) => [id, lists[i].slice(0, 9)]))))
      .catch((e) => { setError(e.message); setSlots({}); });
  }, [labs, attempt]);

  async function confirm() {
    setBusy(true); setError('');
    const token = session.get()?.accessToken;
    const bookings = labs.map(([labId]) => {
      const mine = plan.selections.filter((s) => s.labId === labId);
      return {
        labId,
        slotId: chosen[labId].id,
        diagnosticTestIds: mine.filter((s) => s.packageId == null).map((s) => s.diagnosticTestIds[0]),
        packageIds: mine.filter((s) => s.packageId != null).map((s) => s.packageId),
      };
    });
    try {
      const result = await api.book(bookings, key, token);
      // Saving the reviewed prescription list is optional, so a failure here must not hide the booking.
      if (prescription) api.confirm(prescription, selected, token).catch(() => {});
      setDone(result);
    } catch (e) {
      if (e.status === 401) { session.set(null); setUser(null); }
      setError(e.message);
      if (e.status === 409) { setChosen({}); setAttempt((a) => a + 1); }
    } finally { setBusy(false); }
  }

  if (done) return (
    <section className="stack success" role="status">
      <div className="tick" aria-hidden="true">✓</div>
      <h1>Booking requested</h1>
      <p>Each lab still needs to confirm your visit.</p>
      {done.appointments.map((a) => <div className="card" key={a.id}><h2>{a.labName}</h2><p>{when(a.startTime)}</p><p className="muted">Reference {a.bookingReference}</p></div>)}
      <button className="btn" onClick={onHome}>Start a new comparison</button>
    </section>
  );

  const ready = slots && labs.every(([id]) => chosen[id]);
  return (
    <section className="stack">
      <button className="link start" onClick={onBack}>Back to plan</button>
      <h1>Pick a time</h1>
      {!slots && <Loading text="Checking open times…" />}
      {slots && labs.map(([id, name]) => (
        <fieldset key={id}>
          <legend>{name}</legend>
          {!slots[id]?.length && <p className="muted">No open times at this lab yet. Choose another plan or check back later.</p>}
          <div className="slots">{slots[id]?.map((slot) => (
            <button key={slot.id} aria-pressed={chosen[id]?.id === slot.id}
              disabled={Object.entries(chosen).some(([lab, c]) => Number(lab) !== id && overlaps(slot, c))}
              onClick={() => setChosen({ ...chosen, [id]: slot })}>{when(slot.startTime)}</button>
          ))}</div>
        </fieldset>
      ))}
      <p className="note">Some tests need fasting or other preparation. Check with your lab or doctor.</p>
      <div className="row bill"><span>Test prices</span><strong>{money(items)}</strong></div>
      {Number(plan.total) > items && <p className="muted">Travel and home collection ({money(plan.total - items)} estimated) are not part of this booking amount.</p>}
      {error && <Problem error={error} retry={() => { setError(''); setAttempt(attempt + 1); }} />}
      {!user
        ? <SignIn reason="You need an account to hold these times." onDone={(r) => setUser(r.user)} />
        : <button className="btn" disabled={!ready || busy} onClick={confirm}>{busy ? 'Booking…' : 'Confirm booking'}</button>}
    </section>
  );
}
