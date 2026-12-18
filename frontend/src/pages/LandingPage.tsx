import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Activity,
  ArrowRight,
  Brain,
  ChevronDown,
  Cpu,
  FileText,
  Layers,
  Lock,
  ScanEye,
  ShieldCheck,
  Sparkles,
  Upload,
} from 'lucide-react';
import { Navbar } from '../components/Navbar';
import { EyeVisualization3D } from '../components/EyeVisualization3D';

const pipelineSteps = [
  {
    step: '01',
    title: 'Upload & Format Verification',
    description:
      'Accepts JPG, JPEG, and PNG fundus images with magic-byte content checks and configurable size limits.',
    icon: Upload,
  },
  {
    step: '02',
    title: 'Heuristic Quality Screening',
    description:
      'Evaluates resolution, sharpness (Laplacian variance), exposure, and circular fundus framing before inference.',
    icon: ShieldCheck,
  },
  {
    step: '03',
    title: 'Multi-Label Neural Inference',
    description:
      'Runs EfficientNet-B0 or foundation-model adapters (RETFound / DINOv3) with multi-hot sigmoid scoring.',
    icon: Brain,
  },
  {
    step: '04',
    title: 'Grad-CAM & PDF Reporting',
    description:
      'Generates class-specific spatial attribution overlays and downloadable research-support PDF reports.',
    icon: FileText,
  },
];

const faqs = [
  {
    q: 'Is RetinaScan AI a medical diagnostic device?',
    a: 'No. RetinaScan AI is a research-stage screening-support platform. Model outputs are uncalibrated decision scores and require review by a qualified eye-care professional.',
  },
  {
    q: 'Can I test the platform without trained model weights or Supabase credentials?',
    a: 'Yes. Demonstration Mode uses bundled simulation fixtures so you can explore upload validation, multi-label results, Grad-CAM comparison, analytics, and PDF export without external credentials.',
  },
  {
    q: 'How are uploaded retinal photographs handled for privacy?',
    a: 'Images are processed in ephemeral temporary storage and cleaned up immediately unless you explicitly opt in to saving the scan in private Supabase Storage protected by Row-Level Security.',
  },
  {
    q: 'What does the Grad-CAM heatmap represent?',
    a: 'Grad-CAM highlights image regions that most strongly influenced a specific class score in the CNN backbone. It shows approximate model attention and does not establish clinical lesion locations.',
  },
];

