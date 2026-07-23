const asyncHandler = require('../middleware/asyncHandler.middleware');

exports.getRentPayPage = asyncHandler(async (req, res) => {
    res.render('rent-pay', { title: 'Rent Payment' });
});

exports.getSitemap = asyncHandler(async (req, res) => {
    const Room = require('../models/Room.model');
    const rooms = await Room.find({ status: { $ne: 'maintenance' } });
    
    let xml = '<?xml version="1.0" encoding="UTF-8"?>\n';
    xml += '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n';
    
    // Static routes
    const staticRoutes = ['', '/home', '/login', '/register'];
    const baseUrl = req.protocol + '://' + req.get('host');
    
    staticRoutes.forEach(route => {
        xml += '  <url>\n';
        xml += `    <loc>${baseUrl}${route}</loc>\n`;
        xml += '    <changefreq>daily</changefreq>\n';
        xml += '  </url>\n';
    });
    
    // Dynamic room routes
    rooms.forEach(room => {
        xml += '  <url>\n';
        xml += `    <loc>${baseUrl}/room/${room._id}</loc>\n`;
        xml += '    <changefreq>weekly</changefreq>\n';
        xml += '  </url>\n';
    });
    
    xml += '</urlset>';
    
    res.header('Content-Type', 'application/xml');
    res.send(xml);
});
