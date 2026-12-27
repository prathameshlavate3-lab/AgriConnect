const jwt = require('jsonwebtoken');

function farmerOnly(req, res, next) {
  // The header looks like: "Bearer <token>"
  const token = req.headers.authorization?.split(' ')[1];

  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return res.status(401).json({ message: 'Please login again' });
  }

  if (req.user.role !== 'farmer') {
    return res.status(403).json({ message: 'Only farmers can do this' });
  }
  next(); // allowed, continue to the route
}

module.exports = farmerOnly;