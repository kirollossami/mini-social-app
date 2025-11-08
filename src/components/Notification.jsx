/* src/components/Notification.jsx */
import React, { useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";

const Notification = ({
  message,
  type = "info",
  onClose,
  onView,        
  postId = null, 
  duration = 3000
}) => {
  useEffect(() => {
    if (!message) return;

    const timer = setTimeout(() => {
      onClose?.();
    }, duration);

    return () => clearTimeout(timer);
  }, [message, duration, onClose]);

  if (!message) return null;

  const colorStyles = {
    success: "bg-green-500 text-white",
    error: "bg-red-500 text-white",
    info: "bg-blue-500 text-white",
    warning: "bg-yellow-500 text-black",
  };

  return (
    <AnimatePresence>
      {message && (
        <motion.div
          initial={{ y: -50, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -50, opacity: 0 }}
          transition={{ duration: 0.3 }}
          className={`fixed top-5 right-5 px-4 py-3 rounded-lg shadow-lg ${colorStyles[type]} z-50 max-w-sm`}
          role="alert"
          aria-live="polite"
        >
          <div className="flex items-start justify-between space-x-3">
            <div className="flex-1">
              <p className="font-semibold pr-2">{message}</p>
            </div>

            <div className="flex flex-col items-end space-y-2">
      
              {postId && typeof onView === "function" && (
                <button
                  onClick={() => {
                    try {
                      onView(postId);
                    } catch (err) {
                      // fail silently but log to console
                      console.error("Error during onView:", err);
                    }
                    onClose?.();
                  }}
                  className="text-sm bg-white text-blue-600 px-3 py-1 rounded hover:bg-gray-100 transition-colors"
                >
                  View
                </button>
              )}
              <button
                onClick={() => onClose?.()}
                className="text-sm opacity-90 hover:opacity-70 focus:outline-none"
                aria-label="Close notification"
              >
                ✕
              </button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default Notification;
