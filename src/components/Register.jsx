// src/components/Register.jsx
import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { Link, useNavigate } from 'react-router-dom';
import Notification from './Notification';

const Register = () => {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    confirmPassword: ''
  });
  const [loading, setLoading] = useState(false);
  const [notification, setNotification] = useState({
    message: '',
    type: 'info',
    show: false
  });
  const [emailError, setEmailError] = useState('');
  
  const { register } = useAuth();
  const navigate = useNavigate();

  const showNotification = (message, type = 'info') => {
    setNotification({
      message,
      type,
      show: true
    });
  };

  const handleCloseNotification = () => {
    setNotification(prev => ({
      ...prev,
      show: false
    }));
  };

  const checkEmailAvailability = async (email) => {
    if (email && /\S+@\S+\.\S+/.test(email)) {
      try {
        const response = await fetch(`/api/check-email?email=${email}`);
        const data = await response.json();
        
        if (data.exists) {
          setEmailError('This email is already registered');
        } else {
          setEmailError('');
        }
      } catch (error) {
        console.error('Email check error:', error);
      }
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    
    setFormData({
      ...formData,
      [name]: value
    });

    if (name === 'email') {
      setEmailError('');
      const timer = setTimeout(() => {
        checkEmailAvailability(value);
      }, 500);
      return () => clearTimeout(timer);
    }
  };

  const validateForm = () => {
    if (!formData.name.trim()) {
      showNotification('Full name is required', 'warning');
      return false;
    }

    if (!formData.email.trim()) {
      showNotification('Email address is required', 'warning');
      return false;
    }

    if (!/\S+@\S+\.\S+/.test(formData.email)) {
      showNotification('Please enter a valid email address', 'warning');
      return false;
    }

    if (emailError) {
      showNotification('This email is already registered', 'warning');
      return false;
    }

    if (formData.password.length < 6) {
      showNotification('Password must be at least 6 characters', 'warning');
      return false;
    }

    if (formData.password !== formData.confirmPassword) {
      showNotification('Passwords do not match', 'warning');
      return false;
    }

    return true;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    if (!validateForm()) {
      setLoading(false);
      return;
    }

    try {
      const result = await register(formData.name, formData.email, formData.password);
      
      if (result.success) {
        showNotification('Account created successfully! Welcome!', 'success');
        setTimeout(() => {
          navigate('/');
        }, 2000);
      } else {
        if (result.message && result.message.toLowerCase().includes('email') && 
            (result.message.toLowerCase().includes('already') || 
             result.message.toLowerCase().includes('exist'))) {
          showNotification('This email is already registered. Please use a different email or try logging in.', 'error');
        } else {
          showNotification(result.message || 'Registration failed', 'error');
        }
      }
    } catch (error) {
      console.error('Registration error:', error);
      
      if (error.response && error.response.data) {
        const errorMessage = error.response.data.message || error.response.data.error;
        if (errorMessage && errorMessage.toLowerCase().includes('email') && 
            (errorMessage.toLowerCase().includes('already') || 
             errorMessage.toLowerCase().includes('exist'))) {
          showNotification('This email is already registered. Please use a different email or try logging in.', 'error');
        } else {
          showNotification(errorMessage || 'Registration failed', 'error');
        }
      } else if (error.message) {
        if (error.message.toLowerCase().includes('email') && 
            (error.message.toLowerCase().includes('already') || 
             errorMessage.toLowerCase().includes('exist'))) {
          showNotification('This email is already registered. Please use a different email or try logging in.', 'error');
        } else {
          showNotification(error.message || 'An unexpected error occurred', 'error');
        }
      } else {
        showNotification('An unexpected error occurred', 'error');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-green-50 to-blue-100 py-12 px-4 sm:px-6 lg:px-8">
      <Notification
        message={notification.show ? notification.message : ''}
        type={notification.type}
        onClose={handleCloseNotification}
        duration={5000}
      />
      
      <div className="max-w-md w-full space-y-8">
        <div className="text-center">
          <div className="mx-auto w-16 h-16 bg-blue-500 rounded-full flex items-center justify-center mb-4">
            <span className="text-2xl text-white font-bold">✓</span>
          </div>
          <h2 className="text-3xl font-extrabold text-gray-900">
            Create your account
          </h2>
          <p className="mt-2 text-sm text-gray-600">
            Or{' '}
            <Link
              to="/login"
              className="font-medium text-blue-600 hover:text-blue-500 transition-colors"
            >
              sign in to existing account
            </Link>
          </p>
        </div>

        <form className="mt-8 space-y-6 bg-white rounded-xl shadow-sm border border-gray-200 p-8" onSubmit={handleSubmit}>
          <div className="space-y-4">
            <div>
              <label htmlFor="name" className="block text-sm font-medium text-gray-700 mb-1">
                Full name *
              </label>
              <input
                id="name"
                name="name"
                type="text"
                required
                className="w-full px-3 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors"
                placeholder="John Doe"
                value={formData.name}
                onChange={handleChange}
                disabled={loading}
                maxLength="50"
              />
            </div>

            <div>
              <label htmlFor="email" className="block text-sm font-medium text-gray-700 mb-1">
                Email address *
              </label>
              <input
                id="email"
                name="email"
                type="email"
                required
                className={`w-full px-3 py-3 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors ${
                  emailError ? 'border-red-500' : 'border-gray-300'
                }`}
                placeholder="example@email.com"
                value={formData.email}
                onChange={handleChange}
                disabled={loading}
              />
              {emailError && (
                <p className="text-red-500 text-xs mt-1">{emailError}</p>
              )}
            </div>

            <div>
              <label htmlFor="password" className="block text-sm font-medium text-gray-700 mb-1">
                Password *
              </label>
              <input
                id="password"
                name="password"
                type="password"
                required
                className="w-full px-3 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors"
                placeholder="••••••••"
                value={formData.password}
                onChange={handleChange}
                disabled={loading}
                minLength="6"
              />
              <p className="text-xs text-gray-500 mt-1">
                Must be at least 6 characters
              </p>
            </div>

            <div>
              <label htmlFor="confirmPassword" className="block text-sm font-medium text-gray-700 mb-1">
                Confirm password *
              </label>
              <input
                id="confirmPassword"
                name="confirmPassword"
                type="password"
                required
                className="w-full px-3 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors"
                placeholder="••••••••"
                value={formData.confirmPassword}
                onChange={handleChange}
                disabled={loading}
                minLength="6"
              />
            </div>
          </div>

          <div className="space-y-4">
            <button
              type="submit"
              disabled={loading || emailError}
              className="w-full bg-blue-500 text-white py-3 px-4 rounded-lg hover:bg-blue-600 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors font-medium flex items-center justify-center space-x-2"
            >
              {loading ? (
                <>
                  <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div>
                  <span>Creating account...</span>
                </>
              ) : (
                <span>Create account</span>
              )}
            </button>

            <div className="text-center">
              <p className="text-sm text-gray-600">
                Already have an account?{' '}
                <Link
                  to="/login"
                  className="font-medium text-blue-600 hover:text-blue-500 transition-colors"
                >
                  Sign in here
                </Link>
              </p>
            </div>
          </div>

          <div className="text-xs text-gray-500 text-center pt-4 border-t border-gray-200">
            By creating an account, you agree to our Terms of Service and Privacy Policy.
          </div>
        </form>
      </div>
    </div>
  );
};

export default Register;