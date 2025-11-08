import mongoose from 'mongoose';
const { Schema, model } = mongoose;

const connectSchema = new Schema({
  requester: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  recipient: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  status: {
    type: String,
    enum: ['pending', 'accepted', 'rejected', 'blocked'],
    default: 'pending'
  },
  message: {
    type: String,
    maxlength: 500,
    trim: true
  },
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
}, {
  timestamps: true
});

// Indexes for better performance
connectSchema.index({ requester: 1, recipient: 1 });
connectSchema.index({ recipient: 1, status: 1 });
connectSchema.index({ status: 1 });
connectSchema.index({ createdAt: -1 });

// Static methods
connectSchema.statics.getUserConnections = function(userId, status = 'accepted') {
  return this.find({
    $or: [
      { requester: userId, status: status },
      { recipient: userId, status: status }
    ]
  })
  .populate('requester', 'name avatar bio profession')
  .populate('recipient', 'name avatar bio profession')
  .sort({ updatedAt: -1 });
};

connectSchema.statics.getPendingRequests = function(userId) {
  return this.find({
    recipient: userId,
    status: 'pending'
  })
  .populate('requester', 'name avatar bio profession')
  .sort({ createdAt: -1 });
};

connectSchema.statics.getConnectionStatus = async function(userId, targetUserId) {
  return await this.findOne({
    $or: [
      { requester: userId, recipient: targetUserId },
      { requester: targetUserId, recipient: userId }
    ]
  })
  .populate('requester', 'name avatar')
  .populate('recipient', 'name avatar');
};

// Instance methods
connectSchema.methods.accept = function() {
  this.status = 'accepted';
  this.updatedAt = new Date();
  return this.save();
};

connectSchema.methods.reject = function() {
  this.status = 'rejected';
  this.updatedAt = new Date();
  return this.save();
};

connectSchema.methods.block = function() {
  this.status = 'blocked';
  this.updatedAt = new Date();
  return this.save();
};

// Middleware to update updatedAt
connectSchema.pre('save', function(next) {
  this.updatedAt = new Date();
  next();
});

export default model('Connect', connectSchema);