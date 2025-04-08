const socketIO = require('socket.io');
const User = require('../models/User');
const Room = require('../models/Room');
const Message = require('../models/Message');


const configureSocketIO = (server, sessionMiddleware) => {
  const io = socketIO(server);
  
 
  io.use((socket, next) => {
    sessionMiddleware(socket.request, {}, next);
  });
  
 
  io.on('connection', (socket) => {
    console.log('New client connected:', socket.id);
    
    const session = socket.request.session;
    let currentUser = null;
    
    socket.on('userConnected', (userData) => {
      currentUser = userData;
      
     
      if (userData.joinedRooms && userData.joinedRooms.length > 0) {
        userData.joinedRooms.forEach(roomId => {
          socket.join(roomId);
        });
      }
    });
    
    
    socket.on('joinRoom', async ({ roomId, roomName }) => {
      if (!roomId) return;

      const joinedRooms = currentUser?.joinedRooms || [];
      
      const socketRooms = Array.from(socket.rooms);
      
      
      socketRooms.forEach(room => {
        if (room !== socket.id && !joinedRooms.includes(room)) {
          socket.leave(room);
        }
      });
      
      socket.join(roomId);
      
     
      if (session.userId && joinedRooms.includes(roomId)) {
        socket.to(roomId).emit('userJoined', {
          username: session.username,
          userId: session.userId,
          roomId
        });
      }
    });
    
    socket.on('chatMessage', async (messageData) => {
      try {
        if (!session.userId || !messageData.roomId || !messageData.content.trim()) {
          return;
        }
        
        const mentionRegex = /@(\w+)/g;
        const mentionedUsernames = messageData.content.match(mentionRegex) || [];
        const extractedUsernames = mentionedUsernames.map(m => m.substring(1));
        
        const mentionedUsers = await User.find({
          username: { $in: extractedUsernames }
        });
        
        
        const message = new Message({
          content: messageData.content,
          sender: session.userId,
          room: messageData.roomId,
          mentions: mentionedUsers.map(user => user._id)
        });
        
        await message.save();
        
        await message.populate('sender', 'username');
        
        const room = await Room.findById(messageData.roomId).select('name');
        
        io.to(messageData.roomId).emit('message', {
          _id: message._id,
          content: message.content,
          sender: {
            _id: message.sender._id,
            username: message.sender.username
          },
          room: message.room,
          roomName: room ? room.name : 'Unknown Room',
          mentions: mentionedUsers.map(user => user._id),
          createdAt: message.createdAt
        });
        
      } catch (error) {
        console.error('Error processing message:', error);
        socket.emit('error', { message: 'Failed to send message' });
      }
    });
    
   
    socket.on('userJoinRoom', async ({ userId, roomId }) => {
      try {
      
        const user = await User.findById(userId);
        if (!user) return;
        
        socket.to(roomId).emit('userJoined', {
          username: user.username,
          userId: user._id,
          roomId
        });
        
      } catch (error) {
        console.error('Error on user join room:', error);
      }
    });
    
    socket.on('userLeaveRoom', async ({ userId, roomId }) => {
      try {
       
        const user = await User.findById(userId);
        if (!user) return;
        
        
        socket.to(roomId).emit('userLeft', {
          username: user.username,
          userId: user._id,
          roomId
        });
        
      } catch (error) {
        console.error('Error on user leave room:', error);
      }
    });
   
    socket.on('disconnect', () => {
      console.log('Client disconnected:', socket.id);
    });
  });
  
  return io;
};

module.exports = configureSocketIO;
