// Blog/Notes routes
const express = require('express');
const router = express.Router();
const BlogManager = require('../modules/BlogManager');

const blogManager = new BlogManager();

// Web routes for blog management
router.get('/', async (req, res, next) => {
  try {
    const { page = 1, search } = req.query;
    const blogs = await blogManager.getAllBlogs({ page: parseInt(page), search });
    
    res.render('blog/index', {
      title: 'Personal Blog & Notes',
      blogs: blogs.data,
      pagination: blogs.pagination,
      search: search || ''
    });
  } catch (error) {
    next(error);
  }
});

router.get('/new', (req, res) => {
  res.render('blog/new', { title: 'Write New Blog Post' });
});

router.post('/new', async (req, res, next) => {
  try {
    const { title, content, tags } = req.body;
    
    if (!title || title.trim() === '') {
      throw new Error('Blog title is required');
    }
    
    if (!content || content.trim() === '') {
      throw new Error('Blog content is required');
    }

    const blog = await blogManager.createBlog({
      title: title.trim(),
      content: content.trim(),
      tags: tags ? tags.split(',').map(tag => tag.trim()).filter(tag => tag) : []
    });

    res.redirect('/blog');
  } catch (error) {
    next(error);
  }
});

router.get('/view/:id', async (req, res, next) => {
  try {
    const blog = await blogManager.getBlogById(req.params.id);
    if (!blog) {
      return res.status(404).render('404', { title: 'Blog Post Not Found' });
    }
    res.render('blog/view', { title: blog.title, blog });
  } catch (error) {
    next(error);
  }
});

router.get('/edit/:id', async (req, res, next) => {
  try {
    const blog = await blogManager.getBlogById(req.params.id);
    if (!blog) {
      return res.status(404).render('404', { title: 'Blog Post Not Found' });
    }
    res.render('blog/edit', { title: 'Edit Blog Post', blog });
  } catch (error) {
    next(error);
  }
});

router.post('/edit/:id', async (req, res, next) => {
  try {
    const { title, content, tags } = req.body;
    
    const updatedBlog = await blogManager.updateBlog(req.params.id, {
      title: title?.trim(),
      content: content?.trim(),
      tags: tags ? tags.split(',').map(tag => tag.trim()).filter(tag => tag) : []
    });

    if (!updatedBlog) {
      return res.status(404).render('404', { title: 'Blog Post Not Found' });
    }

    res.redirect(`/blog/view/${req.params.id}`);
  } catch (error) {
    next(error);
  }
});

router.post('/delete/:id', async (req, res, next) => {
  try {
    const deleted = await blogManager.deleteBlog(req.params.id);
    if (!deleted) {
      return res.status(404).render('404', { title: 'Blog Post Not Found' });
    }
    res.redirect('/blog');
  } catch (error) {
    next(error);
  }
});

module.exports = router;