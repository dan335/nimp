const { ObjectId } = require('mongodb');

const options = {sort:{updatedAt:-1}, projection:{userId:1, username:1, views:1, thumbnail:1, title:1, url:1}};


module.exports = function(app) {
  app.get('/api/graphs', async (req, res) => {
    try {
      res.json(await req.app.locals.db.collection('graphs').find({isPublic:true}, options).toArray());
    } catch (error) {
      console.error(error);
      res.status(500).end();
    }
  })


  app.post('/api/usergraphs', async (req, res) => {
    if (req.body.userId.length != 24) {
      return res.status(500).end();
    }

    try {
      let find = {userId:new ObjectId(req.body.userId)};

      if (!req.body.isUser) {
        find.isPublic = true;
      }

      res.json(await req.app.locals.db.collection('graphs').find(find, options).toArray());
    } catch (error) {
      console.error(error);
      res.status(500).end();
    }
  })
}
