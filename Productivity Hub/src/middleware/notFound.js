// 404 Not Found middleware
const notFound = (req, res, next) => {
  const error = new Error(`Not Found - ${req.originalUrl}`);
  error.status = 404;
  
  // Check if it's an API request
  if (req.originalUrl.startsWith('/api') || req.xhr || req.headers.accept?.includes('application/json')) {
    res.status(404).json({
      error: {
        status: 404,
        message: `API endpoint not found: ${req.originalUrl}`,
        suggestion: 'Check the API documentation at /api/docs'
      }
    });
  } else {
    // Render 404 page for web requests
    res.status(404).render('error', {
      title: 'Page Not Found',
      status: 404,
      message: `The page "${req.originalUrl}" could not be found.`,
      error: {}
    });
  }
};

module.exports = { notFound };