import { useEffect, useState } from 'react';
import { api } from './api';
import { CountUp, Loading, Problem, money } from './ui';

const modes = [['CHEAPEST_TOTAL', 'Cheapest'], ['MINIMUM_VISITS', 'Fewest visits'], ['FASTEST_REPORTS', 'Fastest']];

export default function Results({ tests, selected, pincode, options, setOptions, onBack, onBook }) {
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [travel, setTravel] = useState(options.travel);
  const name = (id) => tests.find((t) => t.id === id)?.name;

  useEffect(() => {
    let current = true;
    setResult(null); setError('');
    api.optimize({
      diagnosticTestIds: selected,
      recommendationMode: options.mode,
      estimatedTravelCostPerLab: options.travel,
      homeCollectionPreferred: options.home,
    }, pincode)
      .then((r) => current && setResult(r))
      .catch((e) => current && setError(e.status === 422 ? 'No lab plan covers all these tests with these choices. Remove a test, the PIN code or home collection.' : e.message));
    return () => { current = false; };
  }, [selected, pincode, options, attempt]);

  const commit = () => travel !== options.travel && setOptions({ ...options, travel });
  const plan = result?.plan;
  const labs = plan ? [...new Map(plan.selections.map((s) => [s.labId, s])).values()] : [];
  const share = () => {
    const lines = labs.map((l) => `${l.labName}: ${plan.selections.filter((s) => s.labId === l.labId).map((s) => s.name).join(', ')}`);
    window.open('https://wa.me/?text=' + encodeURIComponent(`Our CureCart test plan\n${lines.join('\n')}\nTotal: ${money(plan.total)}`), '_blank', 'noopener');
  };

  return (
    <section className="stack">
      <button className="link start" onClick={onBack}>Edit tests</button>
      <h1>Your best plan</h1>
      <div className="tabs">
        {modes.map(([id, label]) => (
          <button key={id} aria-pressed={options.mode === id} onClick={() => setOptions({ ...options, mode: id })}>{label}</button>
        ))}
      </div>
      <label>Travel cost per lab visit: {money(travel)}
        <input type="range" min="0" max="300" step="10" value={travel} onChange={(e) => setTravel(+e.target.value)} onPointerUp={commit} onKeyUp={commit} onBlur={commit} />
      </label>
      <label className="check"><input type="checkbox" checked={options.home} onChange={(e) => setOptions({ ...options, home: e.target.checked })} />Home sample collection</label>

      {error && <Problem error={error} retry={() => setAttempt(attempt + 1)} />}
      {!result && !error && <Loading text="Finding the best combination of labs…" />}
      {plan && <>
        <div className="total">
          <span>Total for {selected.length} test{selected.length > 1 ? 's' : ''}, {plan.labVisits} lab{plan.labVisits > 1 ? 's' : ''}</span>
          <strong><CountUp value={Number(plan.total)} /></strong>
          {result.savings > 0 && <em>You save {money(result.savings)}</em>}
          {result.savings < 0 && <em>{money(-result.savings)} more than the cheapest single lab</em>}
          {result.savings === 0 && <em>Same price as the best single lab</em>}
          {result.singleLabBaseline == null && <em>No single lab offers all of these</em>}
          <span>Reports in about {plan.turnaroundHours} hours</span>
        </div>
        {labs.map((lab) => (
          <article className="card lab" key={lab.labId}>
            <h2>{lab.labName}</h2>
            {plan.selections.filter((s) => s.labId === lab.labId).map((s) => (
              <div className="row" key={`${s.packageId}-${s.name}`}>
                <span>{s.name}{s.packageId != null && <small>Package: {s.diagnosticTestIds.map(name).join(', ')}</small>}</span>
                <span>{money(s.price)}</span>
              </div>
            ))}
            {options.home && <div className="row muted"><span>Home collection</span><span>{money(lab.homeCharge)}</span></div>}
          </article>
        ))}
        {Number(plan.travelCost) > 0 && <div className="row"><span>Estimated travel</span><span>{money(plan.travelCost)}</span></div>}
        <button className="btn" onClick={() => onBook(plan)}>Book {labs.length > 1 ? `all ${labs.length} labs` : 'this lab'}</button>
        <button className="btn ghost" onClick={share}>Share with family on WhatsApp</button>
        <Compare labs={labs} selected={selected} name={name} />
      </>}
    </section>
  );
}

// Side-by-side prices for up to three labs.
function Compare({ selected, name }) {
  const [all, setAll] = useState(null);
  const [picked, setPicked] = useState([]);
  const [menus, setMenus] = useState({});
  const [error, setError] = useState('');
  const open = () => api.labs().then((l) => setAll(l.filter((x) => x.verified))).catch((e) => setError(e.message));
  async function toggle(id) {
    if (picked.includes(id)) return setPicked(picked.filter((p) => p !== id));
    if (picked.length === 3) return;
    try {
      if (!menus[id]) { const menu = await api.labTests(id); setMenus((m) => ({ ...m, [id]: menu })); }
      setPicked((p) => [...p, id].slice(0, 3));
    } catch (e) { setError(e.message); }
  }
  return (
    <div className="stack">
      {!all && <button className="link start" onClick={open}>Compare labs side by side</button>}
      {error && <Problem error={error} />}
      {all && <>
        <h2>Pick up to 3 labs</h2>
        <div className="chips">{all.map((l) => <button key={l.id} className="chip" aria-pressed={picked.includes(l.id)} onClick={() => toggle(l.id)}>{l.name}</button>)}</div>
        {picked.length > 0 && <div className="scroll"><table>
          <thead><tr><th>Test</th>{picked.map((id) => <th key={id}>{all.find((l) => l.id === id).name}</th>)}</tr></thead>
          <tbody>{selected.map((test) => {
            const prices = picked.map((id) => menus[id]?.find((o) => o.packageId == null && o.diagnosticTestIds[0] === test)?.price);
            const best = Math.min(...prices.filter((p) => p != null));
            return <tr key={test}><th>{name(test)}</th>{prices.map((p, i) => <td key={picked[i]} className={p === best ? 'best' : ''}>{p == null ? 'Not offered' : money(p)}</td>)}</tr>;
          })}</tbody>
        </table></div>}
      </>}
    </div>
  );
}
