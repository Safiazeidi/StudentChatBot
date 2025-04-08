const User = require('../models/User');

// Fonction pour enregistrer un nouvel utilisateur
exports.register = async (req, res) => {
  try {
    // Je récupère les infos envoyées depuis le formulaire
    const { username, email, password } = req.body;

    // Je regarde si un utilisateur avec ce nom ou email existe déjà
    const userAlreadyExists = await User.findOne({
      $or: [{ email: email }, { username: username }]
    });

    if (userAlreadyExists) {
      if (userAlreadyExists.email === email) {
        return res.status(400).json({ error: 'Cet email est déjà utilisé.' });
      } else {
        return res.status(400).json({ error: 'Ce nom d’utilisateur est déjà pris.' });
      }
    }

    // Je crée le nouvel utilisateur avec les infos reçues
    const newUser = new User({
      username: username,
      email: email,
      password: password
    });

    // Si c’est le premier utilisateur, il devient admin
    const howManyUsers = await User.countDocuments();
    if (howManyUsers === 0) {
      newUser.isAdmin = true;
    }

    // Je sauvegarde l’utilisateur dans la base de données
    await newUser.save();

    // J’enregistre les infos dans la session
    req.session.userId = newUser._id;
    req.session.username = newUser.username;
    req.session.isAdmin = newUser.isAdmin;

    // Je réponds avec les infos de l’utilisateur (sans mot de passe)
    res.status(201).json({
      message: 'Inscription réussie !',
      user: {
        id: newUser._id,
        username: newUser.username,
        email: newUser.email,
        isAdmin: newUser.isAdmin
      }
    });
  } catch (err) {
    console.log('Erreur lors de l’inscription :', err);
    res.status(500).json({ error: 'Erreur serveur pendant l’inscription' });
  }
};

// Fonction de connexion
exports.login = async (req, res) => {
  try {
    const { username, password } = req.body;

    // Je cherche l’utilisateur avec le nom d’utilisateur donné
    const user = await User.findOne({ username: username });
    if (!user) {
      return res.status(401).json({ error: 'Nom d’utilisateur ou mot de passe incorrect' });
    }

    // Je vérifie si le mot de passe est bon
    const passwordIsCorrect = await user.comparePassword(password);
    if (!passwordIsCorrect) {
      return res.status(401).json({ error: 'Nom d’utilisateur ou mot de passe incorrect' });
    }

    // Si tout est bon, je crée la session
    req.session.userId = user._id;
    req.session.username = user.username;
    req.session.isAdmin = user.isAdmin;

    res.status(200).json({
      message: 'Connexion réussie',
      user: {
        id: user._id,
        username: user.username,
        email: user.email,
        isAdmin: user.isAdmin
      }
    });
  } catch (err) {
    console.log('Erreur lors de la connexion :', err);
    res.status(500).json({ error: 'Erreur serveur pendant la connexion' });
  }
};

// Fonction de déconnexion
exports.logout = (req, res) => {
  req.session.destroy((err) => {
    if (err) {
      return res.status(500).json({ error: 'Erreur pendant la déconnexion' });
    }
    res.clearCookie('connect.sid'); // je supprime le cookie de session
    res.status(200).json({ message: 'Déconnexion réussie' });
  });
};

// Fonction pour récupérer les infos de l’utilisateur connecté
exports.getCurrentUser = async (req, res) => {
  try {
    // Si l’utilisateur n’est pas connecté
    if (!req.session.userId) {
      return res.status(401).json({ error: 'Utilisateur non connecté' });
    }

    // Je cherche l’utilisateur dans la base
    const user = await User.findById(req.session.userId)
      .select('-password') // je ne veux pas renvoyer le mot de passe
      .populate('joinedRooms', 'name'); // je montre les salles qu’il a rejointes

    if (!user) {
      return res.status(404).json({ error: 'Utilisateur introuvable' });
    }

    res.status(200).json({ user: user });
  } catch (err) {
    console.log('Erreur lors de la récupération de l’utilisateur :', err);
    res.status(500).json({ error: 'Erreur serveur' });
  }
};

// Affiche la page de connexion
exports.renderLogin = (req, res) => {
  if (req.session.userId) {
    return res.redirect('/');
  }
  res.render('login'); // j’affiche le formulaire de login
};

// Affiche la page d’inscription
exports.renderRegister = (req, res) => {
  if (req.session.userId) {
    return res.redirect('/');
  }
  res.render('register'); // j’affiche le formulaire d’inscription
};