export function LandingPage() {
  return (
    <div id="top" className="min-h-screen bg-[var(--bg-primary)] text-[var(--text-primary)]">
      <Navbar />

      {/* Hero Section */}
      <section className="mx-auto max-w-7xl px-4 pb-16 pt-12 sm:px-6 lg:px-8 lg:pt-20">
        <div className="grid items-center gap-12 lg:grid-cols-12">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
            className="lg:col-span-6"
          >
            <div className="inline-flex items-center gap-2 rounded-full border border-[var(--border-accent)] bg-[#00D4C8]/10 px-3.5 py-1.5 font-mono-tech text-xs text-[#00D4C8]">
              <Sparkles className="h-3.5 w-3.5" />
              RESEARCH-STAGE RETINAL SCREENING PLATFORM
            </div>

            <h1 className="font-display mt-6 text-4xl font-extrabold tracking-tight sm:text-5xl lg:text-6xl">
              See Beyond the Visible.
            </h1>

            <p className="mt-5 max-w-xl text-base leading-relaxed text-[var(--text-secondary)] sm:text-lg">
              AI-powered retinal image analysis for intelligent screening and clinical
              research.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <Link
                to="/dashboard/new-scan"
                className="inline-flex items-center gap-2 rounded-2xl bg-[#00D4C8] px-6 py-3.5 text-sm font-semibold text-[#060B14] transition-opacity hover:opacity-90"
              >
                Start Screening
                <ArrowRight className="h-4 w-4" />
              </Link>
              <a
                href="#technology"
                className="inline-flex items-center gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-6 py-3.5 text-sm font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--border-accent)]"
              >
                Explore Technology
              </a>
            </div>

            <div className="mt-10 grid grid-cols-3 gap-4 border-t border-[var(--border-subtle)] pt-6">
              <div>
                <p className="font-mono-tech text-xs uppercase tracking-wider text-[var(--text-secondary)]">
                  Classification
                </p>
                <p className="mt-1 text-sm font-semibold">Multi-Label RFMiD</p>
              </div>
              <div>
                <p className="font-mono-tech text-xs uppercase tracking-wider text-[var(--text-secondary)]">
                  Explainability
                </p>
                <p className="mt-1 text-sm font-semibold">Class-Specific Grad-CAM</p>
              </div>
              <div>
                <p className="font-mono-tech text-xs uppercase tracking-wider text-[var(--text-secondary)]">
                  Operating Modes
                </p>
                <p className="mt-1 text-sm font-semibold">Demo &amp; Real Inference</p>
              </div>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5, delay: 0.1 }}
            className="surface-card overflow-hidden p-2 lg:col-span-6"
          >
            <EyeVisualization3D />
          </motion.div>
        </div>
      </section>

      {/* How It Works */}
      <section
        id="how-it-works"
        className="border-t border-[var(--border-subtle)] bg-[var(--bg-secondary)]/50 py-16"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="font-mono-tech text-xs uppercase tracking-widest text-[#00D4C8]">
              Workflow
            </p>
            <h2 className="font-display mt-2 text-3xl font-bold tracking-tight">
              How the screening pipeline works
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[var(--text-secondary)]">
              Every uploaded fundus photograph moves through deterministic quality
              heuristics, standardized preprocessing, neural inference, and spatial
              attribution before generating a downloadable report.
            </p>
          </div>

          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {pipelineSteps.map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.step} className="surface-card p-6">
                  <div className="flex items-center justify-between">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#00D4C8]/12 text-[#00D4C8]">
                      <Icon className="h-5 w-5" />
                    </span>
                    <span className="font-mono-tech text-xs text-[var(--text-secondary)]">
                      STAGE {item.step}
                    </span>
                  </div>
                  <h3 className="mt-4 text-base font-semibold">{item.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
                    {item.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Technology & Architecture */}
      <section id="technology" className="border-t border-[var(--border-subtle)] py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-8 lg:grid-cols-3">
            <div className="surface-card p-6">
              <Layers className="h-6 w-6 text-[#00D4C8]" />
              <h3 className="mt-4 text-lg font-semibold">Multi-Label Image Analysis</h3>
              <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
                Retinal scans frequently exhibit co-occurring findings. RetinaScan AI
                uses independent sigmoid outputs with <code className="font-mono-tech">BCEWithLogitsLoss</code>{' '}
                and dynamically derived class mappings from verified dataset metadata.
              </p>
            </div>

            <div className="surface-card p-6">
              <ScanEye className="h-6 w-6 text-[#4F8CFF]" />
              <h3 className="mt-4 text-lg font-semibold">Explainable AI (Grad-CAM)</h3>
              <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
                Generates class-specific Grad-CAM overlays aligned to the original fundus
                image, with interactive comparison sliders and opacity controls. Transformer
                backbones explicitly report their compatible attribution status.
              </p>
            </div>

            <div className="surface-card p-6">
              <Cpu className="h-6 w-6 text-[#00D4C8]" />
              <h3 className="mt-4 text-lg font-semibold">Dual Model Architecture</h3>
              <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
                Track A runs EfficientNet-B0 (<code className="font-mono-tech">retinascan_efficientnet_b0.pth</code>)
                for fast CPU/GPU inference. Track B provides separate configurable adapters
                for RETFound and DINOv3 without conflating architectures.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Research Methodology & Data Privacy */}
      <section
        id="research"
        className="border-t border-[var(--border-subtle)] bg-[var(--bg-secondary)]/50 py-16"
      >
        <div className="mx-auto grid max-w-7xl gap-8 px-4 sm:px-6 lg:grid-cols-2 lg:px-8">
          <div className="surface-card p-7">
            <div className="flex items-center gap-2.5 text-[#4F8CFF]">
              <Activity className="h-5 w-5" />
              <span className="font-mono-tech text-xs uppercase tracking-wider">
                Research Methodology
              </span>
            </div>
            <h3 className="font-display mt-3 text-2xl font-bold">
              Strict Split Integrity &amp; Honest Reporting
            </h3>
            <p className="mt-3 text-sm leading-relaxed text-[var(--text-secondary)]">
              Training scripts preserve official RFMiD train/validation/test partitions,
              audit for missing or duplicate files, and check for split leakage. Thresholds
              are tuned solely on validation data, and evaluation dashboards display
              &ldquo;Evaluation pending&rdquo; whenever real test metrics are not yet generated.
            </p>
          </div>

          <div className="surface-card p-7">
            <div className="flex items-center gap-2.5 text-[#00D4C8]">
              <Lock className="h-5 w-5" />
              <span className="font-mono-tech text-xs uppercase tracking-wider">
                Data Privacy &amp; Isolation
              </span>
            </div>
            <h3 className="font-display mt-3 text-2xl font-bold">
              Private Storage &amp; Ephemeral Defaults
            </h3>
            <p className="mt-3 text-sm leading-relaxed text-[var(--text-secondary)]">
              Uploaded images are never permanently stored without explicit user consent.
              Authenticated user records are isolated with PostgreSQL Row-Level Security
              and private Supabase Storage buckets, while Guest Demonstration Mode runs
              without persisting sensitive medical data.
            </p>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="border-t border-[var(--border-subtle)] py-16">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <h2 className="font-display text-center text-3xl font-bold tracking-tight">
            Frequently Asked Questions
          </h2>
          <div className="mt-8 space-y-3">
            {faqs.map((item) => (
              <details
                key={item.q}
                className="surface-card group px-5 py-4 [&_summary::-webkit-details-marker]:hidden"
              >
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-semibold">
                  <span>{item.q}</span>
                  <ChevronDown className="h-4 w-4 shrink-0 text-[var(--text-secondary)] transition-transform group-open:rotate-180" />
                </summary>
                <p className="mt-3 text-sm leading-relaxed text-[var(--text-secondary)]">
                  {item.a}
                </p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-[var(--border-subtle)] bg-[var(--bg-secondary)] py-10">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <div>
            <p className="font-display text-sm font-bold">
              RetinaScan <span className="text-[#00D4C8]">AI</span>
            </p>
            <p className="mt-1 max-w-2xl text-xs leading-relaxed text-[var(--text-secondary)]">
              Research-Use Disclaimer: RetinaScan AI is an experimental research and
              screening-support platform. It is not a certified medical device and does
              not provide medical diagnoses, prescriptions, or treatment plans. Always
              consult a qualified ophthalmologist or healthcare professional.
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs text-[var(--text-secondary)]">
            <Link to="/auth" className="hover:text-[var(--text-primary)]">
              Sign In
            </Link>
            <Link to="/dashboard" className="hover:text-[var(--text-primary)]">
              Dashboard
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
