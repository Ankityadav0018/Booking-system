const asyncHandler = require('../middleware/asyncHandler');

exports.getRentPayPage = asyncHandler(async (req, res) => {
    res.render('rent-pay', { title: 'Rent Payment' });
});

