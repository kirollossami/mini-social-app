/* eslint-disable no-unused-vars */
/* eslint-disable no-undef */
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const userSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Name is required'],
    trim: true,
    maxlength: [50, 'Name cannot be more than 50 characters'],
    minlength: [2, 'Name must be at least 2 characters']
  },
  email: {
    type: String,
    required: [true, 'Email is required'],
    unique: true,
    lowercase: true,
    trim: true,
    match: [/^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/, 'Please enter a valid email'],
    index: true
  },
  password: {
    type: String,
    required: [true, 'Password is required'],
    minlength: [6, 'Password must be at least 6 characters'],
    select: false
  },
  avatar: {
    type: String,
    default: '/default-avatar.png'
  },
  bio: {
    type: String,
    default: '',
    maxlength: [160, 'Bio cannot be more than 160 characters'],
    trim: true
  },

  profession: {
    type: String,
    default: '',
    maxlength: [100, 'Profession cannot be more than 100 characters'],
    trim: true
  },
  company: {
    type: String,
    default: '',
    maxlength: [100, 'Company cannot be more than 100 characters'],
    trim: true
  },
  location: {
    type: String,
    default: '',
    maxlength: [100, 'Location cannot be more than 100 characters'],
    trim: true
  },
  website: {
    type: String,
    default: '',
    trim: true,
    match: [/^https?:\/\/.+\..+/, 'Please enter a valid URL']
  },
  isOnline: {
    type: Boolean,
    default: false
  },
  lastSeen: {
    type: Date,
    default: Date.now
  },
  role: {
    type: String,
    enum: ['user', 'admin', 'moderator'],
    default: 'user'
  },
  isVerified: {
    type: Boolean,
    default: false
  },
  isActive: {
    type: Boolean,
    default: true
  },
  lastActive: {
    type: Date,
    default: Date.now
  },

  followers: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }],
  following: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }],

  connectionRequests: [{
    from: {
      type: mongoose.Schema.Types.ObjectId,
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
      maxlength: [500, 'Message cannot be more than 500 characters'],
      trim: true
    },
    sentAt: {
      type: Date,
      default: Date.now
    },
    respondedAt: {
      type: Date
    }
  }],
  connections: [{
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    connectedAt: {
      type: Date,
      default: Date.now
    },
    connectionType: {
      type: String,
      enum: ['colleague', 'friend', 'professional', 'family'],
      default: 'professional'
    }
  }],

  privacySettings: {
    profile: {
      type: String,
      enum: ['public', 'private', 'connections', 'followers'],
      default: 'public'
    },
    posts: {
      type: String,
      enum: ['public', 'private', 'connections', 'followers'],
      default: 'public'
    },
    messages: {
      type: String,
      enum: ['public', 'connections', 'followers', 'none'],
      default: 'connections'
    },
    connectionRequests: {
      type: String,
      enum: ['everyone', 'connections_of_connections', 'none'],
      default: 'everyone'
    }
  },
  
  notificationSettings: {
    email: {
      connectionRequests: { type: Boolean, default: true },
      connectionAccepted: { type: Boolean, default: true },
      newMessages: { type: Boolean, default: true },
      postReplies: { type: Boolean, default: true },
      mentions: { type: Boolean, default: true },
      postLikes: { type: Boolean, default: true }
    },
    push: {
      connectionRequests: { type: Boolean, default: true },
      connectionAccepted: { type: Boolean, default: true },
      newMessages: { type: Boolean, default: true },
      postReplies: { type: Boolean, default: true },
      mentions: { type: Boolean, default: true },
      postLikes: { type: Boolean, default: true }
    },
    inApp: {
      connectionRequests: { type: Boolean, default: true },
      connectionAccepted: { type: Boolean, default: true },
      newMessages: { type: Boolean, default: true },
      postReplies: { type: Boolean, default: true },
      mentions: { type: Boolean, default: true },
      postLikes: { type: Boolean, default: true }
    }
  },
  
  socialLinks: {
    twitter: { 
      type: String, 
      default: '',
      match: [/^https?:\/\/(www\.)?twitter\.com\/[A-Za-z0-9_]{1,15}$/, 'Please enter a valid Twitter URL']
    },
    facebook: { 
      type: String, 
      default: '',
      match: [/^https?:\/\/(www\.)?facebook\.com\/[A-Za-z0-9.]+$/, 'Please enter a valid Facebook URL']
    },
    instagram: { 
      type: String, 
      default: '',
      match: [/^https?:\/\/(www\.)?instagram\.com\/[A-Za-z0-9._]+$/, 'Please enter a valid Instagram URL']
    },
    linkedin: { 
      type: String, 
      default: '',
      match: [/^https?:\/\/(www\.)?linkedin\.com\/in\/[A-Za-z0-9-]+$/, 'Please enter a valid LinkedIn URL']
    },
    github: { 
      type: String, 
      default: '',
      match: [/^https?:\/\/(www\.)?github\.com\/[A-Za-z0-9-]+$/, 'Please enter a valid GitHub URL']
    }
  },

  stats: {
    postsCount: { type: Number, default: 0 },
    connectionsCount: { type: Number, default: 0 },
    followersCount: { type: Number, default: 0 },
    followingCount: { type: Number, default: 0 },
    profileViews: { type: Number, default: 0 },
    engagementRate: { type: Number, default: 0 }
  },

  skills: [{
    type: String,
    trim: true,
    maxlength: [50, 'Skill cannot be more than 50 characters']
  }],
  interests: [{
    type: String,
    trim: true,
    maxlength: [50, 'Interest cannot be more than 50 characters']
  }],

  education: [{
    institution: {
      type: String,
      required: true,
      maxlength: [100, 'Institution name cannot be more than 100 characters']
    },
    degree: {
      type: String,
      maxlength: [100, 'Degree cannot be more than 100 characters']
    },
    field: {
      type: String,
      maxlength: [100, 'Field cannot be more than 100 characters']
    },
    startDate: Date,
    endDate: Date,
    isCurrent: Boolean,
    description: {
      type: String,
      maxlength: [500, 'Description cannot be more than 500 characters']
    }
  }],
  experience: [{
    company: {
      type: String,
      required: true,
      maxlength: [100, 'Company name cannot be more than 100 characters']
    },
    position: {
      type: String,
      required: true,
      maxlength: [100, 'Position cannot be more than 100 characters']
    },
    location: {
      type: String,
      maxlength: [100, 'Location cannot be more than 100 characters']
    },
    startDate: Date,
    endDate: Date,
    isCurrent: Boolean,
    description: {
      type: String,
      maxlength: [1000, 'Description cannot be more than 1000 characters']
    }
  }]
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// indexs
userSchema.index({ email: 1 });
userSchema.index({ name: 'text', bio: 'text', profession: 'text', company: 'text' });
userSchema.index({ createdAt: -1 });
userSchema.index({ 'privacySettings.profile': 1 });
userSchema.index({ 'privacySettings.posts': 1 });
userSchema.index({ isOnline: 1 });
userSchema.index({ lastSeen: -1 });
userSchema.index({ 'stats.connectionsCount': -1 });
userSchema.index({ location: 1 });
userSchema.index({ profession: 1 });
userSchema.index({ skills: 1 });
userSchema.index({ interests: 1 });

