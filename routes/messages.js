import express from 'express';
import Conversation from '../models/Conversation.js';
import Message from '../models/Message.js';
import auth from '../middleware/auth.js';
import { uploadAndProcess } from '../middleware/upload.js';

const router = express.Router();

// Get user conversations
router.get('/conversations', auth, async (req, res) => {
  try {
    const conversations = await Conversation.getUserConversations(req.user._id);
    
    // Get unread counts for each conversation
    const conversationsWithUnread = await Promise.all(
      conversations.map(async (conversation) => {
        const unreadCount = await Message.countDocuments({
          conversationId: conversation._id,
          sender: { $ne: req.user._id },
          'readBy.user': { $ne: req.user._id }
        });

        const otherParticipant = conversation.participants.find(
          p => p._id.toString() !== req.user._id.toString()
        );

        return {
          ...conversation.toObject(),
          otherUser: otherParticipant,
          unreadCount
        };
      })
    );

    res.json({
      success: true,
      conversations: conversationsWithUnread
    });
  } catch (error) {
    console.error('Get conversations error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while fetching conversations'
    });
  }
});

// Get or create conversation
router.post('/conversations', auth, async (req, res) => {
  try {
    const { participantId } = req.body;

    if (!participantId) {
      return res.status(400).json({
        success: false,
        message: 'Participant ID is required'
      });
    }

    if (participantId === req.user._id.toString()) {
      return res.status(400).json({
        success: false,
        message: 'Cannot create conversation with yourself'
      });
    }

    const participants = [req.user._id, participantId].sort();
    
    let conversation = await Conversation.findByParticipants(participants);

    if (!conversation) {
      conversation = new Conversation({
        participants: participants,
        isGroup: false
      });
      await conversation.save();
    }

    await conversation.populate('participants', 'name avatar isOnline lastSeen');

    const otherParticipant = conversation.participants.find(
      p => p._id.toString() !== req.user._id.toString()
    );

    res.json({
      success: true,
      conversation: {
        ...conversation.toObject(),
        otherUser: otherParticipant
      }
    });
  } catch (error) {
    console.error('Create conversation error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while creating conversation'
    });
  }
});

// Get messages in conversation
router.get('/conversations/:conversationId/messages', auth, async (req, res) => {
  try {
    const { conversationId } = req.params;
    const { page = 1, limit = 50 } = req.query;

    const conversation = await Conversation.findById(conversationId);
    
    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: 'Conversation not found'
      });
    }

    if (!conversation.participants.includes(req.user._id)) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to view this conversation'
      });
    }

    const skip = (page - 1) * limit;
    
    const messages = await Message.find({
      conversationId: conversationId,
      'deletedFor.user': { $ne: req.user._id }
    })
      .populate('sender', 'name avatar')
      .populate('replyTo', 'content sender')
      .populate({
        path: 'replyTo',
        populate: {
          path: 'sender',
          select: 'name avatar'
        }
      })
      .populate('reactions.user', 'name avatar')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit))
      .lean();

    const sortedMessages = messages.reverse();
    const total = await Message.countDocuments({
      conversationId: conversationId,
      'deletedFor.user': { $ne: req.user._id }
    });

    res.json({
      success: true,
      messages: sortedMessages,
      pagination: {
        page: parseInt(page),
        pages: Math.ceil(total / limit),
        total,
        hasMore: page < Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('Get messages error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while fetching messages'
    });
  }
});

