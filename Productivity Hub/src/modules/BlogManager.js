// Blog Manager Module - handles all blog/notes operations
const fs = require('fs').promises;
const path = require('path');
const { v4: uuidv4 } = require('uuid');
const { logger } = require('../utils/logger');

class BlogManager {
  constructor() {
    this.dataFile = path.join(__dirname, '../../data/blogs.json');
    this.ensureDataFile();
  }

  async ensureDataFile() {
    try {
      await fs.access(this.dataFile);
    } catch (error) {
      
      await fs.mkdir(path.dirname(this.dataFile), { recursive: true });
      await fs.writeFile(this.dataFile, JSON.stringify([], null, 2));
      logger.info('Created blogs.json data file');
    }
  }

  async loadBlogs() {
    try {
      const data = await fs.readFile(this.dataFile, 'utf-8');
      return JSON.parse(data);
    } catch (error) {
      logger.error('Error loading blogs:', error);
      return [];
    }
  }

  async saveBlogs(blogs) {
    try {
      await fs.writeFile(this.dataFile, JSON.stringify(blogs, null, 2));
      logger.debug(`Saved ${blogs.length} blogs to file`);
    } catch (error) {
      logger.error('Error saving blogs:', error);
      throw new Error('Failed to save blogs');
    }
  }

  async getAllBlogs(options = {}) {
    const { page = 1, limit = 10, search } = options;
    let blogs = await this.loadBlogs();
    
    
    blogs.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    
    if (search && search.trim()) {
      const searchTerm = search.toLowerCase();
      blogs = blogs.filter(blog => 
        blog.title.toLowerCase().includes(searchTerm) ||
        blog.content.toLowerCase().includes(searchTerm) ||
        blog.tags.some(tag => tag.toLowerCase().includes(searchTerm))
      );
    }

    const total = blogs.length;
    const totalPages = Math.ceil(total / limit);
    const startIndex = (page - 1) * limit;
    const endIndex = startIndex + limit;
    
    const paginatedBlogs = blogs.slice(startIndex, endIndex);

    return {
      data: paginatedBlogs,
      pagination: {
        current: page,
        total: totalPages,
        hasNext: page < totalPages,
        hasPrev: page > 1,
        next: page < totalPages ? page + 1 : null,
        prev: page > 1 ? page - 1 : null,
        totalItems: total
      }
    };
  }

  async getBlogById(id) {
    const blogs = await this.loadBlogs();
    return blogs.find(blog => blog.id === id);
  }

  async createBlog(blogData) {
    const { title, content, tags = [] } = blogData;
    
    if (!title || title.trim() === '') {
      throw new Error('Blog title is required');
    }

    if (!content || content.trim() === '') {
      throw new Error('Blog content is required');
    }

    
    const preview = content.trim().length > 200 
      ? content.trim().substring(0, 200) + '...'
      : content.trim();

   
    const wordCount = content.trim().split(/\s+/).length;

   
    const readingTime = Math.ceil(wordCount / 200);

    const blog = {
      id: uuidv4(),
      title: title.trim(),
      content: content.trim(),
      preview,
      tags: Array.isArray(tags) ? tags.map(tag => tag.trim()).filter(tag => tag) : [],
      wordCount,
      readingTime,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    const blogs = await this.loadBlogs();
    blogs.push(blog);
    await this.saveBlogs(blogs);

    logger.info(`Created blog post: ${blog.title}`);
    return blog;
  }

  async updateBlog(id, updates) {
    const blogs = await this.loadBlogs();
    const blogIndex = blogs.findIndex(blog => blog.id === id);
    
    if (blogIndex === -1) {
      return null;
    }

    const blog = blogs[blogIndex];
    
    
    if (updates.title !== undefined) blog.title = updates.title.trim();
    if (updates.content !== undefined) {
      blog.content = updates.content.trim();
      
      
      blog.preview = blog.content.length > 200 
        ? blog.content.substring(0, 200) + '...'
        : blog.content;
      
      blog.wordCount = blog.content.split(/\s+/).length;
      blog.readingTime = Math.ceil(blog.wordCount / 200);
    }
    if (updates.tags !== undefined) {
      blog.tags = Array.isArray(updates.tags) 
        ? updates.tags.map(tag => tag.trim()).filter(tag => tag)
        : [];
    }
    
    blog.updatedAt = new Date().toISOString();

    await this.saveBlogs(blogs);
    logger.info(`Updated blog post: ${blog.title}`);
    return blog;
  }

  async deleteBlog(id) {
    const blogs = await this.loadBlogs();
    const blogIndex = blogs.findIndex(blog => blog.id === id);
    
    if (blogIndex === -1) {
      return false;
    }

    const deletedBlog = blogs.splice(blogIndex, 1)[0];
    await this.saveBlogs(blogs);
    logger.info(`Deleted blog post: ${deletedBlog.title}`);
    return true;
  }

  async getBlogsByTag(tag) {
    const blogs = await this.loadBlogs();
    return blogs.filter(blog => 
      blog.tags.some(blogTag => blogTag.toLowerCase() === tag.toLowerCase())
    ).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }

  async getAllTags() {
    const blogs = await this.loadBlogs();
    const tagCounts = {};
    
    blogs.forEach(blog => {
      blog.tags.forEach(tag => {
        const lowerTag = tag.toLowerCase();
        tagCounts[lowerTag] = (tagCounts[lowerTag] || 0) + 1;
      });
    });

    // Convert to array and sort by count
    return Object.entries(tagCounts)
      .map(([tag, count]) => ({ tag, count }))
      .sort((a, b) => b.count - a.count);
  }

  async searchBlogs(query) {
    const blogs = await this.loadBlogs();
    const searchTerm = query.toLowerCase();
    
    return blogs.filter(blog => 
      blog.title.toLowerCase().includes(searchTerm) ||
      blog.content.toLowerCase().includes(searchTerm) ||
      blog.tags.some(tag => tag.toLowerCase().includes(searchTerm))
    ).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }

  getStats(blogs) {
    const total = blogs.length;
    const totalWords = blogs.reduce((sum, blog) => sum + blog.wordCount, 0);
    const averageWords = total > 0 ? Math.round(totalWords / total) : 0;
    const totalReadingTime = blogs.reduce((sum, blog) => sum + blog.readingTime, 0);
    
    // Get most recent blog
    const mostRecent = blogs.length > 0 
      ? blogs.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))[0]
      : null;

    // Get tag stats
    const tagCounts = {};
    blogs.forEach(blog => {
      blog.tags.forEach(tag => {
        tagCounts[tag] = (tagCounts[tag] || 0) + 1;
      });
    });

    const topTags = Object.entries(tagCounts)
      .map(([tag, count]) => ({ tag, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);

    return {
      total,
      totalWords,
      averageWords,
      totalReadingTime,
      mostRecent,
      topTags,
      uniqueTags: Object.keys(tagCounts).length
    };
  }

  async exportBlogs(format = 'json') {
    const blogs = await this.loadBlogs();
    
    if (format === 'json') {
      return JSON.stringify(blogs, null, 2);
    }
    
    if (format === 'markdown') {
      return blogs.map(blog => {
        const tags = blog.tags.length > 0 ? `\n**Tags:** ${blog.tags.join(', ')}` : '';
        return `# ${blog.title}\n\n**Created:** ${new Date(blog.createdAt).toLocaleDateString()}\n**Reading Time:** ${blog.readingTime} min${tags}\n\n---\n\n${blog.content}\n\n`;
      }).join('\n');
    }
    
    throw new Error('Unsupported export format');
  }
}

module.exports = BlogManager;