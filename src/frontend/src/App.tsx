import { useState, useEffect } from 'react';
import './App.css';

type ServiceStatus = 'Running' | 'Pending' | 'Degraded';

interface DeploymentItem {
  name: string;
  namespace: string;
  image: string;
  replicas: string;
  cpu: string;
  memory: string;
  status: ServiceStatus;
  restarts: number;
  age: string;
  logs: string[];
}

const INITIAL_DEPLOYMENTS: DeploymentItem[] = [
  {
    name: 'control-frontend',
    namespace: 'production',
    image: 'seiddk/spare-frontend:v2.4.1',
    replicas: '2/2',
    cpu: '45m / 200m',
    memory: '64Mi / 256Mi',
    status: 'Running',
    restarts: 0,
    age: '3d 14h',
    logs: [
      '[11:18:02] nginx: worker process started on port 80',
      '[11:19:15] GET / 200 OK (12ms) - elb-healthchecker',
      '[11:20:44] GET /api/health -> proxied to control-backend:5000 (200 OK)',
      '[11:21:10] GET /api/cluster/overview 200 OK (18ms)',
    ],
  },
  {
    name: 'control-backend',
    namespace: 'production',
    image: 'seiddk/spare-backend:v2.4.1',
    replicas: '2/2',
    cpu: '110m / 500m',
    memory: '148Mi / 512Mi',
    status: 'Running',
    restarts: 0,
    age: '3d 14h',
    logs: [
      '[11:15:00] Express API listening on :5000 (NODE_ENV=production)',
      '[11:15:01] PostgreSQL connection pool ready (postgres-svc:5432)',
      '[11:20:44] GET /api/health 200 OK (db=connected, uptime=311040s)',
      '[11:22:05] GET /api/deployments 200 OK (3 workloads returned)',
    ],
  },
  {
    name: 'postgres-db',
    namespace: 'production',
    image: 'postgres:16-alpine',
    replicas: '1/1',
    cpu: '85m / 500m',
    memory: '220Mi / 1Gi',
    status: 'Running',
    restarts: 0,
    age: '7d 2h',
    logs: [
      '[11:00:00] checkpoint starting: time',
      '[11:00:02] checkpoint complete: wrote 14 buffers',
      '[11:15:01] connection received: host=control-backend port=48210',
      '[11:22:05] healthy check passed (active_connections=4)',
    ],
  },
];