//virtual fields
userSchema.virtual('followersCount').get(function() {
  return this.followers ? this.followers.length : 0;
});

userSchema.virtual('followingCount').get(function() {
  return this.following ? this.following.length : 0;
});

userSchema.virtual('postsCount', {
  ref: 'Post',
  localField: '_id',
  foreignField: 'author',
  count: true
});

userSchema.virtual('connectionsCount').get(function() {
  return this.connections ? this.connections.length : 0;
});

userSchema.virtual('pendingConnectionRequestsCount').get(function() {
  if (!this.connectionRequests) return 0;
  return this.connectionRequests.filter(req => req.status === 'pending').length;
});

userSchema.virtual('mutualConnectionsCount').get(function() {
  return 0;
});

userSchema.virtual('profileCompleteness').get(function() {
  let completeness = 0;
  const fields = [
    this.name,
    this.avatar,
    this.bio,
    this.profession,
    this.company,
    this.location,
    (Array.isArray(this.skills) && this.skills.length > 0)
  ];

  const completedFields = fields.filter(field =>
    field && (typeof field !== 'boolean' ? field.toString().trim().length > 0 : field)
  ).length;

  return Math.round((completedFields / fields.length) * 100);
});


// Pre-Save
userSchema.pre('save', async function(next) {
  if (!this.isModified('password')) return next();
  try {
    this.password = await bcrypt.hash(this.password, 12);
    next();
  } catch (error) {
    next(error);
  }
});