// Send message
router.post('/conversations/:conversationId/messages', auth, uploadAndProcess('file'), async (req, res) => {
  try {
    const { conversationId } = req.params;
    const { content, replyTo } = req.body;

    const conversation = await Conversation.findById(conversationId);
    
    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: 'Conversation not found'
      });
    }

    if (!conversation.participants.includes(req.user._id)) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to send message in this conversation'
      });
    }

    if (!content?.trim() && !req.fileInfo) {
      return res.status(400).json({
        success: false,
        message: 'Message content or file is required'
      });
    }

    let messageType = 'text';
    let fileUrl = '';
    let fileName = '';
    let fileSize = 0;

    if (req.fileInfo) {
      messageType = req.fileInfo.mimetype.startsWith('image/') ? 'image' : 'file';
      fileUrl = req.fileInfo.urls.original;
      fileName = req.fileInfo.originalname;
      fileSize = req.fileInfo.size;
    }

    const message = new Message({
      conversationId: conversationId,
      sender: req.user._id,
      content: content?.trim() || '',
      messageType,
      fileUrl,
      fileName,
      fileSize,
      replyTo: replyTo || null
    });

    await message.save();

    conversation.lastMessage = message._id;
    conversation.lastMessageAt = new Date();
    await conversation.save();

    const populatedMessage = await Message.findById(message._id)
      .populate('sender', 'name avatar')
      .populate('replyTo', 'content sender')
      .populate({
        path: 'replyTo',
        populate: {
          path: 'sender',
          select: 'name avatar'
        }
      })
      .populate('reactions.user', 'name avatar');

    const io = req.io;
    if (io) {
      conversation.participants.forEach(participantId => {
        io.to(participantId.toString()).emit('new_message', {
          conversation: conversationId,
          message: populatedMessage
        });
      });
    }

    res.status(201).json({
      success: true,
      message: 'Message sent successfully',
      data: populatedMessage
    });
  } catch (error) {
    console.error('Send message error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while sending message'
    });
  }
});

// Edit message
router.put('/messages/:messageId', auth, async (req, res) => {
  try {
    const { messageId } = req.params;
    const { content } = req.body;

    if (!content?.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Message content is required'
      });
    }

    const message = await Message.findById(messageId)
      .populate('sender', 'name avatar')
      .populate('conversationId');

    if (!message) {
      return res.status(404).json({
        success: false,
        message: 'Message not found'
      });
    }

    if (message.sender._id.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to edit this message'
      });
    }

    await message.editMessage(content);

    const updatedMessage = await Message.findById(messageId)
      .populate('sender', 'name avatar')
      .populate('replyTo', 'content sender')
      .populate('reactions.user', 'name avatar');

    const io = req.io;
    if (io) {
      message.conversationId.participants.forEach(participantId => {
        io.to(participantId.toString()).emit('message_updated', {
          messageId: messageId,
          message: updatedMessage
        });
      });
    }

    res.json({
      success: true,
      message: 'Message updated successfully',
      data: updatedMessage
    });
  } catch (error) {
    console.error('Edit message error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while editing message'
    });
  }
});

// Delete message
router.delete('/messages/:messageId', auth, async (req, res) => {
  try {
    const { messageId } = req.params;
    const { deleteForEveryone } = req.body;

    const message = await Message.findById(messageId)
      .populate('sender', 'name avatar')
      .populate('conversationId');

    if (!message) {
      return res.status(404).json({
        success: false,
        message: 'Message not found'
      });
    }

    if (deleteForEveryone && message.sender._id.toString() === req.user._id.toString()) {
      // Delete for everyone (only sender can do this)
      message.isDeleted = true;
      await message.save();
    } else {
      // Delete for me only
      await message.deleteForUser(req.user._id);
    }

    const io = req.io;
    if (io) {
      if (deleteForEveryone) {
        // Notify all participants about deletion
        message.conversationId.participants.forEach(participantId => {
          io.to(participantId.toString()).emit('message_deleted', {
            messageId: messageId,
            conversationId: message.conversationId._id,
            deletedForEveryone: true
          });
        });
      } else {
        // Notify only the user who deleted
        io.to(req.user._id.toString()).emit('message_deleted', {
          messageId: messageId,
          conversationId: message.conversationId._id,
          deletedForEveryone: false
        });
      }
    }

    res.json({
      success: true,
      message: 'Message deleted successfully'
    });
  } catch (error) {
    console.error('Delete message error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while deleting message'
    });
  }
});

