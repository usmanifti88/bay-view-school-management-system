import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff, School, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { getErrorMessage } from '../../services/api.js';

export default function LoginPage() {
  const { user, loading, login } = useAuth();
  const notify = useToast();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  if (loading) return <div className="screen-loader">Loading your workspace…</div>;
  if (user) return <Navigate to="/dashboard" replace />;

  async function handleSubmit(event) {
    event.preventDefault();
    setSubmitting(true);
    try {
      await login({ email, password });
      notify('Welcome back. Your workspace is ready.');
      navigate('/dashboard', { replace: true });
    } catch (error) {
      notify(getErrorMessage(error), 'error');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="login-page">
      <section className="login-brand-panel">
        <div className="login-brand">
          <div className="brand-mark brand-mark-large"><School size={29} /></div>
          <div><strong>Bay View</strong><span>High School</span></div>
        </div>
        <div className="login-message">
          <span className="login-kicker">ONE SCHOOL. ONE SHARED VIEW.</span>
          <h1>School operations,<br /><em>connected.</em></h1>
          <p>Admissions, academics, finance and staff working from one trusted source of information.</p>
        </div>
        <div className="login-footer-note">
          <ShieldCheck size={17} />
          <span>Protected access for school teams and families</span>
        </div>
      </section>

      <section className="login-form-panel">
        <div className="login-form-wrap">
          <div className="mobile-login-brand">
            <div className="brand-mark"><School size={23} /></div>
            <strong>Bay View</strong>
          </div>
          <p className="eyebrow">WELCOME BACK</p>
          <h2>Sign in to your account</h2>
          <p className="login-subtitle">Use the account provided for your school role.</p>

          <form className="login-form" onSubmit={handleSubmit}>
            <label className="form-field">
              <span>Email address</span>
              <input
                type="email"
                autoComplete="username"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@bayview.edu"
                required
              />
            </label>
            <label className="form-field">
              <span>Password</span>
              <div className="password-field">
                <input
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="Enter your password"
                  required
                />
                <button
                  type="button"
                  className="password-toggle"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  onClick={() => setShowPassword((value) => !value)}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </label>
            <button className="button button-primary login-submit" disabled={submitting}>
              {submitting ? 'Signing in…' : 'Sign in'}
              {!submitting && <ArrowRight size={17} />}
            </button>
          </form>

          <div className="login-help">
            <span>Need access?</span>
            <p>Contact your school administrator to receive an account.</p>
          </div>
          <div className="login-bottom">Bay View High School · CS341 Database Systems project</div>
        </div>
      </section>
    </main>
  );
}
