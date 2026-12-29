import { useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, ArrowDown, Eye, Move } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { EyeVisualization3D } from '../components/EyeVisualization3D';
import './landing.css';

export function LandingPage() {
  const { user, enterGuestDemo } = useAuth();
  useEffect(() => {
    if (window.location.hash === '#workflow')
      document.getElementById('workflow')?.scrollIntoView();
  }, []);
  const navigate = useNavigate();
  return (
    <main className="atlas">
      <section className="hero">
        <header>
          <Link className="wordmark" to="/">
            <Eye size={30} />
            retinascan
          </Link>
          <nav>
            <a href="#workflow">How it works</a>
            <a href="#research">Research</a>
          </nav>
          <Link className="login" to={user ? '/dashboard' : '/auth'}>
            {user ? 'Workspace' : 'Sign in'} <ArrowRight size={16} />
          </Link>
        </header>
        <div className="stage">
          <div className="copy">
            <small>Retinal imaging &amp; AI</small>
            <h1>
              A closer look
              <br />
              <em>at the retina.</em>
            </h1>
            <p>
              Explore retinal photographs with AI, check image quality, and turn
              model scores into readable research reports.
            </p>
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
                {user ? 'Open dashboard' : 'Explore demo'}
              </button>
            </div>
          </div>
          <figure>
            <EyeVisualization3D />
            <figcaption>
              <Move size={14} /> Drag to rotate
            </figcaption>
          </figure>
        </div>
        <footer>
          <a href="#workflow">
            <ArrowDown size={16} /> Discover the workflow
          </a>
          <span>For research use only</span>
        </footer>
      </section>
      <section id="workflow">
        <small>How it works</small>
        <h2>From image to insight</h2>
        <div className="grid gap-8 md:grid-cols-3">
          {[
            'Select a photograph',
            'Check image quality',
            'Read your report',
          ].map((step, i) => (
            <article key={step}>
              <small>0{i + 1}</small>
              <h3>{step}</h3>
              <p>
                {
                  [
                    'In Real Model mode, choose one eye for diabetic retinopathy grading or both eyes to explore six condition scores.',
                    'Use a centered, evenly lit fundus image. Review the automated checks for resolution, sharpness and exposure before continuing.',
                    'View scores and quality notes together on screen. Download the PDF to keep a copy of your results.',
                  ][i]
                }
              </p>
            </article>
          ))}
        </div>
        <div id="research">
          <small>Research scope</small>
          <p>
            RetinaScan is experimental. Model scores cannot establish or rule
            out a diagnosis. Demo scans use simulated findings. Use only
            de-identified images you have permission to process.
          </p>
        </div>
      </section>
    </main>
  );
}
