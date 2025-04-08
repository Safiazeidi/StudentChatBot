const User = require('../models/User');
const Room = require('../models/Room');
const Message = require('../models/Message');

// Fonction pour récupérer tous les utilisateurs
exports.getAllUsers = async (req, res) => {
  try {
    // Je récupère tous les utilisateurs sauf leurs mots de passe
    const users = await User.find().select('-password').sort({ username: 1 });
    res.status(200).json({ users: users });
  } catch (err) {
    // En cas d’erreur, j’affiche un message dans la console
    console.log('Erreur lors de la récupération des utilisateurs :', err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
};

// Fonction pour modifier un utilisateur (par exemple son rôle admin)
exports.updateUser = async (req, res) => {
  try {
    const userId = req.params.id;
    const newAdminValue = req.body.isAdmin;

    // Je vérifie que l’utilisateur ne supprime pas son propre statut admin
    if (userId === req.session.userId && newAdminValue === false) {
      return res.status(400).json({ error: 'Impossible de retirer votre propre rôle admin' });
    }

    // Je mets à jour l’utilisateur
    const updatedUser = await User.findByIdAndUpdate(
      userId,
      { isAdmin: newAdminValue },
      { new: true }
    ).select('-password'); // je ne veux pas afficher le mot de passe

    if (!updatedUser) {
      return res.status(404).json({ error: 'Utilisateur non trouvé' });
    }

    res.status(200).json({ message: 'Utilisateur modifié', user: updatedUser });
  } catch (err) {
    console.log('Erreur lors de la mise à jour de l’utilisateur :', err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
};

// Fonction pour supprimer un utilisateur
exports.deleteUser = async (req, res) => {
  try {
    const userId = req.params.id;

    // Je vérifie qu’un utilisateur ne peut pas se supprimer lui-même
    if (userId === req.session.userId) {
      return res.status(400).json({ error: 'Vous ne pouvez pas supprimer votre propre compte' });
    }

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ error: 'Utilisateur non trouvé' });
    }

    // Je supprime ses messages
    await Message.deleteMany({ sender: userId });

    // Je le retire des salles
    await Room.updateMany({ members: userId }, { $pull: { members: userId } });

    // Je supprime l’utilisateur de la base de données
    await User.findByIdAndDelete(userId);

    res.status(200).json({ message: 'Utilisateur supprimé avec succès' });
  } catch (err) {
    console.log('Erreur lors de la suppression :', err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
};

// Fonction pour afficher les statistiques du système
exports.getSystemStats = async (req, res) => {
  try {
    // Je compte les utilisateurs, les messages et les salles
    const totalUsers = await User.countDocuments();
    const totalRooms = await Room.countDocuments();
    const totalMessages = await Message.countDocuments();
    const adminUsers = await User.countDocuments({ isAdmin: true });

    // Je prends les 5 derniers utilisateurs
    const latestUsers = await User.find()
      .select('username createdAt')
      .sort({ createdAt: -1 })
      .limit(5);

    // J’essaie de voir les salles les plus actives
    const roomMessageCounts = await Message.aggregate([
      { $group: { _id: '$room', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 5 }
    ]);

    // Je récupère les infos des salles
    const roomIds = roomMessageCounts.map(r => r._id);
    const activeRooms = await Room.find({ _id: { $in: roomIds } }).select('name');

    // Je construis le tableau des salles les plus actives
    const mostActiveRooms = roomMessageCounts.map(rm => {
      const foundRoom = activeRooms.find(r => r._id.toString() === rm._id.toString());
      return {
        roomId: rm._id,
        name: foundRoom ? foundRoom.name : 'Salle inconnue',
        messageCount: rm.count
      };
    });

    res.status(200).json({
      stats: {
        totalUsers,
        totalRooms,
        totalMessages,
        adminUsers
      },
      latestUsers,
      mostActiveRooms
    });
  } catch (err) {
    console.log('Erreur lors de la récupération des stats :', err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
};

// Fonction pour afficher la page admin
exports.renderAdminPanel = async (req, res) => {
  try {
    res.render('admin', {
      username: req.session.username,
      isAdmin: req.session.isAdmin
    });
  } catch (err) {
    console.log('Erreur d’affichage du panneau admin :', err);
    res.status(500).render('error', { error: 'Erreur serveur' });
  }
};
