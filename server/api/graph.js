const { ObjectId } = require('mongodb');


module.exports = function(app) {
  app.post('/api/graph', async (req, res) => {
    if (req.body.graphId.length != 24) {
      return res.status(500).end('Invalid graph id.');
    }

    try {
      const graphId = new ObjectId(req.body.graphId);
      const graph = await req.app.locals.db.collection('graphs').findOne({_id:graphId}, {projection:{thumbnail:0}});

      if (!graph) {
        return res.status(404).end('No graph found.');
      }

      if (!graph.isPublic && graph.userId != req.body.userId) {
        return res.status(401).end('Not authorized.');
      }

      res.json(graph);
    } catch (error) {
      console.error(error);
      res.status(500).end('Error finding graph.');
    }
  })
}
