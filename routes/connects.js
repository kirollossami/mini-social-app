import express from 'express';
import mongoose from 'mongoose';
import Connect from '../models/Connect.js';
import User from '../models/User.js';
import Notification from '../models/Notification.js';
import Conversation from '../models/Conversation.js';
import auth from '../middleware/auth.js';

const router = express.Router();

// Create conversation for friends
const createConversationForFriends = async (user1Id, user2Id) => {
  try {
    console.log(`Creating conversation between ${user1Id} and ${user2Id}`);
    
    const conversation = await Conversation.findOrCreateConversation(user1Id, user2Id);
    
    console.log(`Conversation handled successfully: ${conversation._id}`);
    return conversation;
    
  } catch (error) {
    console.error('Error creating conversation:', error);
    throw error;
  }
};

// Function to create connect's notification
const createConnectNotification = async (req, userId, type, fromUser, connectId, message) => {
  try {
    const notification = new Notification({
      userId,
      type: `connect_${type}`,
      fromUser,
      connectionId: connectId,
      message,
      metadata: {
        hasActions: type === 'request',
        connectId: connectId,
        fromUserId: fromUser
      }
    });

    await notification.save();

    const populatedNotification = await Notification.findById(notification._id)
      .populate('fromUser', 'name avatar')
      .populate('connectionId');

    const io = req.io;
    if (io && populatedNotification) {
      io.to(userId.toString()).emit('new_notification', populatedNotification);
    }

    return populatedNotification;
  } catch (error) {
    console.error('Create connect notification error:', error);
    return null;
  }
};

// send connect request
router.post('/request', auth, async (req, res) => {
  try {
    const { recipientId, message } = req.body;

    if (!recipientId) {
      return res.status(400).json({ success: false, message: 'Recipient ID is required' });
    }

    if (recipientId === req.user._id.toString()) {
      return res.status(400).json({ success: false, message: 'Cannot send connection request to yourself' });
    }

    const recipient = await User.findById(recipientId);
    if (!recipient) return res.status(404).json({ success: false, message: 'Recipient not found' });

    const existingConnect = await Connect.getConnectionStatus(req.user._id, recipientId);
    if (existingConnect && existingConnect.status !== 'rejected') {
      return res.status(400).json({ success: false, message: 'Connection already exists' });
    }

    if (existingConnect?.status === 'rejected') await Connect.findByIdAndDelete(existingConnect._id);

    const connectRequest = new Connect({
      requester: req.user._id,
      recipient: recipientId,
      message: message || ''
    });

    await connectRequest.save();

    await createConnectNotification(req, recipientId, 'request', req.user._id, connectRequest._id, `${req.user.name} sent you a connection request`);

    const populatedConnect = await Connect.findById(connectRequest._id)
      .populate('requester', 'name avatar profession')
      .populate('recipient', 'name avatar profession');

    res.status(201).json({
      success: true,
      message: 'Connection request sent successfully',
      connect: populatedConnect
    });
  } catch (error) {
    console.error('Send connection request error:', error);
    res.status(500).json({ success: false, message: 'Server error while sending connection request' });
  }
});

//Accept case
router.put('/:id/accept', auth, async (req, res) => {
  try {
    const connect = await Connect.findById(req.params.id)
      .populate('requester', 'name avatar _id')
      .populate('recipient', 'name avatar _id');

    if (!connect) return res.status(404).json({ success: false, message: 'Connection not found' });
    if (connect.recipient._id.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'Not authorized' });
    }
    if (connect.status !== 'pending') {
      return res.status(400).json({ success: false, message: 'Connection not pending' });
    }

    console.log(`Accepting connection between: ${connect.requester._id} and ${connect.recipient._id}`);

    await connect.accept();
    await User.findByIdAndUpdate(connect.requester._id, { $inc: { connectionsCount: 1 } });
    await User.findByIdAndUpdate(connect.recipient._id, { $inc: { connectionsCount: 1 } });

    // After accept case, creating conversation
    let conversation;
    try {
      conversation = await createConversationForFriends(connect.requester._id, connect.recipient._id);
      console.log(`Conversation created successfully: ${conversation?._id}`);
    } catch (convError) {
      console.error('Conversation creation failed:', convError);
      conversation = null;
    }

    // Send acception notification
    await createConnectNotification(req, connect.requester._id, 'accepted', req.user._id, connect._id, `${req.user.name} accepted your connection request`);

    res.json({ 
      success: true, 
      message: 'Connection accepted successfully', 
      connect, 
      conversation 
    });
  } catch (error) {
    console.error('Accept connection error:', error);
    res.status(500).json({ success: false, message: 'Server error while accepting connection' });
  }
});

