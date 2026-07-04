import RunConsole from "@/components/RunConsole";
import { getPricingTiers } from "@/lib/pricing";

export default function HomePage() {
  const tiers = getPricingTiers();

  return (
    <>
      <header className="site-header">
        <div className="container">
          <div className="logo">
            Bench<span>Host</span>
          </div>
          <nav className="nav-links">
            <a href="#pricing">Pricing</a>
            <a href="#console">Console</a>
          </nav>
        </div>
      </header>

      <main>
        <section className="hero">
          <div className="container">
            <p className="hero-eyebrow">GCSP Entrepreneurship · Robotics Benchmarking</p>
            <h1>Hosted discovery-tool runs for university robotics labs</h1>
            <p>
              Submit your perception-planning-control stack as YAML. We queue the benchmark,
              meter GPU-minutes, and return a signed JSON certificate with compound excess
              and knob maps.
            </p>
          </div>
        </section>

        <section className="pricing-section" id="pricing">
          <div className="container">
            <p className="section-label">Pricing</p>
            <div className="pricing-grid">
              {tiers.map((tier, i) => (
                <div
                  key={tier.name}
                  className={`pricing-card${i === 1 ? " featured" : ""}`}
                >
                  <h3>{tier.name}</h3>
                  <div className="price-row">
                    <span className="rate">{tier.gpuMinuteRate}</span>
                    <span className="sub">{tier.perEvalRun}</span>
                  </div>
                  <ul>
                    {tier.notes.map((note) => (
                      <li key={note}>{note}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </section>

        <div className="container">
          <RunConsole />
        </div>
      </main>

      <footer className="footer">
        <div className="container">
          BenchHost v0.1 · Simulated worker · No real GPU required for local dev
        </div>
      </footer>
    </>
  );
}