userSchema.pre('save', function(next) {
  this.stats.followersCount = this.followers.length;
  this.stats.followingCount = this.following.length;
  this.stats.connectionsCount = this.connections.length;
  
  if (this.isModified('lastActive') || this.isModified('isOnline')) {
    this.lastActive = new Date();
  }
  next();
});


userSchema.methods.comparePassword = async function(candidatePassword) {
  try {
    return await bcrypt.compare(candidatePassword, this.password);
  } catch (error) {
    throw new Error('Password comparison failed');
  }
};

userSchema.methods.isFollowing = function(userId) {
  return this.following.some(id => id.toString() === userId.toString());
};

userSchema.methods.isConnectedWith = function(userId) {
  return this.connections.some(conn => conn.user.toString() === userId.toString());
};

userSchema.methods.hasPendingRequestFrom = function(userId) {
  return this.connectionRequests.some(
    req => req.from.toString() === userId.toString() && req.status === 'pending'
  );
};

userSchema.methods.hasBlockedUser = function(userId) {
  return this.connectionRequests.some(
    req => req.from.toString() === userId.toString() && req.status === 'blocked'
  );
};

userSchema.methods.canViewProfile = function(viewerId) {
  if (!viewerId) return this.privacySettings.profile === 'public';
  
  if (this.privacySettings.profile === 'public') return true;
  if (this.privacySettings.profile === 'private') return this._id.equals(viewerId);
  if (this.privacySettings.profile === 'connections') return this.isConnectedWith(viewerId);
  if (this.privacySettings.profile === 'followers') return this.isFollowing(viewerId);
  
  return false;
};

userSchema.methods.canSendMessage = function(viewerId) {
  if (!viewerId) return false;
  
  if (this.privacySettings.messages === 'public') return true;
  if (this.privacySettings.messages === 'connections') return this.isConnectedWith(viewerId);
  if (this.privacySettings.messages === 'followers') return this.isFollowing(viewerId);
  if (this.privacySettings.messages === 'none') return false;
  
  return false;
};

userSchema.methods.canSendConnectionRequest = function(viewerId) {
  if (!viewerId || this._id.equals(viewerId)) return false;
  
  if (this.privacySettings.connectionRequests === 'everyone') return true;
  if (this.privacySettings.connectionRequests === 'connections_of_connections') {

    return true;
  }
  if (this.privacySettings.connectionRequests === 'none') return false;
  
  return false;
};

userSchema.methods.updateLastActive = function() {
  this.lastActive = new Date();
  this.isOnline = true;
  return this.save({ validateBeforeSave: false });
};

userSchema.methods.updateLastSeen = function() {
  this.lastSeen = new Date();
  this.isOnline = false;
  return this.save({ validateBeforeSave: false });
};

