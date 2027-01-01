import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, ArrowDown, Eye, Move, RotateCcw } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { EyeVisualization3D } from '../components/EyeVisualization3D';
import './landing.css';

const chapters = [
  [
    'Retinal imaging & AI',
    'A closer look',
    'at the retina.',
    'Explore retinal photographs with AI, check image quality, and turn model scores into readable research reports.',
  ],
  [
    '02  /  Capture',
    'Bring it',
    'into focus.',
    'Start with a centered, unedited fundus photograph. Choose one eye for diabetic retinopathy grading or a left and right pair for six condition scores.',
  ],
  [
    '03  /  Quality check',
    'Across',
    'the image.',
    'Before analysis, the scanner checks resolution, sharpness, exposure and framing. If a photo fails, review the quality notes and try another image.',
  ],
  [
    '04  /  Anatomy',
    'Inside',
    'the eye.',
    'Light passes through the cornea and pupil. The lens focuses it on the retina. Rotate this illustration to explore the layers. The model works from photos, not a 3D reconstruction.',
  ],
  [
    '05  /  Research report',
    'From pixels',
    'to a report.',
    'Read model scores alongside quality notes, download a PDF, or sign in to save a scan to your private history. Demo scans use simulated findings.',
  ],
];

export function LandingPage() {
  const { user, enterGuestDemo } = useAuth();
  const navigate = useNavigate();
  const [opening, setOpening] = useState(
    () =>
      !location.hash &&
      !window.scrollY &&
      !matchMedia('(prefers-reduced-motion: reduce)').matches,
  );
  useEffect(() => {
    if (!opening) return;
    const skip = () => setOpening(false);
    window.addEventListener('scroll', skip, { passive: true });
    window.addEventListener('pointerdown', skip);
    window.addEventListener('keydown', skip);
    return () => {
      window.removeEventListener('scroll', skip);
      window.removeEventListener('pointerdown', skip);
      window.removeEventListener('keydown', skip);
    };
  }, [opening]);
  const [active, setActive] = useState(0);
  const story = useRef<HTMLElement>(null);
  const eye = useRef<HTMLCanvasElement>(null);
  function jump(index: number) {
    const el = story.current!;
    window.scrollTo({
      top:
        el.offsetTop +
        ((el.offsetHeight - el.firstElementChild!.clientHeight) * index) / 4,
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches
        ? 'instant'
        : 'smooth',
    });
  }
  useEffect(() => {
    if (location.hash === '#workflow') jump(1);
    if (location.hash === '#research')
      document.getElementById('research')?.scrollIntoView();
  }, []);
  const [tag, title, accent, body] = chapters[active];
  return (
    <main className="atlas">
      {opening && (
        <div
          className="aperture"
          aria-hidden="true"
          onAnimationEnd={(e) => {
            if (e.target === e.currentTarget) setOpening(false);
          }}
        >
          <div className="optic-mark">
            <svg
              viewBox="0 0 240 150"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path pathLength="1" d="M10 75 Q120 -48 230 75 Q120 198 10 75Z" />
              <circle
                cx="120"
                cy="75"
                r="44"
                strokeDasharray="1 4"
                strokeWidth="9"
              />
              <circle cx="120" cy="75" r="31" />
              <circle cx="120" cy="75" r="15" fill="currentColor" />
            </svg>
            <strong>
              retina<span>scan</span>
            </strong>
          </div>
        </div>
      )}
      <section ref={story} className="journey">
        <div className="hero" data-scene={active}>
          <div className="night" aria-hidden="true" />
          <div className="afterglow" aria-hidden="true" />
          <div className="scope" aria-hidden="true">
            <i />
            <i />
            <i />
          </div>
          <div className="sweep" aria-hidden="true">
            <i />
          </div>
          <header>
            <button className="wordmark" onClick={() => jump(0)}>
              <Eye size={30} />
              retinascan
            </button>
            <nav>
              <button onClick={() => jump(1)}>How it works</button>
              <a href="#research">Research</a>
            </nav>
            <Link className="login" to={user ? '/dashboard' : '/auth'}>
              {user ? 'Workspace' : 'Sign in'} <ArrowRight size={16} />
            </Link>
          </header>
          <div className="stage">
            <div className="copy">
              <div className="storytext">
                <small>{tag}</small>
                <h1>
                  {title}
                  <br />
                  <em>{accent}</em>
                </h1>
              </div>
              <div className="details">
                <p>{body}</p>
                {active === 0 || active === 4 ? (
                  <div className="flex flex-wrap items-center gap-6">
                    <Link
                      className="begin"
                      to={user ? '/dashboard/new-scan' : '/auth'}
                    >
                      Start scanning <ArrowRight size={18} />
                    </Link>
                    <button
                      onClick={() => {
                        if (!user) enterGuestDemo();
                        navigate('/dashboard');
                      }}
                    >
                      {user ? 'Open dashboard' : 'Open as guest'}
                    </button>
                  </div>
                ) : (
                  <button
                    className="nextScene"
                    onClick={() => jump(active + 1)}
                  >
                    {
                      [
                        '',
                        'Check quality',
                        'Explore anatomy',
                        'View reporting',
                      ][active]
                    }{' '}
                    <ArrowDown size={16} />
                  </button>
                )}
              </div>
            </div>
            <figure>
              <EyeVisualization3D
                story={story}
                canvasRef={eye}
                onChapter={setActive}
              />
              <figcaption>
                <Move size={14} /> Drag to rotate{' '}
                <button
                  title="Reset rotation"
                  aria-label="Reset rotation"
                  onClick={() =>
                    eye.current?.dispatchEvent(new Event('resetview'))
                  }
                >
                  <RotateCcw size={15} />
                </button>
              </figcaption>
            </figure>
          </div>
          <footer>
            <button onClick={() => (active < 4 ? jump(active + 1) : jump(0))}>
              <ArrowDown
                size={16}
                style={{ transform: active === 4 ? 'rotate(180deg)' : '' }}
              />
              {active === 4 ? 'Back to start' : 'Scroll to explore'}
            </button>
            <div className="timeline" aria-label="Scene navigation">
              {chapters.map(([label], i) => (
                <button
                  key={label}
                  onClick={() => jump(i)}
                  aria-label={label}
                  aria-current={active === i ? 'step' : undefined}
                >
                  0{i + 1}
                </button>
              ))}
            </div>
            <span>For research use only</span>
          </footer>
        </div>
      </section>
      <section id="research">
        <small>Research scope</small>
        <h2>About the models</h2>
        <p>
          Single-eye analysis uses an APTOS ensemble. Paired analysis uses an
          ODIR model. The animated scan is an illustration of the workflow.
          Model scores cannot establish or rule out a diagnosis. Use only
          de-identified images you have permission to process.
        </p>
        <button onClick={() => jump(0)}>Return to the top ↑</button>
      </section>
    </main>
  );
}
