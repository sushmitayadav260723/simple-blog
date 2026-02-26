// app.js

require('dotenv').config();
const express = require('express'); // Import express framework
const mongoose = require('mongoose'); // Import mongoose for MongoDB interactions
const bodyParser = require('body-parser'); // Middleware to parse request bodies
const path = require('path');

const app = express(); // Create express app instance
const port = process.env.PORT || 3000; // Define port number for server (env override)

// MongoDB connection will be established below before starting the server.
// Using the connect-and-start pattern to ensure the server only runs when the DB is reachable.

// Middleware to parse URL-encoded bodies (from HTML forms)
app.use(bodyParser.urlencoded({ extended: true }));

// Ensure Express resolves views relative to this file's folder
app.set('views', path.join(__dirname, 'views'));
// Set EJS as the templating engine
app.set('view engine', 'ejs');

// Mongoose Schema and Model for Blog Posts
// Define a schema for blog posts
const postSchema = new mongoose.Schema({
  title: String,
  body: String,
  createdAt: {
    type: Date,
    default: Date.now, // Automatically set current date/time on creation
  },
});

// Create a model named 'Post' based on the schema
const Post = mongoose.model('Post', postSchema);

// Home route
app.get('/', (req, res) => {
  res.render('index');
});

// Route to add sample posts (for demonstration)
app.get('/seed', async (req, res) => {
  try {
    // Clear existing posts (DB-aware)
    if (dbConnected) {
      await Post.deleteMany({});
    } else {
      inMemoryPosts.length = 0;
    }

    // Add sample posts
    const samplePosts = [
      {
        title: "Welcome to My Blog",
        body: "Hello everyone! Welcome to my simple blog. This is a great place to share my thoughts, ideas, and experiences with you all. I'm excited to have you here!"
      },
      {
        title: "Getting Started with Node.js",
        body: "Node.js is a powerful JavaScript runtime built on Chrome's V8 JavaScript engine. It allows you to run JavaScript on the server-side. Today, I explored how to build a simple blog application using Node.js and Express."
      },
      {
        title: "The Power of Express.js",
        body: "Express.js is a minimal and flexible Node.js web application framework that provides a robust set of features for web and mobile applications. It makes building APIs and web applications incredibly simple and elegant."
      },
      {
        title: "MongoDB & Mongoose",
        body: "MongoDB is a NoSQL database that stores data in JSON-like documents. Mongoose is an Object Data Modeling (ODM) library for MongoDB and Node.js. Together, they provide a powerful solution for data persistence in Node.js applications."
      },
      {
        title: "Building Beautiful UIs with HTML & CSS",
        body: "Creating a beautiful user interface is crucial for web applications. With modern CSS techniques and Grid, along with gradient backgrounds and smooth transitions, we can create stunning UIs that users will love."
      }
    ];
    
    // Insert posts using createPost so the helper decides DB vs in-memory
    for (const p of samplePosts) {
      await createPost(p);
    }
    res.send('Sample posts added! <a href="/posts">View all posts</a>');
  } catch (err) {
    res.status(500).send('Error adding sample posts: ' + err.message);
  }
});

// Quick add a single new post
app.get('/add-demo-post', async (req, res) => {
  try {
    const newPost = {
      title: "My New Blog Post - " + new Date().toLocaleString(),
      body: "This is my newly created blog post! I'm exploring the capabilities of my simple blog application. Feel free to create, edit, and delete posts as you wish."
    };
    await createPost(newPost);
    res.redirect('/posts');
  } catch (err) {
    res.status(500).send('Error creating post: ' + err.message);
  }
});
// --- Database connection and in-memory fallback ---
let dbConnected = false;
const inMemoryPosts = [];

// Helpers that abstract DB vs in-memory operations
async function getAllPosts() {
  if (dbConnected) {
    return Post.find().sort({ createdAt: -1 });
  }
  // return a copy so templates can't accidentally modify internal array
  return [...inMemoryPosts].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

async function createPost({ title, body }) {
  if (dbConnected) {
    const p = new Post({ title, body });
    return p.save();
  }
  const post = { _id: Date.now().toString(), title, body, createdAt: new Date() };
  inMemoryPosts.push(post);
  return post;
}

async function deletePostById(id) {
  if (dbConnected) {
    return Post.findByIdAndDelete(id);
  }
  const idx = inMemoryPosts.findIndex((p) => p._id === id);
  if (idx !== -1) inMemoryPosts.splice(idx, 1);
  return;
}

// Attempt to connect to MongoDB but do NOT exit on failure; fall back to in-memory mode
mongoose
  .connect(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/blogDB')
  .then(() => {
    dbConnected = true;
    console.log('Connected to MongoDB');
  })
  .catch((err) => {
    console.warn('Could not connect to MongoDB, running in in-memory fallback mode.');
    console.warn('Mongo error:', err.message);
  })
  .finally(() => {
    // Start server regardless of DB connection so UI is usable
    app.listen(port, () => {
      console.log(`Server started on port ${port} (dbConnected=${dbConnected})`);
    });
  });

// Route to display all posts
app.get('/posts', async (req, res) => {
  try {
    const posts = await getAllPosts(); // Fetch posts via helper
    res.render('posts', { posts }); // Render 'posts.ejs' passing posts data
  } catch (err) {
    res.status(500).send('Error retrieving posts: ' + err.message);
  }
});

// Route to display form to create new post
app.get('/posts/new', (req, res) => {
  res.render('new-post'); // Render form for new post creation
});

// Route to create a new post (handle form submission)
app.post('/posts', async (req, res) => {
  const { title, body } = req.body; // Extract data from submitted form
  try {
    await createPost({ title, body }); // Create via helper
    res.redirect('/posts'); // Redirect to posts list on success
  } catch (err) {
    res.status(500).send('Error creating post: ' + err.message);
  }
});

// Route to delete a post by ID
app.post('/posts/:id/delete', async (req, res) => {
  try {
    await deletePostById(req.params.id); // Delete via helper
    res.redirect('/posts'); // Redirect to posts list after deletion
  } catch (err) {
    res.status(500).send('Error deleting post: ' + err.message);
  }
});