// React to message
router.post('/messages/:messageId/reactions', auth, async (req, res) => {
  try {
    const { messageId } = req.params;
    const { emoji } = req.body;

    if (!emoji) {
      return res.status(400).json({
        success: false,
        message: 'Emoji is required'
      });
    }

    const message = await Message.findById(messageId)
      .populate('sender', 'name avatar')
      .populate('conversationId')
      .populate('reactions.user', 'name avatar');

    if (!message) {
      return res.status(404).json({
        success: false,
        message: 'Message not found'
      });
    }

    await message.addReaction(req.user._id, emoji);

    const updatedMessage = await Message.findById(messageId)
      .populate('sender', 'name avatar')
      .populate('reactions.user', 'name avatar');

    const io = req.io;
    if (io) {
      message.conversationId.participants.forEach(participantId => {
        io.to(participantId.toString()).emit('message_reacted', {
          messageId: messageId,
          message: updatedMessage
        });
      });
    }

    res.json({
      success: true,
      message: 'Reaction added successfully',
      data: updatedMessage
    });
  } catch (error) {
    console.error('React to message error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while reacting to message'
    });
  }
});

// Remove reaction
router.delete('/messages/:messageId/reactions', auth, async (req, res) => {
  try {
    const { messageId } = req.params;

    const message = await Message.findById(messageId)
      .populate('sender', 'name avatar')
      .populate('conversationId')
      .populate('reactions.user', 'name avatar');

    if (!message) {
      return res.status(404).json({
        success: false,
        message: 'Message not found'
      });
    }

    await message.removeReaction(req.user._id);

    const updatedMessage = await Message.findById(messageId)
      .populate('sender', 'name avatar')
      .populate('reactions.user', 'name avatar');

    const io = req.io;
    if (io) {
      message.conversationId.participants.forEach(participantId => {
        io.to(participantId.toString()).emit('message_reacted', {
          messageId: messageId,
          message: updatedMessage
        });
      });
    }

    res.json({
      success: true,
      message: 'Reaction removed successfully',
      data: updatedMessage
    });
  } catch (error) {
    console.error('Remove reaction error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while removing reaction'
    });
  }
});

// Mark messages as read
router.put('/conversations/:conversationId/read', auth, async (req, res) => {
  try {
    const { conversationId } = req.params;

    const unreadMessages = await Message.find({
      conversationId: conversationId,
      sender: { $ne: req.user._id },
      'readBy.user': { $ne: req.user._id }
    });

    await Promise.all(
      unreadMessages.map(message => message.markAsRead(req.user._id))
    );

    const io = req.io;
    if (io) {
      io.to(conversationId).emit('messages_read', {
        conversationId,
        userId: req.user._id
      });
    }

    res.json({
      success: true,
      message: 'Messages marked as read'
    });
  } catch (error) {
    console.error('Mark messages as read error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while marking messages as read'
    });
  }
});

// Typing indicators
router.post('/conversations/:conversationId/typing', auth, async (req, res) => {
  try {
    const { conversationId } = req.params;
    const { isTyping } = req.body;

    const conversation = await Conversation.findById(conversationId);
    
    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: 'Conversation not found'
      });
    }

    await conversation.updateTypingStatus(req.user._id, isTyping);

    const io = req.io;
    if (io) {
      conversation.participants.forEach(participantId => {
        if (participantId.toString() !== req.user._id.toString()) {
          io.to(participantId.toString()).emit('user_typing', {
            conversationId,
            userId: req.user._id,
            isTyping,
            userName: req.user.name
          });
        }
      });
    }

    res.json({
      success: true,
      message: isTyping ? 'Typing started' : 'Typing stopped'
    });
  } catch (error) {
    console.error('Typing indicator error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while updating typing status'
    });
  }
});

export default router;