import React, { useState, useEffect } from "react";
import { useAuth } from "../context/AuthContext";
import { Link, useNavigate, useLocation } from "react-router-dom";

const Login = () => {
  const [formData, setFormData] = useState({ email: "", password: "" });
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);

  const { login, user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (user) {
      const from = location.state?.from?.pathname || "/feed";
      navigate(from, { replace: true });
    }
  }, [user, navigate, location]);

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
    if (message) setMessage("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setMessage("");

    const result = await login(formData.email, formData.password, rememberMe);

    if (!result.success) {
      setMessage(result.message || "Invalid email or password.");
      if (typeof login.resetUser === "function") login.resetUser();
    } else {
      const from = location.state?.from?.pathname || "/feed";
      navigate(from, { replace: true });
    }

    setLoading(false);
  };

  const handleDemoLogin = async (type) => {
    setLoading(true);
    setMessage("");

    const accounts = {
      user: { email: "demo@minisocial.com", password: "demopass123" },
      admin: { email: "admin@minisocial.com", password: "adminpass123" },
    };

    const account = accounts[type];
    const result = await login(account.email, account.password, false);
    if (!result.success) setMessage(result.message);
    else navigate("/feed", { replace: true });

    setLoading(false);
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-indigo-50 via-white to-blue-100 p-6">
      <div className="max-w-md w-full bg-white/70 backdrop-blur-xl rounded-2xl shadow-2xl p-8 space-y-6 border border-gray-100">
        {/* Logo */}
        <div className="text-center">
          <Link to="/" className="inline-flex items-center space-x-2 mb-6 group">
            <div className="w-10 h-10 bg-gradient-to-br from-blue-600 to-purple-500 rounded-xl flex items-center justify-center text-white font-bold text-lg transition-transform group-hover:scale-110">
              M
            </div>
            <span className="text-2xl font-extrabold text-gray-800 group-hover:text-blue-600 transition-colors">
              MiniSocial
            </span>
          </Link>

          <h2 className="text-3xl font-bold text-gray-900">Welcome back 👋</h2>
          <p className="text-gray-600 mt-1">
            New here?{" "}
            <Link
              to="/register"
              className="font-medium text-blue-600 hover:text-blue-500 transition"
            >
              Create an account
            </Link>
          </p>
        </div>

        <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
          <h3 className="text-sm font-semibold text-blue-900 mb-2">
            Try a demo login
          </h3>
          <div className="flex space-x-2">
            <button
              type="button"
              onClick={() => handleDemoLogin("user")}
              disabled={loading}
              className="flex-1 py-2 rounded-lg bg-blue-600 text-white hover:bg-blue-700 disabled:bg-gray-400 transition-colors"
            >
              Demo User
            </button>
            <button
              type="button"
              onClick={() => handleDemoLogin("admin")}
              disabled={loading}
              className="flex-1 py-2 rounded-lg bg-purple-600 text-white hover:bg-purple-700 disabled:bg-gray-400 transition-colors"
            >
              Demo Admin
            </button>
          </div>
        </div>

        <div className="flex items-center justify-center relative">
          <div className="w-full border-t border-gray-300"></div>
          <span className="absolute bg-white px-3 text-sm text-gray-500">
            or sign in with your account
          </span>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          {message && (
            <div className="bg-red-50 border border-red-200 text-red-600 px-4 py-3 rounded-lg text-sm animate-pulse">
              ⚠️ {message}
            </div>
          )}

          <div>
            <label
              htmlFor="email"
              className="block text-sm font-medium text-gray-700 mb-1"
            >
              Email
            </label>
            <div className="relative">
              <input
                id="email"
                name="email"
                type="email"
                required
                value={formData.email}
                onChange={handleChange}
                disabled={loading}
                className="w-full rounded-lg border border-gray-300 focus:ring-2 focus:ring-blue-500 focus:border-transparent py-2.5 pl-10 pr-3 text-gray-900 placeholder-gray-400"
                placeholder="you@example.com"
              />
              <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-gray-400">
                📧
              </span>
            </div>
          </div>

          <div>
            <label
              htmlFor="password"
              className="block text-sm font-medium text-gray-700 mb-1"
            >
              Password
            </label>
            <div className="relative">
              <input
                id="password"
                name="password"
                type={showPassword ? "text" : "password"}
                required
                value={formData.password}
                onChange={handleChange}
                disabled={loading}
                className="w-full rounded-lg border border-gray-300 focus:ring-2 focus:ring-blue-500 focus:border-transparent py-2.5 pl-10 pr-10 text-gray-900 placeholder-gray-400"
                placeholder="••••••••"
              />
              <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-gray-400">
                🔒
              </span>
              <button
                type="button"
                className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-400 hover:text-gray-600"
                onClick={() => setShowPassword(!showPassword)}
              >
                {showPassword ? "🙈" : "👁️"}
              </button>
            </div>
          </div>

          {/* Remember & Forgot */}
          <div className="flex items-center justify-between">
            <label className="flex items-center text-sm text-gray-700">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="h-4 w-4 text-blue-600 focus:ring-blue-500 border-gray-300 rounded"
                disabled={loading}
              />
              <span className="ml-2">Remember me</span>
            </label>
            <Link
              to="/forgot-password"
              className="text-sm text-blue-600 hover:text-blue-500"
            >
              Forgot password?
            </Link>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-gradient-to-r from-blue-600 to-purple-600 text-white font-medium py-3 rounded-lg shadow-lg hover:opacity-90 disabled:opacity-70 transition-all duration-200 transform hover:scale-[1.02]"
          >
            {loading ? (
              <span className="flex items-center justify-center space-x-2">
                <div className="animate-spin h-5 w-5 border-2 border-white border-t-transparent rounded-full"></div>
                <span>Signing in...</span>
              </span>
            ) : (
              <>
                🚀 Sign in
              </>
            )}
          </button>

          <p className="text-center text-xs text-gray-500">
            By signing in, you agree to our{" "}
            <Link
              to="/terms"
              className="text-blue-600 hover:text-blue-500 underline"
            >
              Terms
            </Link>{" "}
            and{" "}
            <Link
              to="/privacy"
              className="text-blue-600 hover:text-blue-500 underline"
            >
              Privacy Policy
            </Link>
            .
          </p>
        </form>
      </div>
    </div>
  );
};

export default Login;
