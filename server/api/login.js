const bcrypt = require('bcryptjs');


module.exports = function(app) {
  app.post('/api/login', async (req, res) => {
    if (!req.body.email || !req.body.email.length) {
      return res.status(500).send('Email address required.');
    }

    if (!req.body.password || !req.body.password.length) {
      return res.status(500).send('Password required.');
    }

    const collection = req.app.locals.db.collection('users');

    try {
      const user = await collection.findOne({email:req.body.email.toLowerCase().trim()});
      if (!user) {
        return res.status(500).send('Email not found.');
      }

      if (!await bcrypt.compare(req.body.password, user.password)) {
        return res.status(500).send('Wrong password.');
      }

      req.session.user = user;
      res.status(200).end();
    } catch (error) {
      console.error(error);
      res.status(500).send('Error logging in.');
    }
  })
}
