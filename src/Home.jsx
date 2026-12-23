import { useState } from 'react';
import { api, session } from './api';
import { Problem, SignIn } from './ui';

export default function Home({ tests, selected, setSelected, pincode, setPincode, user, setUser, setPrescription, onCompare }) {
  const [text, setText] = useState('');
  const [file, setFile] = useState(null);
  const [consent, setConsent] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const term = text.trim().toLowerCase();
  const matches = term
    ? tests.filter((t) => !selected.includes(t.id) && [t.name, ...(t.aliases || [])].some((n) => n.toLowerCase().includes(term))).slice(0, 6)
    : [];
  const add = (id) => { setSelected([...selected, id]); setText(''); };
  const names = (t) => [t.name, ...(t.aliases || [])].map((n) => n.toLowerCase());

  // Enter or the Add button accepts one name or a comma-separated list.
  function addTyped(event) {
    event.preventDefault();
    const found = [], missed = [];
    for (const word of text.split(/[,\n]+/).map((w) => w.trim().toLowerCase()).filter(Boolean)) {
      const hit = tests.find((t) => names(t).includes(word)) || tests.find((t) => names(t).some((n) => n.includes(word)));
      hit ? found.push(hit.id) : missed.push(word);
    }
    setSelected([...new Set([...selected, ...found])]);
    setText(missed.join(', '));
  }

  async function scan() {
    setScanning(true); setError(''); setNote('');
    try {
      const result = await api.extract(file, consent, session.get()?.accessToken);
      const found = result.matchedTests.map((m) => m.testId);
      setSelected([...new Set([...selected, ...found])]);
      setPrescription(result.prescriptionId);
      setNote(found.length
        ? `Found ${found.length} test${found.length > 1 ? 's' : ''}. Check the list against your prescription and add anything missing.`
        : 'No tests could be read from this file. Photos and scanned pages may not be supported. Type your tests in the box above.');
      setFile(null);
    } catch (e) {
      if (e.status === 401) { session.set(null); setUser(null); }
      setError(e.message);
    } finally { setScanning(false); }
  }

  return (
    <>
      <header className="hero">
        <div className="tag one">CBC ₹300</div><div className="tag two">Lipids ₹500</div>
        <h1>Same tests. Smaller bill.</h1>
        <p>Add your prescribed tests and we split them across labs for the lowest total.</p>
      </header>

      <section className="stack">
        <form className="add" onSubmit={addTyped}>
          <label>Which tests do you need?
            <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Try CBC, HbA1c, lipid" autoComplete="off" />
          </label>
          <button className="btn" disabled={!term}>Add</button>
        </form>
        {matches.length > 0 && (
          <ul className="suggest">{matches.map((t) => <li key={t.id}><button onClick={() => add(t.id)}>{t.name}</button></li>)}</ul>
        )}
        {term && !matches.length && <p className="muted">No matching test. Try another name.</p>}
        <div className="chips" aria-label="Common tests">
          {tests.filter((t) => !selected.includes(t.id)).slice(0, 6).map((t) => (
            <button key={t.id} className="quick" onClick={() => add(t.id)}>+ {t.name}</button>
          ))}
        </div>
        {!selected.length && <p className="muted">Add at least one test to compare prices.</p>}
        {selected.length > 0 && (
          <div className="chips" aria-label="Selected tests">
            {selected.map((id) => (
              <button key={id} className="chip" onClick={() => setSelected(selected.filter((s) => s !== id))}>
                {tests.find((t) => t.id === id)?.name} <span aria-label="remove">×</span>
              </button>
            ))}
          </div>
        )}
        <label>PIN code (optional)
          <input value={pincode} onChange={(e) => setPincode(e.target.value.replace(/\D/g, '').slice(0, 6))} inputMode="numeric" placeholder="600045" />
        </label>
        <button className="btn" disabled={!selected.length || (pincode && !/^[1-9]\d{5}$/.test(pincode))} onClick={onCompare}>Compare prices</button>
      </section>

      <section className="card stack">
        <h2>Upload a prescription</h2>
        {!user ? <SignIn reason="Sign in so your prescription stays with your account." onDone={(r) => setUser(r.user)} /> : <>
          <label>PDF with selectable text works best (up to 5 MB). Photos may not be readable.
            <input type="file" accept="image/jpeg,image/png,application/pdf" onChange={(e) => setFile(e.target.files[0] || null)} />
          </label>
          <label className="check"><input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
            Allow an external text reader to process this file, if one is set up</label>
          {scanning && <div className="scan" role="status"><span>Reading your prescription…</span></div>}
          <button className="btn ghost" disabled={!file || scanning} onClick={scan}>Read prescription</button>
        </>}
        {note && <p role="status">{note}</p>}
        {error && <Problem error={error} />}
      </section>

      <section>
        <h2>How it works</h2>
        <ol className="steps">
          <li><b>Add</b> your prescribed tests.</li>
          <li><b>Compare</b> prices across verified labs.</li>
          <li><b>Book</b> every visit in one go.</li>
        </ol>
      </section>
    </>
  );
}
