const { ObjectId } = require('mongodb');


module.exports = function(app) {
  app.post('/api/deletegraph', async (req, res) => {
    if (!req.session.user) {
      return res.status(500).end();
    }

    if (req.body.graphId.length != 24) {
      return res.status(500).end();
    }

    try {
      const graphId = new ObjectId(req.body.graphId);
      await req.app.locals.db.collection('graphs').deleteOne({userId:req.session.user._id, _id:graphId});
      res.status(200).end();
    } catch (error) {
      console.error(error);
      res.status(500).end();
    }
  })
}
