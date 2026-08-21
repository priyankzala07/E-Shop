import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import '../styles/auth.css';

const OTPVerification = () => {
  const navigate = useNavigate();
  const [email, setEmail] = useState(
    () => localStorage.getItem('pendingVerificationEmail') || ''
  );
  const [otp, setOtp] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!email) {
      navigate('/register');
    }
  }, [email, navigate]);

  const verifyOtp = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      const res = await fetch(`${process.env.REACT_APP_API_URL}/api/auth/verify-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, otp })
      });

      const data = await res.json();

      if (!res.ok) {
        alert(data.message || 'OTP verification failed');
        return;
      }

      localStorage.removeItem('pendingVerificationEmail');
      alert('Email verified successfully. Please login.');
      navigate('/login');
    } catch (error) {
      console.error(error);
      alert('Could not connect to the server');
    } finally {
      setLoading(false);
    }
  };

  const resendOtp = async () => {
    setLoading(true);

    try {
      const res = await fetch(`${process.env.REACT_APP_API_URL}/api/auth/resend-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email })
      });

      const data = await res.json();
      alert(data.message || 'Request completed');
    } catch (error) {
      console.error(error);
      alert('Could not connect to the server');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-container">
      <form onSubmit={verifyOtp} className="auth-form">
        <h2>Verify Email</h2>

        <p>
          Enter the 6-digit OTP sent to <strong>{email}</strong>.
        </p>

        <input
          type="text"
          inputMode="numeric"
          pattern="[0-9]{6}"
          maxLength={6}
          placeholder="Enter 6-digit OTP"
          value={otp}
          onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
          required
        />

        <button type="submit" className="btn" disabled={loading}>
          {loading ? 'Verifying...' : 'Verify OTP'}
        </button>

        <button
          type="button"
          className="btn"
          onClick={resendOtp}
          disabled={loading}
          style={{ marginTop: '10px' }}
        >
          Resend OTP
        </button>
      </form>
    </div>
  );
};

export default OTPVerification;
