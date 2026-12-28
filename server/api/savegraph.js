const { ObjectId } = require('mongodb');
const functions = require('../functions.js');


module.exports = function(app) {

  app.post('/api/viewgraph', async (req, res) => {
    try {
      const graphId = new ObjectId(req.body.graphId);
      await req.app.locals.db.collection('graphs').updateOne({_id:graphId}, {$set:{viewedAt:new Date()}, $inc:{views:1}});
      res.status(200).end();
    } catch (error) {
      console.error(error);
      res.status(500).end();
    }
  })



  app.post('/api/copygraph', async (req, res) => {
    if (!req.session || !req.session.user) {
      return res.status(500).end('Account required to copy graphs.');
    }

    try {
      const collection = req.app.locals.db.collection('graphs');
      const slug = functions.stringToSlug(req.body.graph.title.trim());

      const graph = await collection.findOne({_id:new ObjectId(req.body.graph.id)});
      if (!graph) {
        return res.status(500).end('Graph not found.');
      }

      graph.graph = req.body.graph;
      graph.isPublic = req.body.isPublic;
      graph.anyoneCanOverwrite = req.body.anyoneCanOverwrite;
      graph._id = new ObjectId();
      graph.graph.id = graph._id.toHexString();
      graph.url = '/g/'+graph._id.toHexString()+'/'+slug;
      graph.createdAt = new Date();
      graph.updatedAt = new Date();
      graph.viewedAt = new Date();
      graph.userId = req.session.user._id;
      graph.username = req.session.user.username;
      graph.thumbnail = req.body.thumbnail;
      graph.views = 0;

      await collection.insertOne(graph);

      res.json({
        _id: graph._id.toHexString(),
        title: graph.title,
        slug: slug,
        userId: graph.userId.toHexString()
      });
    } catch (error) {
      console.error(error);
      res.status(500).end('Error copying graph.');
    }
  })


  app.post('/api/savegraph', async (req, res) => {
    if (!req.session || !req.session.user) {
      return res.status(500).end('Account required to save graphs.');
    }

    try {
      const collection = req.app.locals.db.collection('graphs');
      const user = req.session.user;
      const graphId = new ObjectId(req.body.graph.id);
      const title = req.body.graph.title.trim();
      const slug = functions.stringToSlug(title);
      const url = '/g/'+req.body.graph.id+'/'+slug;

      const graph = await collection.findOne({_id:graphId});

      if (graph) {
        const isOwner = graph.userId.toHexString() == user._id.toHexString();

        if (!graph.anyoneCanOverwrite && !isOwner) {
          return res.status(500).end('Not allowed to save graph.');
        }

        // anyone
        let set = {
          updatedAt: new Date(),
          graph: req.body.graph,
          thumbnail: req.body.thumbnail
        };

        // only owner
        if (isOwner) {
          set.isPublic = req.body.isPublic;
          set.anyoneCanOverwrite = req.body.anyoneCanOverwrite;
          set.title = title;
          set.url = url;
          set.slug = slug;
        }

        await collection.updateOne({_id:graphId}, {$set: set});

      } else {
        // create new graph
        await collection.insertOne({
          updatedAt: new Date(),
          graph: req.body.graph,
          title: title,
          url: url,
          slug: slug,
          isPublic: req.body.isPublic,
          anyoneCanOverwrite: req.body.anyoneCanOverwrite,
          createdAt: new Date(),
          viewedAt: new Date(),
          _id: graphId,
          username: user.username,
          userId: user._id,
          thumbnail: req.body.thumbnail,
          views: 0
        });
      }

      res.json({
        _id: req.body.graph.id,
        title: title,
        slug: slug,
        userId: graph ? graph.userId : user._id
      });
    } catch (error) {
      console.error(error);
      res.status(500).end('Error saving graph.');
    }
  })
}