userSchema.methods.sendConnectionRequest = async function(targetUserId, message = '') {
  if (this._id.equals(targetUserId)) {
    throw new Error('Cannot send connection request to yourself');
  }

  if (this.connections.some(conn => conn.user.equals(targetUserId))) {
    throw new Error('Already connected with this user');
  }

  const targetUser = await mongoose.model('User').findById(targetUserId);
  if (!targetUser) {
    throw new Error('User not found');
  }

  if (!targetUser.canSendConnectionRequest(this._id)) {
    throw new Error('Cannot send connection request to this user based on their privacy settings');
  }

  const existingRequest = targetUser.connectionRequests.find(req => 
    req.from.equals(this._id) && req.status === 'pending'
  );

  if (existingRequest) {
    throw new Error('Connection request already sent');
  }

  targetUser.connectionRequests.push({
    from: this._id,
    status: 'pending',
    message: message.substring(0, 500)
  });

  await targetUser.save();
  return targetUser;
};

userSchema.methods.acceptConnectionRequest = async function(requestId) {
  const request = this.connectionRequests.id(requestId);
  if (!request) {
    throw new Error('Connection request not found');
  }

  if (request.status !== 'pending') {
    throw new Error('Connection request already processed');
  }


  request.status = 'accepted';
  request.respondedAt = new Date();


  this.connections.push({ 
    user: request.from,
    connectedAt: new Date()
  });

  const fromUser = await mongoose.model('User').findById(request.from);
  fromUser.connections.push({ 
    user: this._id,
    connectedAt: new Date()
  });

  await this.save();
  await fromUser.save();

  return { fromUser, currentUser: this };
};

userSchema.methods.rejectConnectionRequest = async function(requestId) {
  const request = this.connectionRequests.id(requestId);
  if (!request) {
    throw new Error('Connection request not found');
  }

  request.status = 'rejected';
  request.respondedAt = new Date();
  
  await this.save();
  return this;
};

userSchema.methods.blockUser = async function(requestId) {
  const request = this.connectionRequests.id(requestId);
  if (!request) {
    throw new Error('Connection request not found');
  }

  request.status = 'blocked';
  request.respondedAt = new Date();
  
  await this.save();
  return this;
};

userSchema.methods.removeConnection = async function(connectionId) {
  const connection = this.connections.id(connectionId);
  if (!connection) {
    throw new Error('Connection not found');
  }

  const otherUserId = connection.user;

  this.connections.pull(connectionId);

  const otherUser = await mongoose.model('User').findById(otherUserId);
  if (otherUser) {
    otherUser.connections = otherUser.connections.filter(
      conn => !conn.user.equals(this._id)
    );
    await otherUser.save();
  }

  await this.save();
  return this;
};

userSchema.methods.cancelConnectionRequest = async function(targetUserId) {
  const targetUser = await mongoose.model('User').findById(targetUserId);
  if (!targetUser) {
    throw new Error('User not found');
  }

  targetUser.connectionRequests = targetUser.connectionRequests.filter(
    req => !req.from.equals(this._id) || req.status !== 'pending'
  );

  await targetUser.save();
  return targetUser;
};

userSchema.methods.getMutualConnections = async function(targetUserId) {
  const targetUser = await mongoose.model('User').findById(targetUserId)
    .populate('connections.user', 'name avatar');
  
  if (!targetUser) return [];

  const currentUserConnections = this.connections.map(conn => conn.user.toString());
  const targetUserConnections = targetUser.connections.map(conn => conn.user.toString());

  const mutualConnectionIds = currentUserConnections.filter(connId => 
    targetUserConnections.includes(connId)
  );

  return mongoose.model('User').find({
    _id: { $in: mutualConnectionIds }
  }).select('name avatar profession');
};

userSchema.statics.findByEmail = function(email) {
  return this.findOne({ email: email.toLowerCase().trim() });
};

userSchema.statics.searchUsers = function(query, filters = {}) {
  const searchQuery = {
    $or: [
      { name: { $regex: query, $options: 'i' } },
      { email: { $regex: query, $options: 'i' } },
      { bio: { $regex: query, $options: 'i' } },
      { profession: { $regex: query, $options: 'i' } },
      { company: { $regex: query, $options: 'i' } },
      { skills: { $in: [new RegExp(query, 'i')] } }
    ],
    isActive: true
  };
//Filter
  if (filters.location) {
    searchQuery.location = { $regex: filters.location, $options: 'i' };
  }
  if (filters.profession) {
    searchQuery.profession = { $regex: filters.profession, $options: 'i' };
  }
  if (filters.skills && filters.skills.length > 0) {
    searchQuery.skills = { $in: filters.skills };
  }

  return this.find(searchQuery)
    .select('-password')
    .limit(filters.limit || 20)
    .sort({ 'stats.connectionsCount': -1, createdAt: -1 });
};