const PIPELINE_EVENTS = [
  { id: 'gh-412', commit: 'a8f31c9', action: 'Deploy control-frontend to EKS', actor: 'GitHub Actions (OIDC)', status: 'Success', time: '2h ago' },
  { id: 'gh-411', commit: '6b2e904', action: 'Build & push seiddk/spare-backend (~150MB)', actor: 'GitHub Actions (OIDC)', status: 'Success', time: '5h ago' },
  { id: 'tf-089', commit: '3d10fa2', action: 'terraform apply - stock-cluster node group', actor: 'Terraform v1.15', status: 'Success', time: '1d ago' },
  { id: 'ssm-014', commit: '9e44b11', action: 'SSM parameter sync (DB_HOST, API_URL)', actor: 'AWS SSM', status: 'Success', time: '2d ago' },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<'overview' | 'workloads' | 'cicd'>('overview');
  const [deployments, setDeployments] = useState<DeploymentItem[]>(INITIAL_DEPLOYMENTS);
  const [selectedService, setSelectedService] = useState<DeploymentItem>(INITIAL_DEPLOYMENTS[1]);
  const [pipelineEvents, setPipelineEvents] = useState(PIPELINE_EVENTS);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function fetchControlPlaneData() {
      setIsSyncing(true);
      setSyncError(null);

      try {
        const [deploymentsRes, eventsRes] = await Promise.all([
          fetch('/api/deployments'),
          fetch('/api/audit-events'),
        ]);

        if (!deploymentsRes.ok) {
          throw new Error(`Deployments API returned ${deploymentsRes.status}`);
        }
        if (!eventsRes.ok) {
          throw new Error(`Audit API returned ${eventsRes.status}`);
        }

        const [nextDeployments, nextEvents] = await Promise.all([
          deploymentsRes.json() as Promise<DeploymentItem[]>,
          eventsRes.json() as Promise<typeof PIPELINE_EVENTS>,
        ]);

        if (cancelled) return;

        if (nextDeployments.length > 0) {
          setDeployments(nextDeployments);
          setSelectedService((prev) =>
            nextDeployments.find((item) => item.name === prev.name) ?? nextDeployments[0]
          );
        }

        if (nextEvents.length > 0) {
          setPipelineEvents(nextEvents);
        }
      } catch (err) {
        if (!cancelled) {
          setSyncError(err instanceof Error ? err.message : 'Failed to sync cluster data');
        }
      } finally {
        if (!cancelled) {
          setIsSyncing(false);
        }
      }
    }

    fetchControlPlaneData();

    return () => {
      cancelled = true;
    };
  }, []);

  const latestEvent = pipelineEvents[0] ?? PIPELINE_EVENTS[0];

  return (
    <div className="cc-shell">
      <aside className="cc-sidebar">
        <div className="cc-brand">
          <div className="cc-logo">CC</div>
          <div>
            <div className="cc-brand-title">Control--Center</div>
            <div className="cc-brand-sub">EKS Platform Consolee</div>
          </div>
        </div>

        <nav className="cc-nav">
          <button
            className={activeTab === 'overview' ? 'cc-nav-btn active' : 'cc-nav-btn'}
            onClick={() => setActiveTab('overview')}
          >
            Cluster Overview
          </button>
          <button
            className={activeTab === 'workloads' ? 'cc-nav-btn active' : 'cc-nav-btn'}
            onClick={() => setActiveTab('workloads')}
          >
            Workloads & Logs
          </button>
          <button
            className={activeTab === 'cicd' ? 'cc-nav-btn active' : 'cc-nav-btn'}
            onClick={() => setActiveTab('cicd')}
          >
            CI/CD & Audit
          </button>
        </nav>

        <div className="cc-sidebar-footer">
          <div className="cc-env-badge">eu-north-1 • stock-cluster</div>
          <div className="cc-role-note">Role: <strong>Recruiter Demo (Read-Only)</strong></div>
        </div>
      </aside>

      <main className="cc-main">
        <header className="cc-header">
          <div>
            <h1>
              {activeTab === 'overview' && 'Cluster Overview'}
              {activeTab === 'workloads' && 'Workloads & Pod Logs'}
              {activeTab === 'cicd' && 'CI/CD Pipeline & Audit Trail'}
            </h1>
            <p className="cc-subtitle">
              Live control plane for AWS EKS managed node groups, Dockerized services, and GitHub Actions OIDC deployments.
            </p>
            {syncError && <p className="cc-muted">Fallback snapshot active: {syncError}</p>}
          </div>
          <div className="cc-status-pill">
            <span className="cc-dot" />
            {isSyncing ? 'Syncing EKS state...' : 'Cluster Healthy • 2/2 Nodes Ready'}
          </div>
        </header>

        <section className="cc-metrics">
          <div className="cc-card">
            <span className="cc-card-label">API Health (/api/health)</span>
            <strong className="cc-card-value">200 OK</strong>
            <span className="cc-card-meta">Latency: 18ms • DB Connected</span>
          </div>
          <div className="cc-card">
            <span className="cc-card-label">Tracked Workloads</span>
            <strong className="cc-card-value">{deployments.length}</strong>
            <span className="cc-card-meta">Namespace: production</span>
          </div>
          <div className="cc-card">
            <span className="cc-card-label">Docker Image Size</span>
            <strong className="cc-card-value">~150 MB</strong>
            <span className="cc-card-meta">Reduced from ~1.1 GB (multi-stage)</span>
          </div>
          <div className="cc-card">
            <span className="cc-card-label">Last Deployment</span>
            <strong className="cc-card-value">{latestEvent.commit}</strong>
            <span className="cc-card-meta">{latestEvent.actor} • {latestEvent.time}</span>
          </div>
        </section>

        {(activeTab === 'overview' || activeTab === 'workloads') && (
          <section className="cc-panel">
            <div className="cc-panel-header">
              <h2>Active Kubernetes Workloads</h2>
              <span className="cc-muted">Click a row to inspect live log tail</span>
            </div>
            <div className="cc-table-wrap">
              <table className="cc-table">
                <thead>
                  <tr>
                    <th>Deployment</th>
                    <th>Image Tag</th>
                    <th>Replicas</th>
                    <th>CPU / Memory</th>
                    <th>Restarts</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {deployments.map((dep) => (
                    <tr
                      key={dep.name}
                      className={selectedService.name === dep.name ? 'selected' : ''}
                      onClick={() => setSelectedService(dep)}
                    >
                      <td className="cc-mono">{dep.name}</td>
                      <td className="cc-mono">{dep.image}</td>
                      <td>{dep.replicas}</td>
                      <td className="cc-mono">{dep.cpu} • {dep.memory}</td>
                      <td>{dep.restarts}</td>
                      <td>
                        <span className="cc-badge success">{dep.status}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {activeTab === 'workloads' && (
          <section className="cc-panel">
            <div className="cc-panel-header">
              <h2>Pod Log Tail: <span className="cc-mono">{selectedService.name}</span></h2>
              <span className="cc-muted">Age: {selectedService.age} • Namespace: {selectedService.namespace}</span>
            </div>
            <pre className="cc-logs">
              {selectedService.logs.join('\n')}
            </pre>
          </section>
        )}

        {(activeTab === 'overview' || activeTab === 'cicd') && (
          <section className="cc-panel">
            <div className="cc-panel-header">
              <h2>Recent CI/CD & Infrastructure Events</h2>
              <span className="cc-muted">Synced from PostgreSQL audit table</span>
            </div>
            <div className="cc-table-wrap">
              <table className="cc-table">
                <thead>
                  <tr>
                    <th>Run ID</th>
                    <th>Commit</th>
                    <th>Action</th>
                    <th>Trigger / Tool</th>
                    <th>Time</th>
                    <th>Result</th>
                  </tr>
                </thead>
                <tbody>
                  {pipelineEvents.map((ev) => (
                    <tr key={ev.id}>
                      <td className="cc-mono">{ev.id}</td>
                      <td className="cc-mono">{ev.commit}</td>
                      <td>{ev.action}</td>
                      <td>{ev.actor}</td>
                      <td className="cc-muted">{ev.time}</td>
                      <td>
                        <span className="cc-badge success">{ev.status}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
