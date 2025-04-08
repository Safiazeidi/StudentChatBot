const Room = require('../models/Room');
const User = require('../models/User');

// Obtenir toutes les salles
exports.getAllRooms = async (req, res) => {
  try {
    const rooms = await Room.find()
      .populate('createdBy', 'username')
      .sort({ createdAt: -1 });

    res.status(200).json({ rooms });
  } catch (err) {
    console.log('Erreur pour récupérer les salles :', err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
};

// Créer une nouvelle salle (réservé aux admins)
exports.createRoom = async (req, res) => {
  try {
    const { name, description } = req.body;

    // Vérifie si une salle avec ce nom existe déjà
    const alreadyExists = await Room.findOne({ name });
    if (alreadyExists) {
      return res.status(400).json({ error: 'La salle existe déjà' });
    }

    const room = new Room({
      name: name,
      description: description,
      createdBy: req.session.userId
    });

    await room.save();

    res.status(201).json({ 
      message: 'Salle créée avec succès',
      room: room
    });
  } catch (err) {
    console.log('Erreur pour créer une salle :', err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
};

// Obtenir une salle par son ID
exports.getRoomById = async (req, res) => {
  try {
    const room = await Room.findById(req.params.id)
      .populate('createdBy', 'username')
      .populate('members', 'username');

    if (!room) {
      return res.status(404).json({ error: 'Salle introuvable' });
    }

    res.status(200).json({ room });
  } catch (err) {
    console.log('Erreur pour trouver une salle :', err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
};

// Rejoindre une salle
exports.joinRoom = async (req, res) => {
  try {
    const roomId = req.params.id;
    const userId = req.session.userId;

    const room = await Room.findById(roomId);
    if (!room) {
      return res.status(404).json({ error: 'Salle introuvable' });
    }

    if (room.members.includes(userId)) {
      return res.status(400).json({ error: 'Vous êtes déjà dans cette salle' });
    }

    room.members.push(userId);
    await room.save();

    await User.findByIdAndUpdate(userId, {
      $addToSet: { joinedRooms: roomId }
    });

    res.status(200).json({ 
      message: 'Salle rejointe avec succès',
      room: room
    });
  } catch (err) {
    console.log('Erreur pour rejoindre la salle :', err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
};

// Quitter une salle
exports.leaveRoom = async (req, res) => {
  try {
    const roomId = req.params.id;
    const userId = req.session.userId;

    // Retirer l’utilisateur de la salle
    await Room.findByIdAndUpdate(roomId, {
      $pull: { members: userId }
    });

    // Retirer la salle des salles rejointes de l’utilisateur
    await User.findByIdAndUpdate(userId, {
      $pull: { joinedRooms: roomId }
    });

    res.status(200).json({ message: 'Vous avez quitté la salle' });
  } catch (err) {
    console.log('Erreur pour quitter la salle :', err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
};

// Supprimer une salle (admin seulement)
exports.deleteRoom = async (req, res) => {
  try {
    const roomId = req.params.id;

    const room = await Room.findByIdAndDelete(roomId);

    if (!room) {
      return res.status(404).json({ error: 'Salle introuvable' });
    }

    // Supprimer la salle chez tous les utilisateurs
    await User.updateMany(
      { joinedRooms: roomId },
      { $pull: { joinedRooms: roomId } }
    );

    res.status(200).json({ message: 'Salle supprimée avec succès' });
  } catch (err) {
    console.log('Erreur pour supprimer la salle :', err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
};

// Afficher la page principale du chat
exports.renderIndex = async (req, res) => {
  try {
    const rooms = await Room.find().sort({ name: 1 });

    const user = await User.findById(req.session.userId).populate('joinedRooms');

    res.render('index', {
      rooms: rooms,
      user: user,
      username: req.session.username,
      isAdmin: req.session.isAdmin || false
    });
  } catch (err) {
    console.log('Erreur pour afficher la page principale :', err);
    res.status(500).render('error', { error: 'Erreur serveur' });
  }
};
