function requireRole(role) {
  return (req, res, next) => {
    if (!req.session.user) {
      const nextPath = role === 'candidate' && /^\/jobs\/\d+\/apply$/.test(req.path)
        ? `?next=${encodeURIComponent(req.path)}` : '';
      return res.redirect(`/auth/login${nextPath}`);
    }
    if (req.session.user.role !== role) {
      return res.status(403).render('error', {
        title: 'This page is for another account type',
        message: `Sign in with a ${role} account to open this page.`
      });
    }
    next();
  };
}

module.exports = requireRole;
