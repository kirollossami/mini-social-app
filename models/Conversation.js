import mongoose from 'mongoose';
const { Schema, model } = mongoose;

const conversationSchema = new Schema({
  participants: [{
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: true
  }],
  lastMessage: {
    type: Schema.Types.ObjectId,
    ref: 'Message'
  },
  lastMessageAt: {
    type: Date,
    default: Date.now
  },
  isGroup: {
    type: Boolean,
    default: false
  },
  groupName: String,
  groupPhoto: String,
  groupAdmin: {
    type: Schema.Types.ObjectId,
    ref: 'User'
  },
  mutedBy: [{
    user: { type: Schema.Types.ObjectId, ref: 'User' },
    mutedUntil: Date
  }],
  deletedBy: [{
    user: { type: Schema.Types.ObjectId, ref: 'User' },
    deletedAt: { type: Date, default: Date.now }
  }],
  typingUsers: [{
    user: { type: Schema.Types.ObjectId, ref: 'User' },
    isTyping: { type: Boolean, default: false }
  }]
}, {
  timestamps: true
});

// Indexes
conversationSchema.index({ participants: 1 });
conversationSchema.index({ lastMessageAt: -1 });
conversationSchema.index({ isGroup: 1 });
conversationSchema.statics.findByParticipants = function(user1Id, user2Id) {

  const participant1 = new mongoose.Types.ObjectId(user1Id);
  const participant2 = new mongoose.Types.ObjectId(user2Id);
  const participants = [participant1, participant2].sort();
  

  return this.findOne({
    participants: { 
      $all: participants,
      $size: 2 
    },
    isGroup: false
  }).populate('participants', 'name avatar isOnline lastSeen');
};

conversationSchema.statics.findOrCreateConversation = async function(user1Id, user2Id) {
  console.log(`Searching for conversation between ${user1Id} and ${user2Id}`);
  
  // Search for exits chat
  let conversation = await this.findByParticipants(user1Id, user2Id);
  
  if (!conversation) {
    console.log(`No existing conversation found, creating new one...`);
    
    // participants order
    const participant1 = new mongoose.Types.ObjectId(user1Id);
    const participant2 = new mongoose.Types.ObjectId(user2Id);
    const participants = [participant1, participant2].sort();
    
    try {
      conversation = await this.create({ 
        participants: participants, 
        isGroup: false,
        lastMessageAt: new Date()
      });
      
      await conversation.populate('participants', 'name avatar isOnline lastSeen');
      console.log(`Successfully created new conversation: ${conversation._id}`);
      
    } catch (error) {

      if (error.code === 11000) {
        console.log(`Duplicate detected, searching again...`);
        conversation = await this.findByParticipants(user1Id, user2Id);
        if (conversation) {
          console.log(`Found existing conversation after duplicate: ${conversation._id}`);
        } else {
          throw new Error('Failed to create conversation and could not find existing one');
        }
      } else {
        console.error(`Error creating conversation:`, error);
        throw error;
      }
    }
  } else {
    console.log(`Found existing conversation: ${conversation._id}`);
  }
  
  return conversation;
};

conversationSchema.statics.getUserConversations = function(userId) {
  return this.find({
    participants: userId,
    'deletedBy.user': { $ne: userId }
  })
  .populate('participants', 'name avatar isOnline lastSeen')
  .populate({
    path: 'lastMessage',
    populate: { path: 'sender', select: 'name avatar' }
  })
  .sort({ lastMessageAt: -1 });
};

conversationSchema.methods.markAsDeleted = function(userId) {
  if (!this.deletedBy.some(d => d.user.equals(userId))) {
    this.deletedBy.push({ user: userId });
  }
  return this.save();
};

conversationSchema.methods.isMuted = function(userId) {
  const mute = this.mutedBy.find(m => m.user.equals(userId));
  return mute && mute.mutedUntil > new Date();
};

conversationSchema.methods.updateTypingStatus = function(userId, isTyping) {
  const existingIndex = this.typingUsers.findIndex(t => t.user.equals(userId));
  
  if (existingIndex > -1) {
    if (isTyping) {
      this.typingUsers[existingIndex].isTyping = true;
    } else {
      this.typingUsers.splice(existingIndex, 1);
    }
  } else if (isTyping) {
    this.typingUsers.push({ user: userId, isTyping: true });
  }
  
  return this.save();
};

export default model('Conversation', conversationSchema);