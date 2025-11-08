// src/pages/Home.js
import React from 'react';
import { useAuth } from '../context/AuthContext';
import { Link } from 'react-router-dom';
import Login from '../components/Login';
import Notification from '../components/Notification';
import { 
  MessageSquare, 
  Heart, 
  Users, 
  Edit3, 
  User, 
  Compass,
  ArrowRight,
  Sparkles
} from 'lucide-react';

const Home = () => {
  const { isAuthenticated, user, notification, handleCloseNotification } = useAuth();

  if (!isAuthenticated) {
    return <Login />;
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50">
      <Notification
        message={notification.show ? notification.message : ''}
        type={notification.type}
        onClose={handleCloseNotification}
        duration={4000}
      />
      
      <div className="max-w-6xl mx-auto py-12 px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-16">
          <div className="mb-8">
            <div className="relative inline-block">
              <div className="w-20 h-20 bg-gradient-to-br from-blue-600 to-purple-600 rounded-full flex items-center justify-center mx-auto mb-6 text-white text-2xl font-bold shadow-lg">
                {user?.name?.charAt(0)?.toUpperCase() || 'U'}
              </div>
              <div className="absolute -top-1 -right-1 w-6 h-6 bg-green-500 rounded-full border-4 border-white flex items-center justify-center">
                <div className="w-2 h-2 bg-white rounded-full"></div>
              </div>
            </div>
            <h1 className="text-4xl md:text-5xl font-bold text-gray-900 mb-4">
              Welcome back, <span className="text-blue-600">{user?.name}</span>
            </h1>
            <p className="text-lg md:text-xl text-gray-600 max-w-2xl mx-auto leading-relaxed">
              Continue your journey of sharing insights and building meaningful connections within our community.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-4 justify-center items-center mb-12">
            <Link
              to="/feed"
              className="group bg-blue-600 text-white px-8 py-4 rounded-xl hover:bg-blue-700 transition-all duration-300 font-medium text-lg shadow-lg hover:shadow-xl flex items-center space-x-3"
            >
              <Edit3 className="w-5 h-5" />
              <span>Continue to Feed</span>
            </Link>
            <Link
              to="/explore"
              className="group bg-white text-gray-700 px-8 py-4 rounded-xl hover:bg-gray-50 transition-all duration-300 font-medium text-lg border border-gray-200 hover:border-gray-300 shadow-sm hover:shadow-md flex items-center space-x-3"
            >
              <Compass className="w-5 h-5" />
              <span>Explore Community</span>
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-5xl mx-auto mb-16">
          <div className="bg-white rounded-2xl p-8 shadow-sm border border-gray-100 text-center hover:shadow-lg transition-all duration-300 group hover:border-blue-200">
            <div className="w-14 h-14 bg-blue-50 rounded-2xl flex items-center justify-center mx-auto mb-5 text-blue-600 group-hover:bg-blue-100 transition-colors">
              <MessageSquare className="w-7 h-7" />
            </div>
            <h3 className="font-semibold text-gray-900 mb-3 text-lg">Share Insights</h3>
            <p className="text-gray-600 text-sm leading-relaxed">
              Express your thoughts and share valuable insights with an engaged community of like-minded individuals.
            </p>
          </div>

          <div className="bg-white rounded-2xl p-8 shadow-sm border border-gray-100 text-center hover:shadow-lg transition-all duration-300 group hover:border-green-200">
            <div className="w-14 h-14 bg-green-50 rounded-2xl flex items-center justify-center mx-auto mb-5 text-green-600 group-hover:bg-green-100 transition-colors">
              <Heart className="w-7 h-7" />
            </div>
            <h3 className="font-semibold text-gray-900 mb-3 text-lg">Engage & Connect</h3>
            <p className="text-gray-600 text-sm leading-relaxed">
              Build meaningful relationships through authentic interactions and shared experiences.
            </p>
          </div>

          <div className="bg-white rounded-2xl p-8 shadow-sm border border-gray-100 text-center hover:shadow-lg transition-all duration-300 group hover:border-purple-200">
            <div className="w-14 h-14 bg-purple-50 rounded-2xl flex items-center justify-center mx-auto mb-5 text-purple-600 group-hover:bg-purple-100 transition-colors">
              <Users className="w-7 h-7" />
            </div>
            <h3 className="font-semibold text-gray-900 mb-3 text-lg">Grow Together</h3>
            <p className="text-gray-600 text-sm leading-relaxed">
              Join a supportive network where knowledge sharing and mutual growth are celebrated.
            </p>
          </div>
        </div>

        <div className="max-w-3xl mx-auto">
          <div className="bg-white rounded-2xl p-8 shadow-sm border border-gray-200">
            <div className="flex items-center mb-6">
              <Sparkles className="w-6 h-6 text-blue-600 mr-3" />
              <h3 className="font-semibold text-gray-900 text-xl">Quick Actions</h3>
            </div>
            
            <div className="space-y-4">
              <Link 
                to="/feed?create=true"
                className="flex items-center justify-between p-4 bg-blue-50 rounded-xl hover:bg-blue-100 transition-colors group"
              >
                <div className="flex items-center space-x-4">
                  <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center text-blue-600">
                    <Edit3 className="w-5 h-5" />
                  </div>
                  <div className="text-left">
                    <div className="font-medium text-gray-900">Create New Post</div>
                    <div className="text-sm text-gray-600">Share your latest thoughts with the community</div>
                  </div>
                </div>
                <ArrowRight className="w-5 h-5 text-gray-400 group-hover:text-blue-600 transition-colors" />
              </Link>

              <Link 
                to="/profile"
                className="flex items-center justify-between p-4 bg-gray-50 rounded-xl hover:bg-gray-100 transition-colors group"
              >
                <div className="flex items-center space-x-4">
                  <div className="w-10 h-10 bg-gray-100 rounded-lg flex items-center justify-center text-gray-600">
                    <User className="w-5 h-5" />
                  </div>
                  <div className="text-left">
                    <div className="font-medium text-gray-900">Complete Profile</div>
                    <div className="text-sm text-gray-600">Add more details to your personal profile</div>
                  </div>
                </div>
                <ArrowRight className="w-5 h-5 text-gray-400 group-hover:text-gray-600 transition-colors" />
              </Link>

              <Link 
                to="/explore"
                className="flex items-center justify-between p-4 bg-green-50 rounded-xl hover:bg-green-100 transition-colors group"
              >
                <div className="flex items-center space-x-4">
                  <div className="w-10 h-10 bg-green-100 rounded-lg flex items-center justify-center text-green-600">
                    <Compass className="w-5 h-5" />
                  </div>
                  <div className="text-left">
                    <div className="font-medium text-gray-900">Discover People</div>
                    <div className="text-sm text-gray-600">Find and connect with interesting community members</div>
                  </div>
                </div>
                <ArrowRight className="w-5 h-5 text-gray-400 group-hover:text-green-600 transition-colors" />
              </Link>
            </div>
          </div>
        </div>

        <div className="max-w-3xl mx-auto mt-12 text-center">
          <div className="bg-gradient-to-r from-blue-600 to-purple-600 rounded-2xl p-8 text-white">
            <h3 className="font-semibold text-lg mb-4">Ready to make an impact?</h3>
            <p className="text-blue-100 mb-6">
              Your voice matters. Start sharing, engaging, and building your professional network today.
            </p>
            <Link
              to="/feed"
              className="inline-flex items-center space-x-2 bg-white text-blue-600 px-6 py-3 rounded-lg hover:bg-blue-50 transition-colors font-medium"
            >
              <Edit3 className="w-4 h-4" />
              <span>Start Creating Content</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Home;