// accept the request from notification (Buttons)
router.put('/notification/:notificationId/accept', auth, async (req, res) => {
  try {
    const { notificationId } = req.params;

    const notification = await Notification.findById(notificationId).populate('connectionId');
    if (!notification) return res.status(404).json({ success: false, message: 'Notification not found' });
    if (notification.userId.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'Not authorized' });
    }
    if (!notification.connectionId) {
      return res.status(400).json({ success: false, message: 'Invalid notification' });
    }

    const connect = await Connect.findById(notification.connectionId._id)
      .populate('requester', 'name avatar _id')
      .populate('recipient', 'name avatar _id');
    if (!connect) return res.status(404).json({ success: false, message: 'Connection not found' });
    if (connect.status !== 'pending') return res.status(400).json({ success: false, message: 'Not pending' });

    console.log(`Accepting connection from notification: ${connect.requester._id} and ${connect.recipient._id}`);

    await connect.accept();
    await User.findByIdAndUpdate(connect.requester._id, { $inc: { connectionsCount: 1 } });
    await User.findByIdAndUpdate(connect.recipient._id, { $inc: { connectionsCount: 1 } });

    // create conversation
    let conversation;
    try {
      conversation = await createConversationForFriends(connect.requester._id, connect.recipient._id);
      console.log(`Conversation created successfully: ${conversation?._id}`);
    } catch (convError) {
      console.error('Conversation creation failed:', convError);
      conversation = null;
    }

    // Notification Update
    notification.isRead = true;
    notification.readAt = new Date();
    await notification.save();

    await createConnectNotification(req, connect.requester._id, 'accepted', req.user._id, connect._id, `${req.user.name} accepted your connection request`);

    res.json({ 
      success: true, 
      message: 'Connection accepted successfully', 
      connect, 
      conversation 
    });
  } catch (error) {
    console.error('Accept connection from notification error:', error);
    res.status(500).json({ 
      success: false, 
      message: 'Server error while accepting connection' 
    });
  }
});

// Reject the request 
router.put('/:id/reject', auth, async (req, res) => {
  try {
    const connect = await Connect.findById(req.params.id);
    if (!connect) return res.status(404).json({ success: false, message: 'Connection not found' });
    if (connect.recipient.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'Not authorized' });
    }
    await connect.reject();
    res.json({ success: true, message: 'Connection rejected successfully' });
  } catch (error) {
    console.error('Reject connection error:', error);
    res.status(500).json({ success: false, message: 'Server error while rejecting connection' });
  }
});

// fetching user's connection
router.get('/', auth, async (req, res) => {
  try {
    const { status = 'accepted' } = req.query;
    const connections = await Connect.getUserConnections(req.user._id, status);
    res.json({ success: true, connections });
  } catch (error) {
    console.error('Get connections error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// fetching the status of connection
router.get('/status/:userId', auth, async (req, res) => {
  try {
    const connection = await Connect.getConnectionStatus(req.user._id, req.params.userId);
    res.json({
      success: true,
      connection: connection || null,
      status: connection ? connection.status : 'not_connected'
    });
  } catch (error) {
    console.error('Get connection status error:', error);
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

export default router;