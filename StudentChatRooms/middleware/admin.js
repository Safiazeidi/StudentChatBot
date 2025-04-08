
module.exports = (req, res, next) => {
  if (!req.session.isAdmin) {
   
    if (req.path.startsWith('/api/')) {
      return res.status(403).json({ error: 'Forbidden. Admin privileges required.' });
    }
    
  
    return res.redirect('/');
  }
  
  next();
};
