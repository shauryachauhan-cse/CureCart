import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { api, session } from './api';
import Home from './Home';
import Results from './Results';
import Booking from './Booking';
import { Loading, Problem } from './ui';
import './styles.css';

function App() {
  const [screen, setScreen] = useState('home');
  const [tests, setTests] = useState(null);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState([]);
  const [pincode, setPincode] = useState('');
  const [options, setOptions] = useState({ mode: 'CHEAPEST_TOTAL', travel: 0, home: false });
  const [plan, setPlan] = useState(null);
  const [prescription, setPrescription] = useState(null);
  const [user, setUser] = useState(() => session.get()?.user || null);

  const load = () => { setError(''); api.tests().then(setTests).catch((e) => setError(e.message)); };
  useEffect(load, []);
  useEffect(() => { scrollTo(0, 0); }, [screen]);
  const reset = () => { setSelected([]); setPrescription(null); setPlan(null); setScreen('home'); };

  return (
    <>
      <nav>
        <button className="brand" onClick={() => setScreen('home')}>CureCart</button>
        {user && <button className="link" onClick={() => { session.set(null); setUser(null); }}>Sign out</button>}
      </nav>
      <main>
        {error && <Problem error={error} retry={load} />}
        {!tests && !error && <Loading text="Loading tests…" />}
        {tests && screen === 'home' && <Home {...{ tests, selected, setSelected, pincode, setPincode, user, setUser, setPrescription }} onCompare={() => setScreen('results')} />}
        {tests && screen === 'results' && <Results {...{ tests, selected, pincode, options, setOptions }} onBack={() => setScreen('home')} onBook={(p) => { setPlan(p); setScreen('booking'); }} />}
        {tests && screen === 'booking' && <Booking {...{ plan, user, setUser, prescription, selected }} onBack={() => setScreen('results')} onHome={reset} />}
      </main>
      <footer>CureCart compares prices from a demo catalogue with fictional labs. It does not give medical advice.</footer>
    </>
  );
}

createRoot(document.getElementById('root')).render(<App />);
