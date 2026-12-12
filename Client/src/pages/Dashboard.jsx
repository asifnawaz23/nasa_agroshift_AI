import { useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import { NAV_ITEMS } from '../components/navItems';
import Header from '../components/Header';
import Footer from '../components/Footer';
import FarmMap from '../components/FarmMap';
import FarmerInputForm from '../components/FarmerInputForm';
import Charts from '../components/Charts';
import { mockAnalysis } from '../data/mockAnalysis';
import { analyzeFarm, explainAnalysis } from '../services/api';
import ChatPanel from '../components/ChatPanel';
import ExplanationCard from '../components/ExplanationCard';
import WhatIfPanel from '../components/WhatIfPanel';
import WeatherPanel from '../components/WeatherPanel';
import StrategyComparison from '../components/StrategyComparison';
import Icon from '../components/ui/Icon';
import { logout } from '../features/auth/authSlice';
import './Dashboard.css';

/* ---------- Small building blocks ---------- */

// Status label shown next to a section title (e.g. "Selected", "Required")
const CHIP_TONES = {
  done: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  todo: 'bg-amber-50 text-amber-800 border-amber-200',
  info: 'bg-slate-50 text-slate-700 border-slate-200',
  muted: 'bg-slate-50 text-slate-500 border-slate-200',
};
const CHIP_DOTS = {
  done: 'bg-emerald-500',
  todo: 'bg-amber-500',
  info: 'bg-sky-500',
  muted: 'bg-slate-400',
};

function Section({ id, step, title, subtitle, status, children }) {
  return (
    <section id={id} className="scroll-mt-24">
      <div className="flex flex-wrap items-end justify-between gap-3 pb-3 mb-4 border-b border-slate-200">
        <div className="flex items-baseline gap-3">
          <span className="text-xs font-semibold tabular-nums text-slate-400">{String(step).padStart(2, '0')}</span>
          <div>
            <h2 className="text-base font-semibold text-slate-900">{title}</h2>
            {subtitle && <p className="text-sm text-slate-500">{subtitle}</p>}
          </div>
        </div>
        {status && (
          <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md border ${CHIP_TONES[status.tone]}`}>
            <span className={`w-1.5 h-1.5 rounded-full ${CHIP_DOTS[status.tone]}`} aria-hidden="true" />
            {status.text}
          </span>
        )}
      </div>
      {children}
    </section>
  );
}

function StatCard({ label, value, hint, icon, example = false, empty = false }) {
  return (
    <div
      className={`relative p-5 bg-white border rounded-xl ${
        example ? 'border-amber-300 border-dashed' : 'border-slate-200'
      }`}
    >
      {example && (
        <span className="absolute top-2 right-2 px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-amber-800 bg-amber-50 border border-amber-200 rounded uppercase">
          Example
        </span>
      )}
      <div className="flex items-center gap-2 text-slate-500">
        <Icon name={icon} className="w-4 h-4" />
        <p className="text-xs font-medium tracking-wide uppercase">{label}</p>
      </div>
      <p
        className={`mt-3 text-xl font-semibold truncate ${empty ? 'text-slate-300' : 'text-slate-900'}`}
        title={typeof value === 'string' ? value : undefined}
      >
        {value}
      </p>
      {hint && <p className="mt-1 text-xs text-slate-500 truncate">{hint}</p>}
    </div>
  );
}

/* Progress through the 3 steps, shown in the overview banner */
function ProgressTracker({ steps, onStepClick }) {
  const doneCount = steps.filter((s) => s.done).length;
  const current = steps.findIndex((s) => !s.done);
  return (
    <div className="mt-6 max-w-lg">
      <div className="flex items-center justify-between text-xs font-medium">
        <span className="text-white/70">
          {doneCount === steps.length ? 'All steps complete' : `Step ${current + 1} of ${steps.length}`}
        </span>
        <span className="text-white/70 tabular-nums">{Math.round((doneCount / steps.length) * 100)}%</span>
      </div>
      <div className="mt-2 h-1 rounded-full bg-white/15 overflow-hidden">
        <div
          className="h-full rounded-full bg-emerald-400 transition-all duration-700"
          style={{ width: `${(doneCount / steps.length) * 100}%` }}
        />
      </div>
      <ol className="mt-3 grid grid-cols-3 gap-2">
        {steps.map((s, i) => (
          <li key={s.label}>
            <button
              type="button"
              onClick={() => onStepClick(s.target)}
              className={`w-full flex items-center gap-2 px-2.5 py-2 rounded-md text-left text-xs font-medium border transition
                ${s.done
                  ? 'bg-emerald-400/10 border-emerald-300/30 text-emerald-100'
                  : i === current
                    ? 'bg-white/10 border-white/30 text-white'
                    : 'bg-transparent border-white/10 text-white/50 hover:text-white/80'}`}
            >
              <span
                className={`flex items-center justify-center w-5 h-5 shrink-0 rounded-full text-[10px] font-semibold
                  ${s.done ? 'bg-emerald-400 text-emerald-950' : 'bg-white/15 text-white'}`}
              >
                {s.done ? <Icon name="check" className="w-3 h-3" strokeWidth={3} /> : i + 1}
              </span>
              <span className="truncate">{s.label}</span>
            </button>
          </li>
        ))}
      </ol>
    </div>
  );
}

const DATA_BADGES = [
  { name: 'NASA POWER', text: 'Climate' },
  { name: 'SMAP', text: 'Soil moisture' },
  { name: 'MODIS NDVI', text: 'Vegetation' },
  { name: 'SoilGrids', text: 'Soil' },
];

/* ---------- Page ---------- */

export default function Dashboard() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  // Desktop minimize — remembered in this browser
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem('sidebarCollapsed') === 'true';
    } catch {
      return false;
    }
  });
  const toggleCollapsed = () => {
    setCollapsed((c) => {
      try {
        localStorage.setItem('sidebarCollapsed', String(!c));
      } catch {
        /* storage unavailable — ignore */
      }
      return !c;
    });
  };
  const [activeId, setActiveId] = useState('overview');
  const [farmLocation, setFarmLocation] = useState(null);
  const [submitted, setSubmitted] = useState(false);
  // The farmer's real analysis (POST /api/analyze/) — null until they run one.
  // Sample data is only shown when they ask for it, and is always labelled "Example".
  const [analysis, setAnalysis] = useState(null);
  const [showExample, setShowExample] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [analyzeError, setAnalyzeError] = useState('');
  const [explanation, setExplanation] = useState(null);
  // What-If: the last request body, today's result, and the simulated result
  const [basePayload, setBasePayload] = useState(null);
  const [baselineAnalysis, setBaselineAnalysis] = useState(null);
  const [scenarioAnalysis, setScenarioAnalysis] = useState(null);
  // Which analysis the explanation being fetched belongs to (drops late answers for old farms)
  const explainFor = useRef(null);

  const user = useSelector((s) => s.auth.user);
  const email = user?.email ?? '';
  const name = user?.full_name || (email ? email.split('@')[0] : 'Farmer');

  // What the cards and charts display: your real results, else the example (if opened), else nothing
  const shown = analysis ?? (showExample ? mockAnalysis : null);
  const isExample = !analysis && showExample;

  const strategies = shown?.strategies ?? [];
  const best = strategies.reduce(
    (a, b) => (b.scores.overall > (a?.scores.overall ?? -1) ? b : a),
    null
  );
  const current = strategies.find((s) => s.key === 'current');
  // Backend scores can be decimals — round to 1 place to avoid 1.7000000000000028
  const gain = best && current ? Math.round((best.scores.overall - current.scores.overall) * 10) / 10 : 0;

  // Highlight the sidebar item for the section in view
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.find((e) => e.isIntersecting);
        if (visible) setActiveId(visible.target.id);
      },
      { rootMargin: '-30% 0px -60% 0px' }
    );
    NAV_ITEMS.forEach(({ id }) => {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    });
    return () => observer.disconnect();
  }, []);

  const goTo = (id) => {
    setActiveId(id);
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  // Coming back from another page (e.g. About Us → "Analysis"): scroll to that section
  const routerLocation = useLocation();
  const scrollTarget = routerLocation.state?.scrollTo;
  useEffect(() => {
    if (!scrollTarget) return;
    // Jump (not smooth-scroll) on arrival: the page is still loading, which can cut a smooth scroll short
    const t = setTimeout(() => {
      setActiveId(scrollTarget);
      document.getElementById(scrollTarget)?.scrollIntoView({ block: 'start' });
    }, 150);
    return () => clearTimeout(t);
  }, [scrollTarget]);

  const handleFarmSubmit = async (farmData) => {
    setAnalyzing(true);
    setAnalyzeError('');
    setExplanation(null);
    goTo('analysis');

    try {
      // 1) POST /api/analyze/ -> strategies, climate, soil, alerts...
      const result = await analyzeFarm(farmData);
      setAnalysis(result);
      setShowExample(false); // real results replace the example
      setBasePayload(farmData);
      setBaselineAnalysis(result);
      setScenarioAnalysis(null);
      setSubmitted(true);
      // Show scores and alerts right away; the explanation arrives a few seconds later
      setAnalyzing(false);

      // 2) POST /api/explain/ -> plain-language summary of the best strategy (in the background)
      explainFor.current = result.analysis_id;
      explainAnalysis(result, farmData.lang)
        .then((e) => {
          if (explainFor.current === result.analysis_id) setExplanation(e);
        })
        .catch(() => {
          /* explanation is optional — charts still show */
        });
    } catch (err) {
      setAnalyzeError(err.message);
    } finally {
      setAnalyzing(false);
    }
  };

  // Called by the What-If sliders (debounced). `isLatest` drops answers to older slider moves.
  const runScenario = async (scenario, isLatest) => {
    const result = await analyzeFarm({ ...basePayload, scenario });
    if (!isLatest()) return;
    setScenarioAnalysis(result);
    setAnalysis(result);
  };
  const resetScenario = () => {
    setScenarioAnalysis(null);
    if (baselineAnalysis) setAnalysis(baselineAnalysis);
  };
  const simulated = !!scenarioAnalysis;

  const activeLabel = NAV_ITEMS.find((n) => n.id === activeId)?.label ?? 'Overview';

  const handleLogout = () => {
    dispatch(logout());
    navigate('/login', { replace: true });
  };

  return (
    <div className="min-h-screen flex bg-slate-50">
      <Sidebar
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        activeId={activeId}
        onNavigate={goTo}
        collapsed={collapsed}
        onToggleCollapse={toggleCollapsed}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <Header
          title={activeLabel}
          onMenuClick={() => setSidebarOpen(true)}
          onLogout={handleLogout}
        />

        <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-8 py-6 sm:py-8 space-y-12">
          {/* ---------- Overview ---------- */}
          <section id="overview" className="scroll-mt-24 space-y-6">
            <div className="dash-hero rounded-xl px-6 py-7 sm:px-8 sm:py-8 text-white">
              <div className="relative flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
              <div className="max-w-xl">
                <p className="text-xs font-medium tracking-wider text-emerald-200/80 uppercase">
                  Farm overview
                </p>
                <h1 className="mt-2 text-2xl sm:text-3xl font-semibold tracking-tight">
                  Welcome, <span className="capitalize">{name}</span>
                </h1>
                <p className="mt-2 text-sm text-white/70">
                  Select your field, provide farm details, and compare crop-rotation strategies
                  based on NASA climate and soil data.
                </p>

                <ProgressTracker
                  onStepClick={goTo}
                  steps={[
                    { label: 'Location', done: !!farmLocation, target: 'location' },
                    { label: 'Farm details', done: submitted, target: 'details' },
                    { label: 'Results', done: !!analysis, target: 'analysis' },
                  ]}
                />

              </div>
                <button
                  type="button"
                  onClick={() => goTo(farmLocation ? 'details' : 'location')}
                  className="self-start lg:self-end inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold text-emerald-950 bg-white hover:bg-emerald-50 transition"
                >
                  {submitted ? 'Update farm details' : farmLocation ? 'Add farm details' : 'Select farm location'}
                  <Icon name="arrowRight" className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard
                label="Farm location"
                value={farmLocation ? farmLocation.placeName.split(',')[0] : 'Not selected'}
                hint={
                  farmLocation
                    ? `${farmLocation.latitude.toFixed(3)}, ${farmLocation.longitude.toFixed(3)}`
                    : 'Pick it on the map below'
                }
                icon="pin"
              />
              <StatCard
                label="Best strategy"
                value={best?.name ?? '—'}
                hint={best ? `Overall score ${best.scores.overall}/100` : 'Run an analysis to see this'}
                icon="sprout"
                example={isExample}
                empty={!best}
              />
              <StatCard
                label="Potential gain"
                value={shown ? (gain > 0 ? `+${gain} pts` : 'No gain') : '—'}
                hint={shown ? 'vs your current rotation' : 'Run an analysis to see this'}
                icon="trendUp"
                example={isExample}
                empty={!shown}
              />
              <StatCard
                label="Data status"
                value={
                  analysis
                    ? analysis.data_quality?.status === 'complete'
                      ? 'Live analysis'
                      : 'Partial data'
                    : isExample
                      ? 'Example data'
                      : 'No analysis yet'
                }
                hint={(shown?.data_quality?.sources ?? ['NASA POWER', 'SoilGrids']).join(' · ')}
                icon="database"
                example={isExample}
                empty={!shown}
              />
            </div>

            {/* Data sources strip */}
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 px-5 py-3 rounded-xl bg-white border border-slate-200">
              <span className="text-xs font-medium tracking-wide text-slate-500 uppercase">Data sources</span>
              {DATA_BADGES.map((d) => (
                <span key={d.name} className="inline-flex items-center gap-1.5 text-xs">
                  <span className="font-semibold text-slate-800">{d.name}</span>
                  <span className="text-slate-400">{d.text}</span>
                </span>
              ))}
              <Link to="/about#about-data" className="ms-auto inline-flex items-center gap-1 text-xs font-medium text-emerald-700 hover:underline">
                About the data <Icon name="arrowRight" className="w-3.5 h-3.5" />
              </Link>
            </div>
          </section>

          {/* ---------- Location + Details (side by side on large screens) ---------- */}
          <div className="grid grid-cols-1 gap-10 xl:grid-cols-2 xl:gap-8 xl:items-start">
            <Section
              id="location"
              step="1"
              title="Farm location"
              subtitle="Search, use GPS, or click on the map"
              status={farmLocation ? { tone: 'done', text: 'Selected' } : { tone: 'todo', text: 'Required' }}
            >
              {/* `isolate` keeps Leaflet's high z-index map layers under the sticky header */}
              <div className="isolate">
                <FarmMap onLocationSelect={setFarmLocation} />
              </div>
            </Section>

            <Section
              id="details"
              step="2"
              title="Farm details"
              subtitle="Crop, soil, water and priorities"
              status={
                submitted
                  ? { tone: 'done', text: 'Submitted' }
                  : farmLocation
                    ? { tone: 'todo', text: 'Next step' }
                    : { tone: 'muted', text: 'Pick a location first' }
              }
            >
              <FarmerInputForm location={farmLocation} onSubmit={handleFarmSubmit} />
            </Section>
          </div>

          {/* ---------- Analysis ---------- */}
          <Section
            id="analysis"
            step="3"
            title="Rotation analysis"
            subtitle="How each strategy scores for your farm"
            status={
              analyzing
                ? { tone: 'info', text: 'Analyzing…' }
                : analysis
                  ? { tone: 'done', text: 'Live results' }
                  : isExample
                    ? { tone: 'todo', text: 'Example' }
                    : { tone: 'muted', text: 'Waiting for your farm' }
            }
          >
            <div className="space-y-4">
              {analyzing && (
                <div className="flex items-center gap-3 p-4 rounded-xl bg-white border border-slate-200 text-sm text-slate-700">
                  <span className="w-4 h-4 rounded-full border-2 border-emerald-600 border-t-transparent animate-spin" />
                  Analyzing your farm with NASA POWER and SoilGrids data… this can take a few seconds.
                </div>
              )}

              {analyzeError && (
                <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700" role="alert">
                  <p className="font-semibold">Analysis failed</p>
                  <p className="mt-1">{analyzeError}</p>
                </div>
              )}

              {/* POST /api/explain/ result */}
              {/* `key` resets the saved translations when a new analysis comes in */}
              {explanation && (
                <ExplanationCard
                  key={baselineAnalysis?.analysis_id}
                  analysis={baselineAnalysis ?? analysis}
                  initial={explanation}
                />
              )}

              {/* Alerts from the analysis: { severity_label, reason, action, month, crops, ... } */}
              {analysis?.alerts?.length > 0 && (
                <div className="space-y-3">
                  <p className="flex flex-wrap items-center gap-2 text-sm font-semibold text-slate-900">
                    <Icon name="alert" className="w-4 h-4 text-amber-600" />
                    Risk alerts for your current rotation
                    <span className={`px-2 py-0.5 text-[11px] font-medium rounded border ${simulated ? 'bg-violet-50 text-violet-800 border-violet-200' : 'bg-slate-100 text-slate-600 border-slate-200'}`}>
                      {simulated ? 'SIMULATED' : 'HISTORICAL (2006–2025)'}
                    </span>
                  </p>
                  <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                    {analysis.alerts.map((a, i) => {
                      const level = (a.severity || '').toLowerCase();
                      const tone =
                        level === 'critical'
                          ? 'border-red-200 bg-red-50 text-red-700'
                          : level === 'high' || level === 'warning' || level === 'serious'
                            ? 'border-amber-200 bg-amber-50 text-amber-800'
                            : 'border-slate-200 bg-slate-50 text-slate-700';
                      const bar =
                        level === 'critical' ? 'bg-red-500'
                          : level === 'high' || level === 'warning' || level === 'serious' ? 'bg-amber-500'
                            : 'bg-slate-300';
                      return (
                        <div key={i} className="relative p-4 pl-5 overflow-hidden rounded-xl bg-white border border-slate-200">
                          <span className={`absolute inset-y-0 left-0 w-1 ${bar}`} aria-hidden="true" />
                          <div className="flex flex-wrap items-center gap-2">
                            <span className={`px-2 py-0.5 text-[11px] font-medium rounded border ${tone}`}>
                              {a.severity_label || a.severity || 'Alert'}
                            </span>
                            {a.type && (
                              <span className="text-xs font-medium text-slate-500 capitalize">
                                {String(a.type).replace(/_/g, ' ')}
                              </span>
                            )}
                          </div>
                          <p className="mt-2 text-sm text-slate-800">{a.reason || a.message || a.title}</p>
                          {a.action && (
                            <p className="mt-2 text-sm text-slate-600">
                              <span className="font-semibold text-slate-800">Recommended action: </span>
                              {a.action}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Data quality warnings */}
              {analysis?.data_quality?.warnings?.length > 0 && (
                <div className="p-4 rounded-xl bg-white border border-slate-200">
                  <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">Data notes</p>
                  <ul className="mt-1 list-disc pl-5 text-sm text-slate-600 space-y-0.5">
                    {analysis.data_quality.warnings.map((w, i) => (
                      <li key={i}>{w}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Example banner — makes it impossible to mistake sample numbers for your farm */}
              {isExample && (
                <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl bg-amber-50 border border-dashed border-amber-300">
                  <p className="text-sm text-amber-900">
                    <span className="font-semibold">Example data, not your farm.</span> These are sample numbers
                    to show what the analysis looks like.
                  </p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setShowExample(false)}
                      className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50"
                    >
                      Clear example
                    </button>
                    <button
                      type="button"
                      onClick={() => goTo(farmLocation ? 'details' : 'location')}
                      className="px-3 py-1.5 text-xs font-medium text-white bg-emerald-700 rounded-md hover:bg-emerald-800"
                    >
                      Analyze my farm
                    </button>
                  </div>
                </div>
              )}

              {shown ? (
                <>
                  <Charts analysis={shown} />
                  {/* Step 5–6: side-by-side comparison of the 3 rotations (real results only) */}
                  {analysis && <StrategyComparison analysis={analysis} />}
                </>
              ) : (
                !analyzing && (
                  /* Empty state: no fake numbers before the farmer runs an analysis */
                  <div className="p-8 text-center bg-white border border-slate-200 rounded-xl">
                    <span className="inline-flex items-center justify-center w-11 h-11 rounded-lg bg-slate-100 text-slate-500">
                      <Icon name="chart" className="w-5 h-5" />
                    </span>
                    <h3 className="mt-3 text-base font-semibold text-slate-900">No analysis yet</h3>
                    <p className="mt-1 text-sm text-slate-500">
                      Results compare crop-rotation strategies for your field using NASA climate and soil data.
                    </p>

                    <ol className="mt-6 grid gap-3 text-left sm:grid-cols-3 max-w-2xl mx-auto">
                      {[
                        ['1', 'Select location', farmLocation ? 'Completed' : 'Search or click on the map'],
                        ['2', 'Add farm details', 'Crop, water and priorities'],
                        ['3', 'Run analysis', 'Scores, risk alerts and advice'],
                      ].map(([n, title, text]) => (
                        <li key={n} className="flex gap-3 p-3 rounded-lg border border-slate-200">
                          <span className="flex items-center justify-center w-6 h-6 shrink-0 rounded-full bg-slate-100 text-slate-600 text-xs font-semibold">
                            {n}
                          </span>
                          <div>
                            <p className="text-sm font-semibold text-slate-800">{title}</p>
                            <p className="text-xs text-slate-500">{text}</p>
                          </div>
                        </li>
                      ))}
                    </ol>

                    <div className="mt-6 flex flex-wrap justify-center gap-3">
                      <button
                        type="button"
                        onClick={() => goTo(farmLocation ? 'details' : 'location')}
                        className="px-4 py-2 text-sm font-medium text-white bg-emerald-700 rounded-lg hover:bg-emerald-800"
                      >
                        {farmLocation ? 'Add farm details' : 'Select farm location'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowExample(true)}
                        className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
                      >
                        View example
                      </button>
                    </div>
                  </div>
                )
              )}

              {analysis?.disclaimer && (
                <p className="text-xs text-slate-500">{analysis.disclaimer}</p>
              )}
            </div>
          </Section>

          {/* ---------- What-If (scenario re-run of /api/analyze/) ---------- */}
          <Section
            id="whatif"
            step="4"
            title="Climate scenarios"
            subtitle="Test how a hotter or drier climate would affect the results"
          >
            <WhatIfPanel
              key={baselineAnalysis?.analysis_id ?? 'none'}
              basePayload={basePayload}
              baselineAnalysis={baselineAnalysis}
              scenarioAnalysis={scenarioAnalysis}
              onRun={runScenario}
              onReset={resetScenario}
            />
          </Section>

          {/* ---------- Weather for the selected place (Open-Meteo) ---------- */}
          <Section
            id="weather"
            step="5"
            title="Local weather"
            subtitle="Current conditions and the 7-day forecast or history"
          >
            <WeatherPanel location={farmLocation} />
          </Section>

          {/* ---------- AI Assistant (POST /api/chat/) ---------- */}
          <Section
            id="assistant"
            step="6"
            title="AI assistant"
            subtitle="Questions about crops, soil, water or your analysis"
            status={{ tone: 'info', text: 'English · اردو · سنڌي · پنجابی' }}
          >
            {/* Only real results go to the assistant — never the example */}
            <ChatPanel analysis={analysis} />
          </Section>

        </main>

        <Footer />
      </div>
    </div>
  );
}
