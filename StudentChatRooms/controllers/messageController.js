const Message = require('../models/Message');
const User = require('../models/User');

// Récupérer les messages d’une salle
exports.getRoomMessages = async (req, res) => {
  try {
    const roomId = req.params.roomId;
    const limit = parseInt(req.query.limit) || 50;
    const skip = parseInt(req.query.skip) || 0;

    // Je récupère les messages triés du plus récent au plus ancien
    let messages = await Message.find({ room: roomId })
      .populate('sender', 'username')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);

    // J’inverse pour les afficher du plus ancien au plus récent
    messages = messages.reverse();

    res.status(200).json({ messages: messages });
  } catch (err) {
    console.log('Erreur pour récupérer les messages :', err);
    res.status(500).json({ error: 'Erreur serveur pour récupérer les messages' });
  }
};

// Créer un nouveau message
exports.createMessage = async (req, res) => {
  try {
    const { content, roomId } = req.body;
    const senderId = req.session.userId;

    // Je cherche les utilisateurs mentionnés (ex: @nom)
    const extractedUsernames = content
      .split(' ')
      .filter(word => word.startsWith('@'))
      .map(word => word.substring(1)); // on enlève le @

    const mentionedUsers = await User.find({
      username: { $in: extractedUsernames }
    });

    // Je crée le message
    const message = new Message({
      content: content,
      sender: senderId,
      room: roomId,
      mentions: mentionedUsers.map(u => u._id)
    });

    await message.save();

    // Pour afficher le nom d’utilisateur dans la réponse
    await message.populate('sender', 'username');

    res.status(201).json({
      message: 'Message envoyé',
      newMessage: message,
      mentions: mentionedUsers.map(user => ({
        id: user._id,
        username: user.username
      }))
    });
  } catch (err) {
    console.log('Erreur en envoyant le message :', err);
    res.status(500).json({ error: 'Erreur serveur pour envoyer le message' });
  }
};

// Rechercher des messages dans une salle ou globalement
exports.searchMessages = async (req, res) => {
  try {
    const { query, roomId } = req.query;

    if (!query) {
      return res.status(400).json({ error: 'Texte de recherche requis' });
    }

    let filter = {
      $text: { $search: query }
    };

    if (roomId) {
      filter.room = roomId;
    }

    const messages = await Message.find(filter)
      .populate('sender', 'username')
      .populate('room', 'name')
      .sort({ createdAt: -1 })
      .limit(50);

    res.status(200).json({ messages });
  } catch (err) {
    console.log('Erreur pendant la recherche :', err);
    res.status(500).json({ error: 'Erreur serveur pendant la recherche' });
  }
};

// Supprimer un message
exports.deleteMessage = async (req, res) => {
  try {
    const messageId = req.params.id;
    const userId = req.session.userId;
    const isAdmin = req.session.isAdmin;

    const message = await Message.findById(messageId);

    if (!message) {
      return res.status(404).json({ error: 'Message introuvable' });
    }

    // Seul l’auteur ou un admin peut supprimer
    if (message.sender.toString() !== userId && !isAdmin) {
      return res.status(403).json({ error: 'Non autorisé à supprimer ce message' });
    }

    await Message.findByIdAndDelete(messageId);

    res.status(200).json({ message: 'Message supprimé avec succès' });
  } catch (err) {
    console.log('Erreur lors de la suppression :', err);
    res.status(500).json({ error: 'Erreur serveur pendant la suppression' });
  }
};