userSchema.statics.getPopularUsers = function(limit = 10) {
  return this.aggregate([
    { $match: { isActive: true } },
    {
      $addFields: {
        engagementScore: {
          $add: [
            { $multiply: [{ $size: '$followers' }, 2] },
            { $multiply: [{ $size: '$connections' }, 3] },
            '$stats.postsCount'
          ]
        }
      }
    },
    { $sort: { engagementScore: -1, createdAt: -1 } },
    { $limit: limit },
    {
      $project: {
        password: 0,
        followers: 0,
        following: 0,
        connections: 0,
        connectionRequests: 0
      }
    }
  ]);
};

userSchema.statics.getConnectionSuggestions = function(userId, limit = 10) {
  return this.aggregate([
    { $match: { 
      _id: { $ne: new mongoose.Types.ObjectId(userId) },
      isActive: true 
    }},
    {
      $lookup: {
        from: 'users',
        localField: 'connections.user',
        foreignField: '_id',
        as: 'connectionDetails'
      }
    },
    {
      $addFields: {
        mutualConnections: {
          $size: {
            $setIntersection: [
              '$connections.user',
              [new mongoose.Types.ObjectId(userId)]
            ]
          }
        },
        isConnected: {
          $in: [new mongoose.Types.ObjectId(userId), '$connections.user']
        },
        hasPendingRequest: {
          $in: [new mongoose.Types.ObjectId(userId), '$connectionRequests.from']
        }
      }
    },
    { $match: { 
      isConnected: false,
      hasPendingRequest: false
    }},
    { $sort: { 
      mutualConnections: -1, 
      'stats.connectionsCount': -1,
      'stats.followersCount': -1 
    }},
    { $limit: limit },
    {
      $project: {
        name: 1,
        avatar: 1,
        bio: 1,
        profession: 1,
        company: 1,
        location: 1,
        mutualConnections: 1,
        stats: 1
      }
    }
  ]);
};

userSchema.statics.getOnlineUsers = function(userId, limit = 50) {
  return this.find({
    _id: { $ne: userId },
    isOnline: true,
    isActive: true
  })
  .select('name avatar profession isOnline lastSeen')
  .limit(limit)
  .sort({ lastSeen: -1 });
};


userSchema.pre('remove', async function(next) {
  try {
    await mongoose.model('Post').deleteMany({ author: this._id });
    await mongoose.model('Comment').deleteMany({ author: this._id });
    
    
    await mongoose.model('User').updateMany(
      { $or: [{ followers: this._id }, { following: this._id }] },
      { 
        $pull: { 
          followers: this._id,
          following: this._id
        }
      }
    );
    
  
    await mongoose.model('User').updateMany(
      { 
        $or: [
          { 'connections.user': this._id },
          { 'connectionRequests.from': this._id }
        ]
      },
      {
        $pull: {
          connections: { user: this._id },
          connectionRequests: { from: this._id }
        }
      }
    );
    
   
    await mongoose.model('Notification').deleteMany({ 
      $or: [{ userId: this._id }, { fromUser: this._id }] 
    });
    
    next();
  } catch (error) {
    next(error);
  }
});

userSchema.post('save', function(doc) {
  
  if (doc.isModified('connections') || doc.isModified('followers') || doc.isModified('following')) {
    doc.stats.connectionsCount = doc.connections.length;
    doc.stats.followersCount = doc.followers.length;
    doc.stats.followingCount = doc.following.length;
  }
});

const User = mongoose.model('User', userSchema);
export default User;